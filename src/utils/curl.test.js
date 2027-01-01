import assert from 'node:assert/strict';
import test from 'node:test';
import { parseCurl } from './curl.js';
import { generateSnippets } from './snippets.js';

const parse = (text) => parseCurl(text).request;
const headersOf = (request) => Object.fromEntries(request.headers.filter((h) => h.key).map((h) => [h.key, h.value]));

test('plain GET, without a scheme', () => {
  const request = parse('curl example.com/a?x=1&y=2');
  assert.equal(request.method, 'GET');
  assert.equal(request.url, 'http://example.com/a?x=1&y=2');
  assert.deepEqual(request.queryParams.map((p) => [p.key, p.value]), [['x', '1'], ['y', '2']]);
  assert.equal(request.bodyType, 'none');
});

test('copied from Chrome for bash', () => {
  const request = parse(`curl 'https://api.test/items' \\
  -H 'accept: */*' \\
  -H 'authorization: Bearer abc.def' \\
  -b 'a=1; b=2' \\
  -H 'content-type: application/json' \\
  --data-raw $'{"t":"it\\'s \\u0021\\\\n"}' \\
  --compressed`);
  assert.equal(request.method, 'POST');
  assert.deepEqual(headersOf(request), { accept: '*/*', Cookie: 'a=1; b=2', 'content-type': 'application/json' });
  assert.equal(request.auth.type, 'bearer');
  assert.equal(request.auth.token, 'abc.def');
  assert.equal(request.requestBody, `{"t":"it's !\\n"}`);
  assert.equal(request.bodyType, 'json');
});

test('copied from Chrome for Windows cmd', () => {
  const request = parse('curl ^"https://api.test/items?a=1^&b=2^" ^\r\n  -H ^"content-type: application/json^" ^\r\n  --data-raw ^"^{^\\^"a^\\^":^\\^"x y^\\^"^}^"');
  assert.equal(request.url, 'https://api.test/items?a=1&b=2');
  assert.deepEqual(headersOf(request), { 'content-type': 'application/json' });
  assert.equal(request.requestBody, '{"a":"x y"}');
});

test('joined short options, -u, and the rest of a pipeline', () => {
  const request = parse('$ curl -sSLXPUT -umd:p:w -d a=1 -d "b=two words" http://x.test -o out.txt 2>/dev/null | jq .');
  assert.equal(request.method, 'PUT');
  assert.equal(request.url, 'http://x.test');
  assert.equal(request.auth.username, 'md');
  assert.equal(request.auth.password, 'p:w');
  assert.equal(request.requestBody, 'a=1&b=two words');
  assert.equal(request.bodyType, 'raw');
  assert.deepEqual(headersOf(request), { 'Content-Type': 'application/x-www-form-urlencoded' });
});

test('-G puts data in the URL', () => {
  const request = parse("curl -G 'http://x.test/s?a=1' --data-urlencode 'q=a b&c' -d p=2");
  assert.equal(request.method, 'GET');
  assert.equal(request.url, 'http://x.test/s?a=1&q=a%20b%26c&p=2');
});

test('--json sets its headers', () => {
  const request = parse(`curl --json '{"a":1}' http://x.test`);
  assert.deepEqual(headersOf(request), { 'Content-Type': 'application/json', Accept: 'application/json' });
  assert.equal(request.method, 'POST');
});

test('form fields and files', () => {
  const { request, warnings } = parseCurl(`curl http://x.test -F 'note=a;b' -F 'pic=@/tmp/me.png;type=image/png' --form-string 'raw=@x'`);
  assert.equal(request.method, 'POST');
  assert.equal(request.bodyType, 'form-data');
  assert.deepEqual(request.formData.map((r) => [r.key, r.type, r.value, r.fileName]), [
    ['note', 'text', 'a;b', undefined],
    ['pic', 'file', '', 'me.png'],
    ['raw', 'text', '@x', undefined]
  ]);
  assert.equal(warnings.length, 1);
});

test('warns about what cannot be carried over', () => {
  assert.match(parseCurl('curl http://x.test -d @body.json').warnings[0], /body\.json/);
  assert.match(parseCurl(`curl -X GET http://x.test -d '{}'`).warnings[0], /GET/);
});

test('errors are readable', () => {
  assert.throws(() => parse('wget http://x.test'), /not a cURL command/);
  assert.throws(() => parse('curl -s'), /no URL/);
  assert.throws(() => parse("curl 'http://x.test"), /unclosed/);
  assert.throws(() => parse('curl http://x.test -H'), /needs a value/);
});

test('reads back its own cURL snippet', () => {
  const original = {
    method: 'POST',
    url: 'http://x.test/a?b=1&c=it%27s',
    headers: [{ key: 'X-Note', value: `it's "q"`, active: true }, { key: 'Content-Type', value: 'text/plain', active: true }],
    bodyType: 'raw',
    requestBody: `line 1\nit's $HOME \\n @x`,
    auth: { type: 'basic', username: 'md', password: 'pä:ss' }
  };
  const result = parse(generateSnippets(original, (s) => s).curl);
  assert.equal(result.url, original.url);
  assert.deepEqual(result.headers, original.headers);
  assert.equal(result.requestBody, original.requestBody);
  assert.equal(result.auth.password, 'pä:ss');

  const form = { method: 'POST', url: 'http://x.test', bodyType: 'form-data', formData: [
    { key: 'a', value: '@it\'s', type: 'text', active: true },
    { key: 'f', value: '', type: 'file', fileName: 'x ";y.png', active: true }
  ] };
  const formResult = parse(generateSnippets(form, (s) => s).curl).formData;
  assert.deepEqual(formResult.map((r) => r.fileName || r.value), ["@it's", 'x ";y.png']);
});
