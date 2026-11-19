import { postJson } from "../api/client";
import type { components } from "../api/types";
import { normalizeOperation, type Operation } from "./model";

const DB = "tomorrowpath-mobile";
const STORE = "queue";
type Mark = Extract<Operation, { kind: "habit" }>;
type Row = Operation & { phase?: "new" | "sending" | "settled"; desired?: Mark["result"]; rejection?: string };
type SyncOut = components["schemas"]["MobileSyncOut"];

function wire({ phase: _phase, desired: _desired, rejection: _rejection, ...item }: Row): Operation {
  return normalizeOperation(item);
}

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

export interface RejectedOperation {
  item: Operation;
  rejection: string;
}
export async function readQueue() {
  const rows: Row[] = await transaction("readonly", store => store.getAll());
  const pending: Operation[] = [], rejected: RejectedOperation[] = [], owned: Mark[] = [];
  for (const row of rows) {
    const item = wire(row);
    if (row.rejection) rejected.push({ item, rejection: row.rejection });
    else if (item.kind === "habit" && row.phase === "settled") owned.push(item);
    else pending.push(item.kind === "habit" && row.desired !== undefined ? { ...item, result: row.desired } : item);
  }
  return { pending, rejected, owned };
}

// Ler e alterar na mesma transação evita que duas abas congelem ou substituam a mesma marca.
async function update<T>(edit: (store: IDBObjectStore, rows: Row[]) => T): Promise<T> {
  const db = await database();
  return new Promise((resolve, reject) => {
    const tx = db.transaction(STORE, "readwrite");
    const store = tx.objectStore(STORE), read = store.getAll();
    let value: T;
    read.onsuccess = () => { try { value = edit(store, read.result); } catch { tx.abort(); } };
    tx.oncomplete = () => { db.close(); resolve(value); };
    tx.onabort = () => { db.close(); reject(new Error("Não foi possível guardar neste celular. Tente de novo.")); };
  });
}

export async function changeMark(habit_id: number, day: string, result: Mark["result"]) {
  return update((store, rows) => {
    const current = rows.find(r => r.kind === "habit" && r.habit_id === habit_id && r.day === day && !r.rejection);
    if (current?.kind === "habit" && current.phase !== "settled") {
      if (current.phase === "new") {
        if (result === null && !current.previous_client_id) { store.delete(current.client_id); return false; }
        store.put({ ...current, result });
      } else {
        // Uma fila antiga ou um envio sem resposta pode já ter chegado. Preserve seu UUID e corpo.
        store.put({ ...current, desired: result });
      }
    } else {
      if (!current && result === null) return false;
      if (current) store.delete(current.client_id);
      store.add({ kind: "habit", client_id: crypto.randomUUID(), habit_id, day, result, phase: "new",
        ...(current ? { previous_client_id: current.client_id } : {}) });
    }
    return true;
  });
}

export function forgetOlderMarks(day: string) {
  return update((store, rows) => {
    for (const row of rows) if (row.kind === "habit" && row.phase === "settled" && row.day < day) store.delete(row.client_id);
  });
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

let sending: Promise<SyncOut> | null = null;
export function flush(): Promise<SyncOut> {
  if (sending) return sending;
  sending = (async () => {
    // Uma rodada percorre a fila inteira, sem repetir recusas nem impedir lotes posteriores.
    const attempted = new Set<string>(), results: SyncOut["results"] = [];
    for (;;) {
      const items = await update((store, rows) => {
        const batch = rows.filter(r => !r.rejection && r.phase !== "settled" && !attempted.has(r.client_id)).slice(0, 100);
        for (const r of batch) if (r.kind === "habit") store.put({ ...r, phase: "sending" });
        return batch.map(wire);
      });
      if (!items.length) break;
      for (const item of items) attempted.add(item.client_id);
      const response = await postJson<SyncOut>("/api/mobile/sync", { items });
      await update((store, rows) => {
        for (const result of response.results) {
          if (!items.some(i => i.client_id === result.client_id)) continue;
          const row = rows.find(r => r.client_id === result.client_id);
          if (!row || row.phase === "settled" || row.rejection) continue;
          if (result.status === "rejected") {
            store.put({ ...wire(row), rejection: result.code ?? "not_accepted" });
          } else if (row.kind === "habit" && (result.status === "applied" || result.status === "duplicate")) {
            store.delete(row.client_id);
            if (row.desired !== undefined && row.desired !== row.result) {
              store.add({ kind: "habit", habit_id: row.habit_id, day: row.day, client_id: crypto.randomUUID(),
                ...(row.result !== null ? { previous_client_id: row.client_id } : {}), result: row.desired, phase: "new" });
            } else if (row.result !== null) store.put({ ...wire(row), phase: "settled" });
          } else if (["applied", "duplicate", "kept"].includes(result.status)) store.delete(row.client_id);
          results.push(result);
        }
      });
    }
    return { results };
  })().finally(() => { sending = null; });
  return sending;
}
