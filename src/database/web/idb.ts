import { DB_NAME, DB_VERSION, STORE_SPECS } from "@/database/schema/schema";
import { runMigrations } from "@/database/migrations/migrations";

let dbPromise: Promise<IDBDatabase> | null = null;

/** Open (and migrate) the IndexedDB database. Singleton promise. */
export function openAppDatabase(): Promise<IDBDatabase> {
  if (dbPromise) return dbPromise;
  dbPromise = new Promise((resolve, reject) => {
    const request = indexedDB.open(DB_NAME, DB_VERSION);
    request.onupgradeneeded = (event) => {
      const db = request.result;
      const oldVersion = event.oldVersion;
      runMigrations(db, oldVersion, STORE_SPECS);
    };
    request.onsuccess = () => resolve(request.result);
    request.onerror = () => {
      dbPromise = null;
      reject(request.error ?? new Error("Failed to open IndexedDB"));
    };
    request.onblocked = () => {
      reject(new Error("Database open blocked by another connection"));
    };
  });
  return dbPromise;
}

/** Test helper: forget the cached connection. */
export function resetDatabaseForTests(): void {
  dbPromise = null;
}

export function reqAsPromise<T>(request: IDBRequest<T>): Promise<T> {
  return new Promise((resolve, reject) => {
    request.onsuccess = () => resolve(request.result);
    request.onerror = () => reject(request.error ?? new Error("IDB error"));
  });
}

export function txDone(tx: IDBTransaction): Promise<void> {
  return new Promise((resolve, reject) => {
    tx.oncomplete = () => resolve();
    tx.onerror = () => reject(tx.error ?? new Error("IDB transaction error"));
    tx.onabort = () => reject(tx.error ?? new Error("IDB transaction aborted"));
  });
}

/** Run a callback against a single object store inside its own transaction. */
export async function withStore<T>(
  db: IDBDatabase,
  storeName: string,
  mode: IDBTransactionMode,
  fn: (store: IDBObjectStore) => T | Promise<T>,
): Promise<T> {
  const tx = db.transaction(storeName, mode);
  const store = tx.objectStore(storeName);
  const result = await fn(store);
  await txDone(tx);
  return result;
}
