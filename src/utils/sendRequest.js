import { resolveAuth } from './auth.js';
import { parseGraphqlVariables } from './graphql.js';

const PROXY_URL = 'http://localhost:3010/proxy';

export const BODY_METHODS = ['POST', 'PUT', 'PATCH', 'DELETE'];

// Turn a request, as kept in history and collections, into what goes on the wire:
// {{variables}} filled in, auth added and the body serialized.
// Throws an Error with a message for the user if the request cannot be sent.
export function prepareRequest(request, resolveEnvVars) {
  // Imported and older saved requests may lack some fields
  const { method = 'GET', bodyType = 'none' } = request;

  const headers = {};
  (request.headers || []).forEach(h => {
    if (h.active && h.key) headers[h.key] = resolveEnvVars(h.value);
  });

  let body;
  if (BODY_METHODS.includes(method)) {
    if (bodyType === 'graphql') {
      const { variables, error } = parseGraphqlVariables(resolveEnvVars(request.graphqlVariables));
      if (error) throw new Error(`${error}. The request was not sent.`);
      body = JSON.stringify({ query: resolveEnvVars(request.graphqlQuery || ''), variables });
    } else if (bodyType !== 'none') {
      body = resolveEnvVars(request.requestBody || '');
    }
  }
  if (bodyType === 'graphql') {
    setHeader(headers, 'Content-Type', 'application/json');
  }

  const auth = resolveAuth(request.auth, resolveEnvVars(request.url), resolveEnvVars);
  if (auth.header) setHeader(headers, ...auth.header);

  return { method, url: auth.url, headers, body };
}

// Header names are case-insensitive, so replace any spelling the user typed
function setHeader(headers, name, value) {
  removeHeader(headers, name);
  headers[name] = value;
}

function removeHeader(headers, name) {
  Object.keys(headers).forEach(key => {
    if (key.toLowerCase() === name.toLowerCase()) delete headers[key];
  });
}

async function sendThroughProxy({ method, url, headers, body }, signal) {
  let res;
  try {
    res = await fetch(PROXY_URL, {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({ url, method, headers, body }),
      signal
    });
  } catch (err) {
    if (signal?.aborted) throw err;
    throw new Error('Failed to communicate with the proxy server. Make sure it is running.', { cause: err });
  }

  if (!res.ok) {
    const errData = await res.json().catch(() => ({}));
    throw new Error(errData.message || errData.error || 'Proxy server returned an error');
  }
  return res.json();
}

async function sendDirectly({ method, url, headers, body }, signal) {
  try {
    const startTime = Date.now();
    const res = await fetch(url, { method, headers, body, signal });
    const time = Date.now() - startTime;

    let data = await res.text();
    let isJson = false;
    if ((res.headers.get('content-type') || '').includes('application/json')) {
      try {
        data = JSON.parse(data);
        isJson = true;
      } catch {
        // Labelled as JSON but is not: show it as text
      }
    }

    return {
      status: res.status,
      statusText: res.statusText,
      headers: Object.fromEntries(res.headers),
      data,
      isJson,
      time,
      size: JSON.stringify(data).length
    };
  } catch (err) {
    if (signal?.aborted) throw err;
    throw new Error(`CORS / Network Error: Direct request failed. ${err.message}. Try turning on Proxy Mode.`, { cause: err });
  }
}

// Send one request and resolve to { status, statusText, headers, data, isJson, time, size }.
// Any HTTP status resolves. Throws an Error with a message for the user when
// the request could not be sent or got no response. Aborting `signal` rejects with
// the abort error itself.
export async function sendRequest(request, { resolveEnvVars, proxyEnabled, signal }) {
  if (!request.url) throw new Error('Please enter a valid URL');
  const prepared = prepareRequest(request, resolveEnvVars);
  return proxyEnabled ? sendThroughProxy(prepared, signal) : sendDirectly(prepared, signal);
}
