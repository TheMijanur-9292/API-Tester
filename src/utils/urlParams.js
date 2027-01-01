// Plain string handling instead of `new URL()`, because request URLs may contain
// {{variables}} that are only resolved at send time (e.g. "{{base_url}}/todos").

const splitUrl = (urlStr) => {
  const hashIndex = urlStr.indexOf('#');
  const hash = hashIndex === -1 ? '' : urlStr.slice(hashIndex);
  const beforeHash = hashIndex === -1 ? urlStr : urlStr.slice(0, hashIndex);
  const queryIndex = beforeHash.indexOf('?');
  return {
    base: queryIndex === -1 ? beforeHash : beforeHash.slice(0, queryIndex),
    query: queryIndex === -1 ? '' : beforeHash.slice(queryIndex + 1),
    hash
  };
};

// Percent-encode everything except {{variables}}, so they can still be resolved.
const encodePart = (str) =>
  str
    .split(/(\{\{[^{}]+\}\})/)
    .map((part, i) => (i % 2 ? part : new URLSearchParams({ v: part }).toString().slice(2)))
    .join('');

export const parseQueryParams = (urlStr) =>
  Array.from(new URLSearchParams(splitUrl(urlStr).query), ([key, value]) => ({
    key,
    value,
    active: true
  }));

export const buildUrlWithParams = (urlStr, paramsList) => {
  const { base, hash } = splitUrl(urlStr);
  if (!base) return urlStr;
  const query = paramsList
    .filter((p) => p.active && p.key)
    .map((p) => `${encodePart(p.key)}=${encodePart(p.value)}`)
    .join('&');
  return base + (query ? `?${query}` : '') + hash;
};

export const appendQueryParam = (urlStr, key, value) => {
  const { base, query, hash } = splitUrl(urlStr);
  const param = `${encodePart(key)}=${encodePart(value)}`;
  return `${base}?${query ? `${query}&` : ''}${param}${hash}`;
};
