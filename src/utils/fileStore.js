// Files picked for form-data bodies. History and collections live in
// localStorage, which cannot hold files, so they only keep an id and the file
// itself goes to IndexedDB. That way a saved upload can be sent again later.

const DB_NAME = 'webpostman_files';
const STORE = 'files';
const KEEP_UNUSED_MS = 24 * 60 * 60 * 1000;

// Also kept in memory, so uploads still work where IndexedDB is unavailable
const picked = new Map();

function openDb() {
  return new Promise((resolve, reject) => {
    const request = indexedDB.open(DB_NAME, 1);
    request.onupgradeneeded = () => request.result.createObjectStore(STORE);
    request.onsuccess = () => resolve(request.result);
    request.onerror = () => reject(request.error);
  });
}

async function withStore(mode, action) {
  const db = await openDb();
  try {
    return await new Promise((resolve, reject) => {
      const transaction = db.transaction(STORE, mode);
      const request = action(transaction.objectStore(STORE));
      transaction.oncomplete = () => resolve(request.result);
      transaction.onabort = () => reject(transaction.error);
      transaction.onerror = () => reject(transaction.error);
    });
  } finally {
    db.close();
  }
}

export function saveFile(file) {
  const id = crypto.randomUUID();
  picked.set(id, file);
  withStore('readwrite', (store) => store.put({ file, savedAt: Date.now() }, id))
    .catch((err) => console.error('The file is only available until the page is reloaded:', err));
  return id;
}

// Resolves to null if the file is not on this browser
export async function getFile(id) {
  if (!id) return null;
  if (picked.has(id)) return picked.get(id);
  try {
    return (await withStore('readonly', (store) => store.get(id)))?.file ?? null;
  } catch (err) {
    console.error(err);
    return null;
  }
}

// Delete files that no saved request uses any more. Recent ones are kept,
// because they may belong to an unsaved request in another tab.
export async function pruneFiles(requests) {
  const used = new Set(requests.flatMap((r) => (r.formData || []).map((row) => row.fileId)));
  try {
    await withStore('readwrite', (store) => {
      const request = store.openCursor();
      request.onsuccess = () => {
        const cursor = request.result;
        if (!cursor) return;
        if (!used.has(cursor.key) && Date.now() - cursor.value.savedAt > KEEP_UNUSED_MS) cursor.delete();
        cursor.continue();
      };
      return request;
    });
  } catch (err) {
    console.error(err);
  }
}
