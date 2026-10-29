import { postJson } from "../api/client";
import type { components } from "../api/types";
import { normalizeOperation, type Operation } from "./model";

const DB = "tomorrowpath-mobile";
const STORE = "queue";

async function database(): Promise<IDBDatabase> {
  return new Promise((resolve, reject) => {
    const open = indexedDB.open(DB, 1);
    open.onupgradeneeded = () => open.result.createObjectStore(STORE, { keyPath: "client_id" });
    open.onsuccess = () => resolve(open.result);
    open.onerror = () => reject(new Error("Não foi possível abrir a fila neste celular."));
  });
}

async function transaction<T>(mode: IDBTransactionMode, work: (store: IDBObjectStore) => IDBRequest<T>): Promise<T> {
  const db = await database();
  return new Promise((resolve, reject) => {
    const tx = db.transaction(STORE, mode);
    const result = work(tx.objectStore(STORE));
    // Só confirmamos depois do commit, não no onsuccess do pedido individual.
    tx.oncomplete = () => { db.close(); resolve(result.result); };
    tx.onabort = () => { db.close(); reject(new Error("Não foi possível guardar neste celular. Tente de novo.")); };
    tx.onerror = () => {};
  });
}

export async function pending(): Promise<Operation[]> {
  return (await transaction("readonly", store => store.getAll())).map(normalizeOperation);
}
export async function enqueue(item: Operation): Promise<void> {
  await transaction("readwrite", store => store.add(normalizeOperation(item)));
}
export async function discard(client_id: string): Promise<void> {
  await transaction("readwrite", store => store.delete(client_id));
}

let sending: Promise<components["schemas"]["MobileSyncOut"]> | null = null;
export function flush(): Promise<components["schemas"]["MobileSyncOut"]> {
  if (sending) return sending;
  sending = (async () => {
    const items = (await pending()).slice(0, 100);
    if (!items.length) return { results: [] };
    const response = await postJson<components["schemas"]["MobileSyncOut"]>("/api/mobile/sync", { items });
    for (const result of response.results) {
      if (items.some(item => item.client_id === result.client_id) && ["applied", "duplicate", "kept"].includes(result.status)) await discard(result.client_id);
    }
    return response;
  })().finally(() => { sending = null; });
  return sending;
}
