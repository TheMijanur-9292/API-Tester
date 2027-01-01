import { getFile } from './fileStore.js';

// The proxy server takes requests up to 150 MB, and base64 adds a third
const MAX_PROXY_UPLOAD = 100 * 1024 * 1024;

export const EMPTY_FORM_ROW = { key: '', value: '', type: 'text', active: true };

// Active, named rows with {{variables}} filled in
export const resolveFormRows = (rows, resolveEnvVars) =>
  (rows || [])
    .filter((row) => row.active && row.key)
    .map((row) => ({ ...row, key: resolveEnvVars(row.key), value: resolveEnvVars(row.value || '') }));

// Throws an Error with a message for the user if a file is missing
export async function buildFormData(rows) {
  const form = new FormData();
  for (const row of rows) {
    if (row.type !== 'file') {
      form.append(row.key, row.value);
      continue;
    }
    const file = await getFile(row.fileId);
    if (!file) {
      throw new Error(row.fileName
        ? `The file "${row.fileName}" for "${row.key}" is not stored in this browser. Choose it again in the Body tab.`
        : `Choose a file for "${row.key}" in the Body tab, or untick that row.`);
    }
    form.append(row.key, file, row.fileName || file.name);
  }
  return form;
}

// Encode a form for the JSON request to the proxy server. The browser writes the
// multipart body, so the proxy only has to pass the bytes on.
export async function encodeFormForProxy(form) {
  const encoded = new Response(form);
  // Not blob.type, which lowercases the boundary
  const contentType = encoded.headers.get('content-type');
  const bytes = await encoded.arrayBuffer().catch((err) => {
    throw new Error('A chosen file could not be read. It may have been moved or changed, so choose it again in the Body tab.', { cause: err });
  });
  if (bytes.byteLength > MAX_PROXY_UPLOAD) {
    throw new Error('The files are over 100 MB in total, which is the most the proxy server accepts.');
  }

  const dataUrl = await new Promise((resolve, reject) => {
    const reader = new FileReader();
    reader.onload = () => resolve(reader.result);
    reader.onerror = () => reject(reader.error);
    reader.readAsDataURL(new Blob([bytes]));
  });
  return { contentType, bodyBase64: dataUrl.slice(dataUrl.indexOf(',') + 1) };
}
