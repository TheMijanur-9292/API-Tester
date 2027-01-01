import { EMPTY_AUTH } from './auth.js';
import { EMPTY_FORM_ROW } from './formData.js';
import { BODY_METHODS } from './sendRequest.js';
import { parseQueryParams } from './urlParams.js';

const METHODS = ['GET', 'HEAD', 'OPTIONS', ...BODY_METHODS];

// Options that take a value, by their short letter. Options that are not listed
// here or below are treated as switches, such as --compressed or -s.
const SHORT_WITH_VALUE = {
  X: 'request', H: 'header', d: 'data', F: 'form', u: 'user', A: 'user-agent', e: 'referer', b: 'cookie',
  T: 'upload-file', o: 'output', m: 'max-time', w: 'write-out', x: 'proxy', c: 'cookie-jar', K: 'config',
  E: 'cert', r: 'range', D: 'dump-header', U: 'proxy-user', C: 'continue-at', y: 'speed-time', Y: 'speed-limit',
  z: 'time-cond', t: 'telnet-option', Q: 'quote', P: 'ftp-port'
};
const SHORT_SWITCHES = { G: 'get', I: 'head' };

const LONG_WITH_VALUE = new Set([
  ...Object.values(SHORT_WITH_VALUE),
  'url', 'url-query', 'json', 'data-raw', 'data-binary', 'data-ascii', 'data-urlencode', 'form-string', 'oauth2-bearer',
  'connect-timeout', 'retry', 'retry-delay', 'retry-max-time', 'max-redirs', 'max-filesize', 'limit-rate', 'resolve',
  'connect-to', 'interface', 'cacert', 'capath', 'cert-type', 'key', 'key-type', 'pass', 'ciphers', 'tls13-ciphers',
  'tls-max', 'pinnedpubkey', 'noproxy', 'socks4', 'socks4a', 'socks5', 'socks5-hostname', 'proxy-header', 'aws-sigv4',
  'unix-socket', 'dns-servers', 'doh-url', 'keepalive-time', 'stderr', 'trace', 'trace-ascii', 'netrc-file', 'output-dir',
  'expect100-timeout', 'happy-eyeballs-timeout-ms', 'local-port', 'request-target', 'variable'
]);

export const looksLikeCurl = (text) => /^\s*(\$\s+)?curl(\.exe)?\s/i.test(text);

