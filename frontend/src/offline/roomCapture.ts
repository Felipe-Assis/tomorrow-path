import { ApiError, postJson } from "../api/client";
import { isAccountDenied } from "../api/accountAccess";

const DB = "tomorrowpath-room-capture";
const STORE = "captures";
const PATH = "/api/mobile/room-capture";
const OWNER = /^[0-9a-f]{64}$/;
const UUID = /^[0-9a-f]{8}-[0-9a-f]{4}-4[0-9a-f]{3}-[89ab][0-9a-f]{3}-[0-9a-f]{12}$/;
// eslint-disable-next-line no-control-regex -- Mesmos separadores que o strip() usado pela API.
const STRIP = /^[\p{White_Space}\u001C-\u001F]+|[\p{White_Space}\u001C-\u001F]+$/gu;

export type RoomCaptureDestination = {
  owner_id: string;
  installation_id: string;
} & ({ room: "content"; scope: "default" } | { room: "social"; scope: "personal" | "work" });

export type RoomCaptureFields =
  | { title: string; public_text: string }
  | { person: string; commitment: string; due_date: string; draft: string };

type Snapshot = {
  destination: RoomCaptureDestination;
  version: string;
  draftId: string;
  fields: RoomCaptureFields;
};

export type RoomCaptureDraft = Snapshot & (
  | { status: "local" | "awaiting" | "unavailable"; revision: number | null }
  | { status: "saved"; revision: number }
  | { status: "conflict"; revision: number; pcFields: RoomCaptureFields }
);

export type RoomCaptureSlot = { version: string; draft: RoomCaptureDraft | null };
export type RoomCaptureAvailability = {
  owner_id: string;
  items: RoomCaptureDestination[];
  offline: RoomCaptureDestination["room"][];
};

type Row = {
  destination: RoomCaptureDestination;
  draft: RoomCaptureDraft | null;
  emptyVersion?: string;
  retryStarted?: boolean;
};
type UnconfirmedStatus = "offline" | "permission" | "denied" | "session" | "unverified" | "stale" | "cancelled";
type SendResult =
  | { status: "updated"; draft: RoomCaptureDraft }
  | { status: "invalid"; draft: null; editable: boolean }
  | { status: UnconfirmedStatus; draft: null };

function hasKeys(value: unknown, keys: string[]): value is Record<string, unknown> {
  if (typeof value !== "object" || value === null || Array.isArray(value)) return false;
  return Object.keys(value).length === keys.length && keys.every(key => Object.hasOwn(value, key));
}

function parseDestination(value: unknown): RoomCaptureDestination {
  if (hasKeys(value, ["room", "scope", "owner_id", "installation_id"])) {
    const { room, scope, owner_id, installation_id } = value;
    if (typeof owner_id === "string" && OWNER.test(owner_id)
      && typeof installation_id === "string" && UUID.test(installation_id)) {
      if (room === "content" && scope === "default") return { room, scope, owner_id, installation_id };
      if (room === "social" && (scope === "personal" || scope === "work")) {
        return { room, scope, owner_id, installation_id };
      }
    }
  }
  throw new Error("Destino de captura inválido.");
}

function textWithin(value: unknown, max: number, required = false): value is string {
  return typeof value === "string" && !/[\uD800-\uDFFF]/u.test(value) && [...value].length <= max
    && (!required || value.replace(STRIP, "").length > 0);
}

function validDay(value: unknown): value is string {
  if (typeof value !== "string" || !/^\d{4}-\d{2}-\d{2}$/.test(value) || value.startsWith("0000")) return false;
  const day = new Date(value);
  return Number.isFinite(day.getTime()) && day.toISOString().slice(0, 10) === value;
}

function parseFields(room: RoomCaptureDestination["room"], value: unknown): RoomCaptureFields {
  if (room === "content" && hasKeys(value, ["title", "public_text"])) {
    const { title, public_text } = value;
    if (textWithin(title, 240, true) && textWithin(public_text, 4000)) return { title, public_text };
  }
  if (room === "social" && hasKeys(value, ["person", "commitment", "due_date", "draft"])) {
    const { person, commitment, due_date, draft } = value;
    if (textWithin(person, 160, true) && textWithin(commitment, 500, true) && validDay(due_date)
      && textWithin(draft, 4000)) return { person, commitment, due_date, draft };
  }
  throw new Error("Confira os campos da captura.");
}

function changedSocialReturn(previous: RoomCaptureFields, next: RoomCaptureFields): boolean {
  return "person" in previous && "person" in next
    && (previous.person.replace(STRIP, "") !== next.person.replace(STRIP, "")
      || previous.commitment.replace(STRIP, "") !== next.commitment.replace(STRIP, "")
      || previous.due_date !== next.due_date);
}

