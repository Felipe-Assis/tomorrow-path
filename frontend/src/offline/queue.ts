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
  return (await entries()).filter(entry => entry.rejection === null).map(entry => entry.item);
}
export interface RejectedOperation {
  item: Operation;
  rejection: string;
}
async function entries(): Promise<{ item: Operation; rejection: string | null }[]> {
  return (await transaction("readonly", store => store.getAll())).map(value => {
    const { rejection, ...item } = value;
    return { item: normalizeOperation(item), rejection: typeof rejection === "string" ? rejection : null };
  });
}
export async function rejected(): Promise<RejectedOperation[]> {
  return (await entries()).flatMap(entry => entry.rejection === null ? [] : [{ item: entry.item, rejection: entry.rejection }]);
}
export async function enqueue(item: Operation): Promise<void> {
  const next = normalizeOperation(item);
  const db = await database();
  return new Promise((resolve, reject) => {
    const tx = db.transaction(STORE, "readwrite");
    const store = tx.objectStore(STORE);
    const request = store.add(next);
    request.onerror = event => {
      if (request.error?.name !== "ConstraintError") return; // qualquer outro erro aborta a transação
      // O mesmo client_id só conta como "já está na fila" se o item gravado for igual a este e ainda estiver pendente.
      event.preventDefault();
      try {
        const read = store.get(next.client_id);
        read.onsuccess = () => {
          try {
            const { rejection, ...stored } = read.result ?? {};
            if (rejection === undefined && JSON.stringify(normalizeOperation(stored)) === JSON.stringify(next)) return;
          } catch { /* item gravado inválido: tratado como conflito */ }
          tx.abort();
        };
      } catch { tx.abort(); }
    };
    tx.oncomplete = () => { db.close(); resolve(); };
    tx.onabort = () => { db.close(); reject(new Error("Não foi possível guardar neste celular. Tente de novo.")); };
    tx.onerror = () => {};
  });
}
export async function discard(client_id: string): Promise<void> {
  await transaction("readwrite", store => store.delete(client_id));
}

let sending: Promise<components["schemas"]["MobileSyncOut"]> | null = null;
export function flush(): Promise<components["schemas"]["MobileSyncOut"]> {
  if (sending) return sending;
  sending = (async () => {
    // Uma rodada percorre a fila inteira, sem repetir recusas nem impedir lotes posteriores.
    const queued = await pending();
    const results: components["schemas"]["MobileSyncOut"]["results"] = [];
    for (let start = 0; start < queued.length; start += 100) {
      const items = queued.slice(start, start + 100);
      const response = await postJson<components["schemas"]["MobileSyncOut"]>("/api/mobile/sync", { items });
      for (const result of response.results) {
        const item = items.find(item => item.client_id === result.client_id);
        if (!item) continue;
        if (result.status === "rejected") {
          await transaction("readwrite", store => store.put({ ...item, rejection: result.code ?? "not_accepted" }));
        } else if (["applied", "duplicate", "kept"].includes(result.status)) await discard(result.client_id);
        results.push(result);
      }
    }
    return { results };
  })().finally(() => { sending = null; });
  return sending;
}