// "Copy as cURL (cmd)" in browsers escapes with ^ for the Windows command prompt
const isWindowsCmd = (text) => /^[^'\r\n]*?\^(["\r\n]|$)/.test(text);
const unescapeWindowsCmd = (text) =>
  text.replace(/\r\n/g, '\n').replace(/\^(\n?)([\s\S]?)/g, (_, newline, next) => next);

const ANSI_ESCAPES = { n: '\n', r: '\r', t: '\t', a: '\x07', b: '\b', e: '\x1b', E: '\x1b', f: '\f', v: '\v' };

// Split a command into words the way a shell does
function splitWords(text) {
  const words = [];
  let word = null; // null between words, as '' is a word too
  let i = 0;

  const quoted = (end, readEscape) => {
    word ??= '';
    for (i++; text[i] !== end; i++) {
      if (i >= text.length) throw new Error(`The cURL command has an unclosed ${end} quote. Copy the whole command and try again.`);
      if (text[i] === '\\' && readEscape) readEscape();
      else word += text[i];
    }
    i++;
  };

  while (i < text.length) {
    const char = text[i];
    const next = text[i + 1];

    if (/\s/.test(char)) {
      if (word !== null) words.push(word);
      word = null;
      i++;
    } else if ((char === '\\' || char === '`') && /^\r?\n/.test(text.slice(i + 1, i + 3))) {
      i += next === '\r' ? 3 : 2; // line continuation in a shell, or in PowerShell
    } else if (char === '\\') {
      word = (word ?? '') + (next ?? '');
      i += 2;
    } else if (char === "'") {
      quoted("'");
    } else if (char === '$' && next === "'") {
      i++;
      quoted("'", () => {
        const code = /^\\(?:x([\da-f]{1,2})|u([\da-f]{1,4})|U([\da-f]{1,8})|([0-7]{1,3}))/i.exec(text.slice(i, i + 10));
        if (code) {
          word += String.fromCodePoint(code[4] ? parseInt(code[4], 8) : parseInt(code[1] || code[2] || code[3], 16));
          i += code[0].length - 1;
        } else {
          i++;
          word += ANSI_ESCAPES[text[i]] ?? text[i] ?? '';
        }
      });
    } else if (char === '"') {
      quoted('"', () => {
        const escaped = text[i + 1];
        if (escaped === '\n') i++;
        else if ('"\\$`'.includes(escaped)) { word += escaped; i++; }
        else word += '\\';
      });
    } else if (word === null && /^(\||;|&&|&(\s|$)|\d?>)/.test(text.slice(i, i + 2))) {
      break; // the rest belongs to another command or to a file
    } else {
      word = (word ?? '') + char;
      i++;
    }
  }
  if (word !== null) words.push(word);
  return words;
}

// Turn words into [option name, value] pairs. Plain words get the name 'url'.
function readOptions(words) {
  const options = [];
  for (let i = 0; i < words.length; i++) {
    const word = words[i];
    const takeValue = () => {
      if (i + 1 >= words.length) throw new Error(`The cURL command ends after ${word}, which needs a value.`);
      return words[++i];
    };

    if (word.startsWith('--')) {
      const name = word.slice(2);
      options.push([name, LONG_WITH_VALUE.has(name) ? takeValue() : null]);
    } else if (word.startsWith('-') && word.length > 1) {
      // Short options can be joined, such as -sSLXPOST
      for (let c = 1; c < word.length; c++) {
        const name = SHORT_WITH_VALUE[word[c]];
        if (name) {
          options.push([name, word.slice(c + 1) || takeValue()]);
          break;
        }
        options.push([SHORT_SWITCHES[word[c]] || word[c], null]);
      }
    } else {
      options.push(['url', word]);
    }
  }
  return options;
}

const baseName = (path) => path.split(/[\\/]/).pop();

// name=value, or name=@path for a file, with optional ;type= and ;filename= after it
function readFormField(text, isLiteral, warnings) {
  const split = text.indexOf('=');
  const key = split === -1 ? text : text.slice(0, split);
  const value = split === -1 ? '' : text.slice(split + 1);
  if (isLiteral) return { ...EMPTY_FORM_ROW, key, value };

  const [, sign, quotedText, plainText, settings] = /^([@<]?)(?:"((?:\\.|[^"\\])*)"|([^;]*))([\s\S]*)$/.exec(value);
  const content = quotedText === undefined ? plainText : quotedText.replace(/\\(.)/g, '$1');
  if (sign === '@') {
    const fileName = /;\s*filename="?([^";]+)/.exec(settings)?.[1] || baseName(content);
    warnings.push(`Choose the file "${fileName}" for "${key}" in the Body tab.`);
    return { ...EMPTY_FORM_ROW, key, type: 'file', fileName };
  }
  if (sign === '<') {
    warnings.push(`The value of "${key}" comes from the file "${content}", so type it in the Body tab.`);
    return { ...EMPTY_FORM_ROW, key };
  }
  // A ; only ends the value if a setting follows it
  const hasSettings = /^;\s*(type|filename|headers|encoder)=/.test(settings);
  return { ...EMPTY_FORM_ROW, key, value: quotedText !== undefined || hasSettings ? content : value };
}

function readDataOption(name, value, warnings) {
  if (name === 'data-urlencode') {
    const [, key, sign, content] = /^([^=@]*)([=@]?)([\s\S]*)$/.exec(value);
    if (sign === '@') {
      warnings.push(`The data in the file "${content}" was left out. Paste it into the Body tab.`);
      return null;
    }
    if (!sign) return encodeURIComponent(value);
    return `${key ? `${key}=` : ''}${encodeURIComponent(content)}`;
  }
  if (name !== 'data-raw' && value.startsWith('@')) {
    warnings.push(`The data in the file "${value.slice(1)}" was left out. Paste it into the Body tab.`);
    return null;
  }
  return value;
}

// Move an Authorization header to the Auth tab if it can say the same thing
function readAuthorization(value) {
  const bearer = /^Bearer\s+(\S+)$/i.exec(value);
  if (bearer) return { ...EMPTY_AUTH, type: 'bearer', token: bearer[1] };

  const basic = /^Basic\s+(\S+)$/i.exec(value);
  if (basic) {
    try {
      const bytes = Uint8Array.from(atob(basic[1]), (char) => char.charCodeAt(0));
      const text = new TextDecoder('utf-8', { fatal: true }).decode(bytes);
      const split = text.indexOf(':');
      if (split !== -1) {
        return { ...EMPTY_AUTH, type: 'basic', username: text.slice(0, split), password: text.slice(split + 1) };
      }
    } catch {
      // Not readable as text, so keep the header as it is
    }
  }
  return null;
}

const isJsonText = (text) => {
  try {
    return typeof JSON.parse(text) === 'object';
  } catch {
    return false;
  }
};

