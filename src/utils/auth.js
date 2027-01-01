import { appendQueryParam } from './urlParams.js';

export const AUTH_TYPES = [
  { value: 'none', label: 'None' },
  { value: 'bearer', label: 'Bearer Token' },
  { value: 'basic', label: 'Basic Auth' },
  { value: 'apikey', label: 'API Key' }
];

// Every field is always present, so switching type keeps what was typed
export const EMPTY_AUTH = {
  type: 'none',
  token: '',
  username: '',
  password: '',
  apiKeyName: 'X-API-Key',
  apiKeyValue: '',
  apiKeyIn: 'header' // 'header' | 'query'
};

// btoa() only accepts latin1, so encode as UTF-8 first
const toBase64 = (str) =>
  btoa(Array.from(new TextEncoder().encode(str), (byte) => String.fromCharCode(byte)).join(''));

// Work out what the auth settings add to a request: { header: [name, value] | null, url }.
// Settings that are not filled in yet add nothing.
export function resolveAuth(auth, url, resolveEnvVars) {
  const settings = { ...EMPTY_AUTH, ...auth };
  const get = (field) => resolveEnvVars(settings[field]) || '';

  if (settings.type === 'bearer') {
    // Tokens are often pasted with a line break or with the word Bearer in front
    const token = get('token').trim().replace(/^bearer\s+/i, '');
    if (token) return { header: ['Authorization', `Bearer ${token}`], url };
  }
  if (settings.type === 'basic' && (get('username') || get('password'))) {
    return { header: ['Authorization', `Basic ${toBase64(`${get('username')}:${get('password')}`)}`], url };
  }
  if (settings.type === 'apikey') {
    const name = get('apiKeyName').trim();
    const value = get('apiKeyValue').trim();
    if (name && value) {
      return settings.apiKeyIn === 'query'
        ? { header: null, url: appendQueryParam(url, name, value) }
        : { header: [name, value], url };
    }
  }
  return { header: null, url };
}