function key({ owner_id, room, scope, installation_id }: RoomCaptureDestination): string {
  return [owner_id, room, scope, installation_id].join(":");
}

function openDatabase(): Promise<IDBDatabase> {
  return new Promise((resolve, reject) => {
    const open = indexedDB.open(DB, 1);
    open.onupgradeneeded = () => open.result.createObjectStore(STORE).createIndex("owner", "destination.owner_id");
    open.onsuccess = () => resolve(open.result);
    open.onerror = () => reject(new Error("Não foi possível abrir as capturas neste aparelho."));
  });
}

async function transact<T>(
  mode: "readonly" | "readwrite",
  query: (store: IDBObjectStore) => [IDBRequest, ...IDBRequest[]],
  apply: (store: IDBObjectStore, ...values: unknown[]) => T,
): Promise<T> {
  const db = await openDatabase();
  try {
    return await new Promise((resolve, reject) => {
      const tx = db.transaction(STORE, mode, { durability: "strict" });
      const store = tx.objectStore(STORE);
      const reads = query(store);
      let result: T;
      let failure: unknown;
      // O IndexedDB executa os pedidos da mesma transação na ordem em que entraram.
      reads[reads.length - 1].onsuccess = () => {
        try {
          result = apply(store, ...reads.map(read => read.result));
        } catch (error) {
          failure = error;
          tx.abort();
        }
      };
      tx.oncomplete = () => resolve(result);
      tx.onabort = () => reject(failure ?? new Error("Não foi possível acessar as capturas neste aparelho."));
    });
  } finally {
    db.close();
  }
}

function update<T>(
  destination: RoomCaptureDestination,
  apply: (store: IDBObjectStore, key: string, row: Row | undefined) => T,
): Promise<T> {
  const id = key(destination);
  return transact("readwrite", store => [store.get(id)], (store, row) => apply(store, id, row as Row | undefined));
}

function readSlot(row: Row | undefined): RoomCaptureSlot | null {
  const version = row?.draft?.version ?? row?.emptyVersion;
  return version ? { version, draft: row?.draft ?? null } : null;
}

function requireVersion(row: Row | undefined, expectedVersion: string) {
  const slot = readSlot(row);
  if (!slot || slot.version !== expectedVersion) {
    throw new Error("A captura mudou neste aparelho. Abra a versão atual antes de continuar.");
  }
}

export async function discoverRoomCaptureAvailability(signal?: AbortSignal): Promise<RoomCaptureAvailability> {
  signal?.throwIfAborted();
  const value = await postJson<unknown>(PATH, { kind: "destinations" });
  signal?.throwIfAborted();
  if ((!hasKeys(value, ["owner_id", "items"]) && !hasKeys(value, ["owner_id", "items", "offline"]))
    || typeof value.owner_id !== "string" || !OWNER.test(value.owner_id)
    || !Array.isArray(value.items) || value.items.length > 2) {
    throw new Error("Resposta de destinos inválida.");
  }
  const items = value.items.map(parseDestination);
  const { owner_id } = value;
  const offline = Object.hasOwn(value, "offline") ? value.offline : [];
  if (items.some(item => item.owner_id !== owner_id) || !Array.isArray(offline) || !offline.every(room => room === "content" || room === "social")
    || new Set([...items.map(item => item.room), ...offline]).size !== items.length + offline.length) {
    throw new Error("Resposta de destinos inválida.");
  }
  return { owner_id, items, offline };
}

export async function discoverRoomCaptureDestinations(signal?: AbortSignal): Promise<RoomCaptureDestination[]> {
  return (await discoverRoomCaptureAvailability(signal)).items;
}

export async function rememberRoomCaptureDestination(value: RoomCaptureDestination): Promise<RoomCaptureSlot> {
  const destination = parseDestination(value);
  return update(destination, (store, id, row) => {
    const slot = readSlot(row);
    if (slot) return slot;
    const version = crypto.randomUUID();
    store.put({ destination, draft: null, emptyVersion: version }, id);
    return { version, draft: null };
  });
}

export async function listLocalRoomCaptureDestinations(ownerId: string): Promise<RoomCaptureDestination[]> {
  if (!OWNER.test(ownerId)) throw new Error("Dono da captura inválido.");
  return transact("readonly", store => [store.index("owner").getAll(ownerId)],
    (_store, value) => (value as Row[]).filter(row => readSlot(row)).map(row => row.destination));
}

export async function readRoomCaptureSlot(value: RoomCaptureDestination): Promise<RoomCaptureSlot | null> {
  const id = key(parseDestination(value));
  return transact("readonly", store => [store.get(id)], (_store, value) => readSlot(value as Row | undefined));
}

export async function readRoomCapture(value: RoomCaptureDestination): Promise<RoomCaptureDraft | null> {
  return (await readRoomCaptureSlot(value))?.draft ?? null;
}

