// Banco persistente local. O sucesso só é informado após a transação concluir.
const DB_NAME = 'gold-estoque';
const STORE = 'aparelhos';
let connection;

function openDatabase() {
  if (connection) return connection;
  connection = new Promise((resolve, reject) => {
    const request = indexedDB.open(DB_NAME, 1);
    request.onupgradeneeded = () => {
      const db = request.result;
      if (!db.objectStoreNames.contains(STORE)) {
        const store = db.createObjectStore(STORE, { keyPath: 'id' });
        store.createIndex('modelo', 'modelo', { unique: false });
        store.createIndex('status', 'status', { unique: false });
      }
    };
    request.onsuccess = () => {
      const db = request.result;
      db.onversionchange = () => { db.close(); connection = null; };
      resolve(db);
    };
    request.onerror = () => { connection = null; reject(request.error); };
    request.onblocked = () => reject(new Error('Feche as outras abas deste aplicativo e tente novamente.'));
  });
  return connection;
}

async function transaction(mode, operation) {
  const db = await openDatabase();
  return new Promise((resolve, reject) => {
    const tx = db.transaction(STORE, mode);
    const store = tx.objectStore(STORE);
    let result;
    tx.oncomplete = () => resolve(result);
    tx.onerror = () => reject(tx.error || new Error('Não foi possível salvar os dados.'));
    tx.onabort = () => reject(tx.error || new Error('A operação não foi concluída.'));
    operation(store, (value) => { result = value; });
  });
}

export const inventory = {
  async list() {
    const items = await transaction('readonly', (store, result) => {
      const request = store.getAll();
      request.onsuccess = () => result(request.result);
    });
    return items.sort((a, b) => b.criadoEm.localeCompare(a.criadoEm));
  },
  get(id) {
    return transaction('readonly', (store, result) => {
      const request = store.get(id);
      request.onsuccess = () => result(request.result);
    });
  },
  create(fields) {
    const now = new Date().toISOString();
    const item = { ...fields, id: crypto.randomUUID(), criadoEm: now, atualizadoEm: now };
    return transaction('readwrite', (store, result) => { store.add(item); result(item); });
  },
  update(id, fields) {
    return transaction('readwrite', (store, result) => {
      const request = store.get(id);
      request.onsuccess = () => {
        if (!request.result) { store.transaction.abort(); return; }
        const item = { ...request.result, ...fields, id, atualizadoEm: new Date().toISOString() };
        store.put(item);
        result(item);
      };
    });
  },
  delete(id) {
    return transaction('readwrite', (store, result) => { store.delete(id); result(id); });
  }
};
