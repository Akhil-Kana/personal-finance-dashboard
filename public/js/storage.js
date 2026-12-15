const DB_NAME = "personal-finance-dashboard";
const DB_VERSION = 1;
const STORES = ["transactions", "budgets", "obligations", "settings"];

export class LocalDataStorage {
  constructor() { this.dbPromise = null; }
  async open() {
    if (this.dbPromise) return this.dbPromise;
    this.dbPromise = new Promise((resolve, reject) => {
      const request = indexedDB.open(DB_NAME, DB_VERSION);
      request.onupgradeneeded = () => {
        const db = request.result;
        for (const name of STORES) {
          if (!db.objectStoreNames.contains(name)) {
            const store = db.createObjectStore(name, { keyPath: "id" });
            if (name === "transactions") {
              store.createIndex("date", "date");
              store.createIndex("fingerprint", "fingerprint", { unique: false });
              store.createIndex("category", "category");
            }
          }
        }
      };
      request.onsuccess = () => resolve(request.result);
      request.onerror = () => reject(request.error || new Error("Unable to open local database."));
      request.onblocked = () => reject(new Error("Database upgrade blocked by another open tab."));
    });
    return this.dbPromise;
  }
  async all(storeName) {
    const db = await this.open();
    return new Promise((resolve, reject) => {
      const tx = db.transaction(storeName, "readonly");
      const req = tx.objectStore(storeName).getAll();
      req.onsuccess = () => resolve(req.result || []);
      req.onerror = () => reject(req.error);
    });
  }
  async get(storeName, id) {
    const db = await this.open();
    return new Promise((resolve, reject) => {
      const req = db.transaction(storeName, "readonly").objectStore(storeName).get(id);
      req.onsuccess = () => resolve(req.result || null);
      req.onerror = () => reject(req.error);
    });
  }
  async put(storeName, value) {
    const db = await this.open();
    return new Promise((resolve, reject) => {
      const tx = db.transaction(storeName, "readwrite");
      tx.objectStore(storeName).put(value);
      tx.oncomplete = () => resolve(value);
      tx.onerror = () => reject(tx.error);
      tx.onabort = () => reject(tx.error || new Error("Storage operation aborted."));
    });
  }
  async putMany(storeName, values) {
    if (!values.length) return;
    const db = await this.open();
    return new Promise((resolve, reject) => {
      const tx = db.transaction(storeName, "readwrite");
      const store = tx.objectStore(storeName);
      values.forEach(value => store.put(value));
      tx.oncomplete = () => resolve();
      tx.onerror = () => reject(tx.error);
      tx.onabort = () => reject(tx.error || new Error("Storage operation aborted."));
    });
  }
  async delete(storeName, id) {
    const db = await this.open();
    return new Promise((resolve, reject) => {
      const tx = db.transaction(storeName, "readwrite");
      tx.objectStore(storeName).delete(id);
      tx.oncomplete = resolve;
      tx.onerror = () => reject(tx.error);
    });
  }
  async clearAll() {
    const db = await this.open();
    return new Promise((resolve, reject) => {
      const tx = db.transaction(STORES, "readwrite");
      STORES.forEach(name => tx.objectStore(name).clear());
      tx.oncomplete = resolve;
      tx.onerror = () => reject(tx.error);
    });
  }
  async snapshot() {
    const result = { schemaVersion: 1, exportedAt: new Date().toISOString(), currency: "USD" };
    for (const store of STORES) result[store] = await this.all(store);
    return result;
  }
}
export const storage = new LocalDataStorage();