export async function saveRoomCaptureLocally(
  value: RoomCaptureDestination, expectedVersion: string, input: RoomCaptureFields,
): Promise<RoomCaptureDraft> {
  const destination = parseDestination(value);
  const fields = parseFields(destination.room, input);
  return update(destination, (store, id, row) => {
    const current = row?.draft ?? null;
    requireVersion(row, expectedVersion);
    if (current && current.status !== "local" && current.status !== "saved") {
      throw new Error("Resolva a captura atual antes de editar.");
    }
    if (current?.revision != null && changedSocialReturn(current.fields, fields)) {
      throw new Error("Para trocar a pessoa, o compromisso ou a data, inicie outro retorno no PC.");
    }
    const draft: RoomCaptureDraft = {
      destination, fields, draftId: current?.draftId ?? crypto.randomUUID(), version: crypto.randomUUID(),
      revision: current?.revision ?? null, status: "local",
    };
    store.put({ destination, draft }, id);
    return draft;
  });
}

export async function moveRoomCaptureLocally(
  sourceValue: RoomCaptureDestination, expectedVersion: string,
  destinationValue: RoomCaptureDestination, destinationVersion: string | null,
): Promise<RoomCaptureDraft> {
  const source = parseDestination(sourceValue);
  const destination = parseDestination(destinationValue);
  if (source.owner_id !== destination.owner_id || source.room !== destination.room || source.scope !== destination.scope) {
    throw new Error("A nova instalação precisa pertencer ao mesmo destino.");
  }
  const sourceKey = key(source), destinationKey = key(destination);
  const same = sourceKey === destinationKey;
  return transact("readwrite", store => same ? [store.get(sourceKey)] : [store.get(sourceKey), store.get(destinationKey)],
    (store, from, to) => {
      const sourceRow = from as Row | undefined;
      const current = sourceRow?.draft;
      requireVersion(sourceRow, expectedVersion);
      if (!current || current.status === "awaiting") {
        throw new Error("Resolva a captura atual antes de mover ou reiniciar.");
      }
      if (same) {
        requireVersion(sourceRow, destinationVersion ?? "");
      } else {
        const destinationRow = to as Row | undefined;
        if (destinationRow?.draft) throw new Error("O destino já tem uma captura guardada.");
        if (destinationVersion === null) {
          if (destinationRow) throw new Error("O destino mudou. Confira a versão atual antes de continuar.");
        } else {
          requireVersion(destinationRow, destinationVersion);
        }
      }
      const draft: RoomCaptureDraft = {
        destination, fields: current.fields, draftId: crypto.randomUUID(), version: crypto.randomUUID(),
        revision: null, status: "local",
      };
      store.put({ destination, draft }, destinationKey);
      if (!same) store.delete(sourceKey);
      return draft;
    });
}

function confirmedDraft(current: RoomCaptureDraft, value: unknown): RoomCaptureDraft {
  // A versão persistida da tentativa é também o request_id enquanto aguarda confirmação.
  const receiptKeys = ["draft_id", "request_id", "status"];
  const snapshot = { ...current, version: crypto.randomUUID() };
  if (hasKeys(value, receiptKeys) && value.status === "unavailable"
    && value.draft_id === current.draftId && value.request_id === current.version) {
    return { ...snapshot, status: "unavailable" };
  }
  if ((hasKeys(value, [...receiptKeys, "revision"]) || hasKeys(value, [...receiptKeys, "revision", "fields"]))
    && value.draft_id === current.draftId && value.request_id === current.version
    && typeof value.revision === "number" && Number.isSafeInteger(value.revision) && value.revision >= 1) {
    const revision = value.revision;
    if (value.status === "saved" && !Object.hasOwn(value, "fields")) return { ...snapshot, status: "saved", revision };
    if (value.status === "conflict" && Object.hasOwn(value, "fields")) {
      const pcFields = parseFields(current.destination.room, value.fields);
      if (changedSocialReturn(current.fields, pcFields)) return { ...snapshot, status: "unavailable" };
      return { ...snapshot, status: "conflict", revision, pcFields };
    }
  }
  throw new Error("Resposta da captura inválida.");
}

function failureStatus(error: unknown): UnconfirmedStatus | "invalid" {
  if (isAccountDenied(error)) return "denied";
  if (error instanceof ApiError) {
    if (error.status === 0 || error.status === 503) return "offline";
    if (error.status === 403 && error.code === "capture_forbidden") return "permission";
    if (error.status === 409) return "session";
    if (error.status === 413 || error.status === 422) return "invalid";
  }
  return "unverified";
}

