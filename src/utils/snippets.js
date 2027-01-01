import { prepareRequest } from './sendRequest.js';

const indent = (text) => text.replace(/\n/g, '\n  ');
const shellQuote = (text) => `'${text.replace(/'/g, "'\\''")}'`;

// JSON is a valid Python literal except for these three words
function toPython(value, pad = '') {
  if (value === null) return 'None';
  if (value === true) return 'True';
  if (value === false) return 'False';
  if (typeof value !== 'object') return JSON.stringify(value);

  const inner = `${pad}    `;
  const [open, close] = Array.isArray(value) ? '[]' : '{}';
  const items = Array.isArray(value)
    ? value.map((item) => inner + toPython(item, inner))
    : Object.entries(value).map(([k, v]) => `${inner}${JSON.stringify(k)}: ${toPython(v, inner)}`);
  return items.length ? `${open}\n${items.join(',\n')}\n${pad}${close}` : open + close;
}

// Write the request as fetch, Axios, Python and cURL code.
// Throws an Error with a message for the user if the request is not valid.
export function generateSnippets(request, resolveEnvVars) {
  const { method, url, headers, body, formRows } = prepareRequest(request, resolveEnvVars);
  const hasHeaders = Object.keys(headers).length > 0;

  let json; // stays undefined if the body has to be sent as plain text
  if (body && ['json', 'graphql'].includes(request.bodyType)) {
    try {
      json = JSON.parse(body);
    } catch {
      // Not valid JSON, so send exactly what was typed
    }
  }
  const jsonCode = json === undefined ? null : JSON.stringify(json, null, 4);

  // Files are named, as the code will run where the browser's copy is not available
  const fileName = (row) => row.fileName || 'path/to/file';
  let formCode = '';
  if (formRows) {
    formCode = 'const form = new FormData();\n';
    formRows.forEach((row) => {
      formCode += row.type === 'file'
        ? `// Replace fileInput with your own file input for ${JSON.stringify(fileName(row))}\nform.append(${JSON.stringify(row.key)}, fileInput.files[0]);\n`
        : `form.append(${JSON.stringify(row.key)}, ${JSON.stringify(row.value)});\n`;
    });
    formCode += '\n';
  }

  // JS Fetch
  let fetchCode = `${formCode}fetch(${JSON.stringify(url)}, {\n  method: "${method}",\n`;
  if (hasHeaders) fetchCode += `  headers: ${indent(JSON.stringify(headers, null, 4))},\n`;
  if (body) fetchCode += `  body: ${jsonCode ? `JSON.stringify(${indent(jsonCode)})` : JSON.stringify(body)}\n`;
  if (formRows) fetchCode += '  body: form\n';
  fetchCode += `})\n.then(res => res.json())\n.then(data => console.log(data))\n.catch(err => console.error(err));`;

  // Axios
  let axiosCode = `import axios from 'axios';\n\n${formCode}axios({\n  method: '${method.toLowerCase()}',\n  url: ${JSON.stringify(url)},\n`;
  if (hasHeaders) axiosCode += `  headers: ${indent(JSON.stringify(headers, null, 4))},\n`;
  if (body) axiosCode += `  data: ${jsonCode ? indent(jsonCode) : JSON.stringify(body)}\n`;
  if (formRows) axiosCode += '  data: form\n';
  axiosCode += `})\n.then(res => console.log(res.data))\n.catch(err => console.error(err));`;

  // Python Requests
  let pythonCode = `import requests\n\nurl = ${JSON.stringify(url)}\n`;
  let pythonArgs = 'url';
  if (hasHeaders) {
    pythonCode += `headers = ${toPython(headers)}\n`;
    pythonArgs += ', headers=headers';
  }
  if (body) {
    pythonCode += `payload = ${jsonCode ? toPython(json) : JSON.stringify(body)}\n`;
    pythonArgs += jsonCode ? ', json=payload' : ', data=payload.encode()';
  }
  if (formRows) {
    // (None, value) makes a plain field, and keeps the body multipart without any file
    const fields = formRows.map((row) => `    (${JSON.stringify(row.key)}, ${row.type === 'file'
      ? `open(${JSON.stringify(fileName(row))}, "rb")`
      : `(None, ${JSON.stringify(row.value)})`}),\n`);
    pythonCode += `files = [\n${fields.join('')}]\n`;
    pythonArgs += ', files=files';
  }
  pythonCode += `response = requests.${method.toLowerCase()}(${pythonArgs})\nprint(response.json())`;

  // cURL
  const curlParts = [`curl --request ${method}`, `--url ${shellQuote(url)}`];
  Object.entries(headers).forEach(([k, v]) => curlParts.push(`--header ${shellQuote(`${k}: ${v}`)}`));
  if (body) curlParts.push(`--data-raw ${shellQuote(body)}`);
  formRows?.forEach((row) => curlParts.push(row.type === 'file'
    ? `--form ${shellQuote(`${row.key}=@"${fileName(row).replace(/[\\"]/g, '\\$&')}"`)}`
    : `--form-string ${shellQuote(`${row.key}=${row.value}`)}`));
  const curlCode = curlParts.join(' \\\n  ');

  return { fetch: fetchCode, axios: axiosCode, python: pythonCode, curl: curlCode };
}
