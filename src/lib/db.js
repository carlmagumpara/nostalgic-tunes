const DB_NAME = 'nostalgic-tunes';
const DB_VERSION = 1;
const STORES = ['songs', 'playlists', 'meta'];

let dbPromise = null;

const openDatabase = () => {
  if (!dbPromise) {
    dbPromise = new Promise((resolve, reject) => {
      const request = indexedDB.open(DB_NAME, DB_VERSION);

      request.onupgradeneeded = () => {
        STORES.forEach(name => {
          if (!request.result.objectStoreNames.contains(name)) {
            request.result.createObjectStore(name, { keyPath: 'id' });
          }
        });
      };

      request.onsuccess = () => resolve(request.result);
      request.onerror = () => {
        dbPromise = null;
        reject(request.error);
      };
    });
  }

  return dbPromise;
};

const transact = async (storeName, mode, run) => {
  const db = await openDatabase();

  return new Promise((resolve, reject) => {
    const transaction = db.transaction(storeName, mode);
    const request = run(transaction.objectStore(storeName));

    transaction.oncomplete = () => resolve(request?.result);
    transaction.onerror = () => reject(transaction.error);
    transaction.onabort = () => reject(transaction.error || new Error('Storage transaction was aborted'));
  });
};

export const getAll = storeName => transact(storeName, 'readonly', store => store.getAll());

export const putAll = (storeName, records) => transact(storeName, 'readwrite', store => {
  records.forEach(record => store.put(record));
});

export const removeAll = (storeName, ids) => transact(storeName, 'readwrite', store => {
  ids.forEach(id => store.delete(id));
});

export const getMeta = async key => {
  const record = await transact('meta', 'readonly', store => store.get(key));
  return record ? record.value : null;
};

export const setMeta = (key, value) => putAll('meta', [{ id: key, value }]);

export const removeMeta = key => removeAll('meta', [key]);