export async function sendRoomCapture(
  value: RoomCaptureDestination, expectedVersion: string, signal: AbortSignal,
): Promise<SendResult> {
  const destination = parseDestination(value);
  const cancelled: SendResult = { status: "cancelled", draft: null };
  const denied: SendResult = { status: "denied", draft: null };
  const stale: SendResult = { status: "stale", draft: null };
  if (signal.aborted) return cancelled;
  const draft = await readRoomCapture(destination);
  if (signal.aborted) return cancelled;
  if (!draft || draft.version !== expectedVersion || (draft.status !== "local" && draft.status !== "awaiting")) {
    return stale;
  }

  async function blocked(version: string, status: UnconfirmedStatus | "invalid"): Promise<SendResult> {
    const current = await readRoomCapture(destination);
    if (signal.aborted) return cancelled;
    if (current?.version !== version) return stale;
    if (status === "invalid") return { status, draft: null, editable: false };
    return { status, draft: null };
  }

  let availability: RoomCaptureAvailability;
  try {
    // Compare o dono mesmo se o editor fechou enquanto a descoberta estava em curso.
    availability = await discoverRoomCaptureAvailability();
  } catch (error) {
    const status = failureStatus(error);
    if (status === "denied") return denied;
    if (signal.aborted) return cancelled;
    return blocked(expectedVersion, status);
  }
  if (availability.owner_id !== destination.owner_id) return denied;
  if (signal.aborted) return cancelled;
  const destinationKey = key(destination);
  if (!availability.items.some(item => key(item) === destinationKey)) {
    return blocked(expectedVersion, availability.offline.includes(destination.room) ? "offline" : "permission");
  }

  const frozen = await update(destination, (store, id, row) => {
    const current = row?.draft;
    if (!row || signal.aborted || current?.version !== expectedVersion) return null;
    if (current.status === "awaiting") {
      // Desde este ponto, uma recusa pode ser de qualquer uma das tentativas com este pedido.
      if (!row.retryStarted) store.put({ destination, draft: current, retryStarted: true }, id);
      return current;
    }
    if (current.status !== "local") return null;
    const draft: RoomCaptureDraft = { ...current, status: "awaiting", version: crypto.randomUUID() };
    store.put({ destination, draft }, id);
    return draft;
  });
  if (signal.aborted) return cancelled;
  if (!frozen) return stale;

  let confirmed: RoomCaptureDraft;
  try {
    const result = await postJson<unknown>(PATH, {
      ...destination, kind: "save", draft_id: frozen.draftId, request_id: frozen.version,
      base_revision: frozen.revision, fields: frozen.fields,
    });
    if (signal.aborted) return cancelled;
    confirmed = confirmedDraft(frozen, result);
  } catch (error) {
    const status = failureStatus(error);
    if (status === "denied") return denied;
    if (signal.aborted) return cancelled;
    if (status === "permission" || status === "session") return { status, draft: null };
    if (status !== "invalid" || draft.status !== "local") return blocked(frozen.version, status);

    const refused = await update<SendResult>(destination, (store, id, row) => {
      if (signal.aborted) return cancelled;
      if (row?.draft?.version !== frozen.version) return stale;
      if (row.retryStarted) return { status: "invalid", draft: null, editable: false };
      const local: RoomCaptureDraft = { ...frozen, status: "local", version: crypto.randomUUID() };
      store.put({ destination, draft: local }, id);
      return { status: "invalid", draft: null, editable: true };
    });
    return signal.aborted ? cancelled : refused;
  }

  // Uma aba pode ter resolvido ou descartado a tentativa enquanto a resposta viajava.
  const settled = await update<SendResult>(destination, (store, id, row) => {
    if (signal.aborted) return cancelled;
    if (row?.draft?.version !== frozen.version) return stale;
    store.put({ destination, draft: confirmed }, id);
    return { status: "updated", draft: confirmed };
  });
  return signal.aborted ? cancelled : settled;
}

export async function resolveRoomCaptureConflict(
  value: RoomCaptureDestination, expectedVersion: string, choice: "device" | "pc",
): Promise<RoomCaptureDraft> {
  const destination = parseDestination(value);
  return update(destination, (store, id, row) => {
    const current = row?.draft ?? null;
    requireVersion(row, expectedVersion);
    if (current?.status !== "conflict" || (choice !== "device" && choice !== "pc")) {
      throw new Error("Escolha qual texto manter no conflito atual.");
    }
    const { draftId, revision, fields, pcFields } = current;
    const draft: RoomCaptureDraft = {
      destination, draftId, revision, version: crypto.randomUUID(),
      fields: choice === "pc" ? pcFields : fields,
      status: choice === "pc" ? "saved" : "local",
    };
    store.put({ destination, draft }, id);
    return draft;
  });
}

export async function discardRoomCapture(value: RoomCaptureDestination, expectedVersion: string): Promise<void> {
  const destination = parseDestination(value);
  return update(destination, (store, id, row) => {
    requireVersion(row, expectedVersion);
    store.delete(id);
  });
}