// Read a cURL command. Returns { request, warnings }, where request has the shape
// kept in history and warnings are messages about what could not be carried over.
// Throws an Error with a message for the user if the command cannot be read.
export function parseCurl(text) {
  if (!looksLikeCurl(text)) throw new Error('This is not a cURL command. It should start with "curl".');
  const command = text.trim().replace(/^\$\s+/, '');
  const words = splitWords(isWindowsCmd(command) ? unescapeWindowsCmd(command) : command);

  const warnings = [];
  const headers = [];
  const data = [];
  const urlQuery = [];
  const formData = [];
  const urls = [];
  let explicitMethod = null;
  let isGet = false;
  let isHead = false;
  let isJson = false;
  let hasData = false;
  let auth = null;

  const hasHeader = (name) => headers.some((h) => h.key.toLowerCase() === name.toLowerCase());
  const addHeader = (key, value) => headers.push({ key, value, active: true });

  for (const [name, value] of readOptions(words.slice(1))) {
    switch (name) {
      case 'url': urls.push(value); break;
      case 'request': explicitMethod = value.toUpperCase(); break;
      case 'get': isGet = true; break;
      case 'head': isHead = true; break;
      case 'user-agent': addHeader('User-Agent', value); break;
      case 'referer': addHeader('Referer', value); break;
      case 'range': addHeader('Range', `bytes=${value}`); break;
      case 'oauth2-bearer': auth = { ...EMPTY_AUTH, type: 'bearer', token: value }; break;
      case 'url-query': urlQuery.push(readDataOption('data-urlencode', value, warnings)); break;
      case 'form': formData.push(readFormField(value, false, warnings)); break;
      case 'form-string': formData.push(readFormField(value, true, warnings)); break;
      case 'header': {
        // "Name: value", or "Name;" for an empty value. "Name:" only removes a default.
        const match = /^([^:;]+)(?::\s*([\s\S]*\S)|;)\s*$/.exec(value);
        // The length is worked out again when the request is sent
        if (match && match[1].trim().toLowerCase() !== 'content-length') addHeader(match[1].trim(), match[2] || '');
        break;
      }
      case 'user': {
        const split = value.indexOf(':');
        auth = {
          ...EMPTY_AUTH,
          type: 'basic',
          username: split === -1 ? value : value.slice(0, split),
          password: split === -1 ? '' : value.slice(split + 1)
        };
        break;
      }
      case 'cookie':
        if (value.includes('=')) addHeader('Cookie', value);
        else warnings.push(`Cookies from the file "${value}" were left out.`);
        break;
      case 'json':
        isJson = true;
      // falls through
      case 'data':
      case 'data-raw':
      case 'data-ascii':
      case 'data-binary':
      case 'data-urlencode':
        hasData = true;
        data.push(readDataOption(name, value, warnings));
        break;
      case 'upload-file':
        warnings.push(`The file "${baseName(value)}" was left out. Sending a file as the whole body is not supported.`);
        explicitMethod ??= 'PUT';
        break;
    }
  }

  // An unknown option's value can look like a URL word, so prefer a real URL
  let url = urls.find((u) => /^(https?:\/\/|\{\{)/i.test(u)) || urls[0];
  if (!url) throw new Error('The cURL command has no URL.');
  if (!/^([a-z][a-z\d+.-]*:\/\/|\{\{)/i.test(url)) url = `http://${url}`;

  const body = data.filter((part) => part !== null).join(isJson ? '' : '&');
  const queryParts = [...urlQuery, ...(isGet ? [body] : [])].filter(Boolean);
  if (queryParts.length) {
    const [beforeHash] = url.split('#');
    url = `${beforeHash}${beforeHash.includes('?') ? '&' : '?'}${queryParts.join('&')}`;
  }

  const isForm = formData.length > 0;
  const sendsData = hasData && !isGet;
  const method = explicitMethod || (isHead ? 'HEAD' : sendsData || isForm ? 'POST' : 'GET');
  if (!METHODS.includes(method)) throw new Error(`The method ${method} is not supported.`);

  if (sendsData) {
    if (!hasHeader('Content-Type')) addHeader('Content-Type', isJson ? 'application/json' : 'application/x-www-form-urlencoded');
    if (isJson && !hasHeader('Accept')) addHeader('Accept', 'application/json');
  }
  if ((sendsData || isForm) && !BODY_METHODS.includes(method)) {
    warnings.push(`The body is not sent, because ${method} requests cannot have one here.`);
  }

  const authIndex = headers.findIndex((h) => h.key.toLowerCase() === 'authorization');
  if (authIndex !== -1 && !auth) {
    auth = readAuthorization(headers[authIndex].value);
    if (auth) headers.splice(authIndex, 1);
  }

  const params = parseQueryParams(url);
  return {
    request: {
      method,
      url,
      headers: headers.length ? headers : [{ key: '', value: '', active: true }],
      queryParams: params.length ? params : [{ key: '', value: '', active: true }],
      requestBody: sendsData ? body : '',
      bodyType: isForm ? 'form-data' : !sendsData ? 'none' : isJsonText(body) ? 'json' : 'raw',
      formData: isForm ? formData : [EMPTY_FORM_ROW],
      auth: auth || EMPTY_AUTH
    },
    warnings
  };
}
