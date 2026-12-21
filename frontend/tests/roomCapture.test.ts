import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";
import {
  discardRoomCapture, discoverRoomCaptureAvailability, discoverRoomCaptureDestinations, listLocalRoomCaptureDestinations, moveRoomCaptureLocally,
  readRoomCapture, readRoomCaptureSlot, rememberRoomCaptureDestination, resolveRoomCaptureConflict,
  saveRoomCaptureLocally, sendRoomCapture, type RoomCaptureDestination, type RoomCaptureFields,
} from "../src/offline/roomCapture";

// Simula a ordem dos pedidos e o rollback da transação, inclusive entre conexões.
function localDatabase() {
  type Read = { result?: unknown; onsuccess?: () => void };
  type Transaction = { oncomplete?: () => void; onabort?: () => void };
  type Stored = { destination: RoomCaptureDestination };
  let rows = new Map<string, Stored>();
  let tail = Promise.resolve();
  let failNextWrite = false;
  const transaction = (_store: string, mode: IDBTransactionMode) => {
    const tx: Transaction = {};
    let working: Map<string, Stored>;
    let aborted = false;
    const reads: { query: () => unknown; request: Read }[] = [];
    const read = (query: () => unknown) => {
      const request: Read = {};
      reads.push({ query, request });
      if (reads.length === 1) {
        tail = tail.then(() => {
          working = new Map(rows);
          for (const { query, request } of reads) {
            request.result = structuredClone(query());
            request.onsuccess?.();
          }
          if (mode === "readwrite" && failNextWrite) {
            failNextWrite = false;
            aborted = true;
          }
          if (aborted) tx.onabort?.();
          else {
            if (mode === "readwrite") rows = working;
            tx.oncomplete?.();
          }
        });
      }
      return request;
    };
    const store = {
      get: (key: string) => read(() => working.get(key)),
      put: (row: Stored, key: string) => working.set(key, structuredClone(row)),
      add: (row: Stored, key: string) => working.set(key, structuredClone(row)),
      delete: (key: string) => working.delete(key),
      index: () => ({ getAll: (ownerId: string) => read(() =>
        [...working.values()].filter(row => row.destination.owner_id === ownerId)) }),
    };
    return Object.assign(tx, { objectStore: () => store, abort: () => { aborted = true; } });
  };
  const db = { transaction, close() {} };
  return {
    open: () => {
      const request = { result: db, onsuccess: () => {} };
      queueMicrotask(() => request.onsuccess());
      return request;
    },
    failWrite: () => { failNextWrite = true; },
  };
}

const content = { room: "content", scope: "default", owner_id: "a".repeat(64),
  installation_id: "00000000-0000-4000-8000-000000000001" } as const;
const social = { ...content, room: "social", scope: "personal" } as const;
const fields = { title: "Pauta de teste", public_text: "Original do celular" };
const socialFields = { person: "Ana", commitment: "Retornar", due_date: "2030-06-17", draft: "Retorno de teste" };
const path = "/api/mobile/room-capture";
type Save = {
  kind: "save"; request_id: string; draft_id: string; base_revision: number | null; fields: unknown;
};
type ResponseBody = Save | { kind: "destinations" };
const fetcher = vi.fn<(path: string, init: RequestInit) => Promise<Response>>();
let bodies: ResponseBody[];
let database: ReturnType<typeof localDatabase>;

function respond(
  available: RoomCaptureDestination[] = [content, social],
  save: (op: Save) => Promise<Response> | Response = op => receipt(op, { status: "saved", revision: 1 }),
  offline?: RoomCaptureDestination["room"][],
  owner_id = available[0]?.owner_id ?? content.owner_id,
) {
  fetcher.mockImplementation(async (url, init) => {
    expect(url).toBe(path);
    expect(init).toMatchObject({ method: "POST", headers: { "Content-Type": "application/json", "X-TomorrowPath": "1" } });
    const body = JSON.parse(String(init.body)) as ResponseBody;
    bodies.push(body);
    return body.kind === "destinations" ? Response.json({ owner_id, items: available, offline }) : save(body);
  });
}

function receipt(op: Save, body: object): Response {
  return Response.json({ draft_id: op.draft_id, request_id: op.request_id, ...body });
}

function deferred<T>() {
  let resolve!: (value: T | PromiseLike<T>) => void;
  const promise = new Promise<T>(settle => { resolve = settle; });
  return { promise, resolve };
}

async function start(destination: RoomCaptureDestination, fields: RoomCaptureFields) {
  const { version } = await rememberRoomCaptureDestination(destination);
  return saveRoomCaptureLocally(destination, version, fields);
}

function send(destination: RoomCaptureDestination, version: string, signal = new AbortController().signal) {
  return sendRoomCapture(destination, version, signal);
}

beforeEach(() => {
  bodies = [];
  database = localDatabase();
  vi.stubGlobal("indexedDB", database);
  vi.stubGlobal("fetch", fetcher);
  respond();
});

afterEach(() => {
  vi.unstubAllGlobals();
  vi.resetAllMocks();
});

describe("captura móvel de salas", () => {
  it("só persiste mediante ação local, isola donos, instalações e escopos e recusa dados extras", async () => {
    expect(await discoverRoomCaptureDestinations()).toEqual([content, social]);
    expect(await listLocalRoomCaptureDestinations(content.owner_id)).toEqual([]);
    await expect(rememberRoomCaptureDestination({ ...content, token: "secreto" } as RoomCaptureDestination))
      .rejects.toThrow("Destino de captura inválido");
    const invalidFields = { ...fields, token: "secreto" };
    const empty = await rememberRoomCaptureDestination(content);
    const personalEmpty = await rememberRoomCaptureDestination(social);
    await expect(saveRoomCaptureLocally(content, empty.version, invalidFields)).rejects.toThrow("Confira os campos");
    await expect(saveRoomCaptureLocally(social, personalEmpty.version, { ...socialFields, due_date: "2030-02-30" }))
      .rejects.toThrow("Confira os campos");
    expect(await listLocalRoomCaptureDestinations(content.owner_id)).toEqual([content, social]);
    expect(await readRoomCapture(content)).toBeNull();
    const draft = await saveRoomCaptureLocally(content, empty.version, fields);
    expect(await readRoomCapture({ ...content, owner_id: "b".repeat(64) })).toBeNull();
    expect(await listLocalRoomCaptureDestinations("b".repeat(64))).toEqual([]);
    expect(await readRoomCapture({ ...content, installation_id: crypto.randomUUID() })).toBeNull();
    const personal = await saveRoomCaptureLocally(social, personalEmpty.version, socialFields);
    expect(personal.draftId).not.toBe(draft.draftId);
    expect(await readRoomCapture({ ...social, scope: "work" })).toBeNull();
    expect(bodies).toEqual([{ kind: "destinations" }]);
  });

  it("revalida consentimento e instalação antes de congelar ou transmitir texto", async () => {
    const local = await start(content, fields);
    respond([{ ...content, installation_id: crypto.randomUUID() }, social]);
    expect(await send(content, local.version)).toEqual({ status: "permission", draft: null });
    respond([{ ...content, owner_id: "b".repeat(64) }, social]);
    expect(await send(content, local.version)).toEqual({ status: "unverified", draft: null });
    fetcher.mockRejectedValueOnce(new TypeError("offline"));
    expect(await send(content, local.version)).toEqual({ status: "offline", draft: null });
    respond();
    database.failWrite();
    await expect(send(content, local.version)).rejects.toThrow("Não foi possível acessar");
    expect(bodies.every(body => body.kind === "destinations")).toBe(true);
    expect(await readRoomCapture(content)).toEqual(local);
  });

  it("repete exatamente o pedido cujo recibo se perdeu e corrige com a revisão original", async () => {
    const local = await start(content, fields);
    let applied: Save | undefined;
    respond([content], op => {
      if (!applied) {
        applied = op;
        throw new TypeError("resposta se perdeu");
      }
      expect(op).toStrictEqual(applied);
      return receipt(applied, { status: "saved", revision: 1 });
    });
    const lost = await send(content, local.version);
    expect(lost).toEqual({ status: "offline", draft: null });
    const frozen = (await readRoomCapture(content))!;
    expect(frozen).toMatchObject({ status: "awaiting", fields });
    expect(applied).toEqual({
      ...content, kind: "save", draft_id: local.draftId, request_id: frozen.version, base_revision: null, fields,
    });
    await expect(saveRoomCaptureLocally(content, frozen.version, { ...fields, title: "Outro" }))
      .rejects.toThrow("Resolva a captura");
    const recovered = await send(content, frozen.version);
    expect(recovered).toMatchObject({ status: "updated", draft: { status: "saved", revision: 1 } });
    const correction = await saveRoomCaptureLocally(content, recovered.draft!.version, { ...fields, title: "Revista" });
    expect(correction).toMatchObject({ status: "local", revision: 1, draftId: local.draftId });
    respond([content], op => {
      expect(op).toMatchObject({ draft_id: local.draftId, base_revision: 1, fields: correction.fields });
      expect(op.request_id).not.toBe(applied?.request_id);
      return receipt(op, { status: "saved", revision: 2 });
    });
    expect(await send(content, correction.version)).toMatchObject({ draft: { status: "saved", revision: 2 } });
    expect(bodies.map(body => body.kind)).toEqual(["destinations", "save", "destinations", "save", "destinations", "save"]);
  });

  it.each(["device", "pc"] as const)("exige escolha no conflito Social (%s) e conserva pessoa, motivo e data", async choice => {
    const submitted = { ...socialFields, person: "\u0085Ana\u001C", commitment: "\u2003Retornar\u00A0" };
    const local = await start(social, submitted);
    const saved = (await send(social, local.version)).draft!;
    expect(bodies[1]).toMatchObject({ fields: submitted });
    await expect(saveRoomCaptureLocally(social, saved.version, { ...socialFields, person: "Rui" }))
      .rejects.toThrow("inicie outro retorno");
    const changed = { ...submitted, draft: "Editado no celular" };
    const correction = await saveRoomCaptureLocally(social, saved.version, changed);
    const pcFields = { ...socialFields, draft: "Editado no PC" };
    respond([social], op => receipt(op, { status: "conflict", revision: 2, fields: pcFields }));
    const conflict = (await send(social, correction.version)).draft!;
    expect(conflict).toMatchObject({ status: "conflict", fields: changed, revision: 2, pcFields });
    expect(await send(social, conflict.version)).toMatchObject({ status: "stale" });
    const count = bodies.length;
    const resolved = await resolveRoomCaptureConflict(social, conflict.version, choice);
    expect(resolved).toMatchObject({ status: choice === "pc" ? "saved" : "local",
      fields: choice === "pc" ? pcFields : changed, revision: 2 });
    expect(resolved).not.toHaveProperty("pcFields");
    expect(bodies).toHaveLength(count);
    if (choice === "device") {
      respond([social], op => {
        expect(op).toMatchObject({ base_revision: 2, fields: changed });
        return receipt(op, { status: "saved", revision: 3 });
      });
      expect(await send(social, resolved.version)).toMatchObject({ draft: { status: "saved", revision: 3 } });
    }
  });

  it("mantém tentativa ambígua com erro de vínculo ou recibo incompatível e permite excluir", async () => {
    const local = await start(content, fields);
    respond([content], () => new Response(null, { status: 409 }));
    const blocked = await send(content, local.version);
    expect(blocked).toEqual({ status: "session", draft: null });
    const frozen = (await readRoomCapture(content))!;
    expect(frozen).toMatchObject({ status: "awaiting", fields });
    respond([content], () => Response.json({ code: "capture_forbidden", message: "Vínculo recusado." }, { status: 403 }));
    expect(await send(content, frozen.version)).toEqual({ status: "permission", draft: null });
    respond([content], op => receipt(op, { status: "saved", revision: 1, request_id: crypto.randomUUID() }));
    expect(await send(content, frozen.version)).toEqual({ status: "unverified", draft: null });
    respond([content], op => receipt(op, { status: "unavailable" }));
    const unavailable = (await send(content, frozen.version)).draft!;
    expect(unavailable).toMatchObject({ status: "unavailable", fields });
    await expect(discardRoomCapture(content, frozen.version)).rejects.toThrow("mudou");
    await discardRoomCapture(content, unavailable.version);
    expect(await readRoomCapture(content)).toBeNull();
    expect(await listLocalRoomCaptureDestinations(content.owner_id)).toEqual([]);
  });

  it("ignora autorização atrasada após sair e voltar ao mesmo destino", async () => {
    const local = await start(content, fields);
    const original = new AbortController();
    const entered = deferred<void>();
    const discover = deferred<Response>();
    fetcher.mockImplementationOnce(() => {
      entered.resolve();
      return discover.promise;
    });
    const late = send(content, local.version, original.signal);
    await entered.promise;
    original.abort();
    expect(await send(content, local.version)).toMatchObject({ status: "updated" });
    discover.resolve(Response.json({ owner_id: content.owner_id, items: [content] }));
    expect(await late).toEqual({ status: "cancelled", draft: null });
    expect(bodies.map(body => body.kind)).toEqual(["destinations", "save"]);
  });

  it("serializa duas abas e impede uma confirmação tardia de sobrescrever um novo rascunho", async () => {
    const { version } = await rememberRoomCaptureDestination(content);
    const attempts = await Promise.allSettled([
      saveRoomCaptureLocally(content, version, fields),
      saveRoomCaptureLocally(content, version, { ...fields, title: "Outra aba" }),
    ]);
    expect(attempts.map(result => result.status).sort()).toEqual(["fulfilled", "rejected"]);
    const local = (await readRoomCapture(content))!;
    const returned = deferred<Response>();
    const started = deferred<Save>();
    respond([content], op => { started.resolve(op); return returned.promise; });
    const original = send(content, local.version);
    const originalOp = await started.promise;
    expect(await send(content, local.version)).toMatchObject({ status: "stale" });
    const waiting = (await readRoomCapture(content))!;
    respond([content], op => {
      expect(op).toStrictEqual(originalOp);
      return receipt(op, { status: "saved", revision: 1 });
    });
    const recovered = (await send(content, waiting.version)).draft!;
    await discardRoomCapture(content, recovered.version);
    const next = await start(content, { ...fields, title: "Novo rascunho" });
    returned.resolve(receipt(originalOp, { status: "saved", revision: 1 }));
    expect(await original).toEqual({ status: "stale", draft: null });
    expect(next.draftId).not.toBe(local.draftId);
    expect(await readRoomCapture(content)).toEqual(next);
  });

  it("exige a versão atual do consentimento vazio mesmo após esquecer e lembrar na outra aba", async () => {
    const empty = await rememberRoomCaptureDestination(content);
    expect(empty).toMatchObject({ draft: null, version: expect.any(String) });
    expect(await readRoomCaptureSlot(content)).toEqual(empty);
    expect(await rememberRoomCaptureDestination(content)).toEqual(empty);
    await discardRoomCapture(content, empty.version);
    await expect(saveRoomCaptureLocally(content, empty.version, fields)).rejects.toThrow("mudou");
    // Clientes antigos passavam null quando o destino lembrado não tinha texto.
    await expect(saveRoomCaptureLocally(content, null as unknown as string, fields)).rejects.toThrow("mudou");
    expect(await readRoomCaptureSlot(content)).toBeNull();
    const newEmpty = await rememberRoomCaptureDestination(content);
    expect(newEmpty.version).not.toBe(empty.version);
    await expect(saveRoomCaptureLocally(content, empty.version, fields)).rejects.toThrow("mudou");
    await expect(discardRoomCapture(content, empty.version)).rejects.toThrow("mudou");
    expect(await readRoomCaptureSlot(content)).toEqual(newEmpty);
    const saved = await saveRoomCaptureLocally(content, newEmpty.version, fields);
    expect(await readRoomCaptureSlot(content)).toEqual({ version: saved.version, draft: saved });
  });

  it("descobre uma sala ativa com outra offline, sem transmitir para a sala offline", async () => {
    const contentDraft = await start(content, fields);
    const socialDraft = await start(social, socialFields);
    respond([social], undefined, ["content"]);
    expect(await discoverRoomCaptureAvailability()).toEqual({ owner_id: content.owner_id, items: [social], offline: ["content"] });
    expect(await discoverRoomCaptureDestinations()).toEqual([social]);
    expect(await send(content, contentDraft.version)).toEqual({ status: "offline", draft: null });
    expect(bodies.every(body => body.kind === "destinations")).toBe(true);
    expect(await send(social, socialDraft.version)).toMatchObject({ draft: { status: "saved" } });

    respond([], undefined, ["content", "social"]);
    expect(await discoverRoomCaptureAvailability()).toEqual({ owner_id: content.owner_id, items: [], offline: ["content", "social"] });
    expect(await send(content, contentDraft.version)).toEqual({ status: "offline", draft: null });
    respond([social], undefined, ["social"]);
    await expect(discoverRoomCaptureAvailability()).rejects.toThrow("Resposta de destinos inválida");
    fetcher.mockResolvedValueOnce(new Response(null, { status: 503 }));
    expect(await send(content, contentDraft.version)).toEqual({ status: "offline", draft: null });
  });

  it.each([413, 422])("permite editar uma correção local após recusa inicial %s, preservando a revisão", async httpStatus => {
    const initial = await start(content, fields);
    const saved = (await send(content, initial.version)).draft!;
    const correction = await saveRoomCaptureLocally(content, saved.version, { ...fields, title: "Primeira edição" });
    respond([content], () => new Response(null, { status: httpStatus }));
    const refused = await send(content, correction.version);
    expect(refused).toEqual({ status: "invalid", draft: null, editable: true });
    const local = (await readRoomCapture(content))!;
    expect(local).toMatchObject({ status: "local", draftId: initial.draftId, fields: correction.fields, revision: 1 });
    const attempt = bodies.at(-1) as Save;
    expect(attempt).toMatchObject({ kind: "save", draft_id: initial.draftId, base_revision: 1 });
    expect(local.version).not.toBe(attempt.request_id);
    expect(local.version).not.toBe(correction.version);
    expect(bodies.map(body => body.kind)).toEqual(["destinations", "save", "destinations", "save"]);
    const edited = await saveRoomCaptureLocally(content, local.version, { ...fields, title: "Edição revista" });
    respond([content], op => {
      expect(op).toMatchObject({ draft_id: initial.draftId, base_revision: 1, fields: edited.fields });
      expect(op.request_id).not.toBe(attempt.request_id);
      return receipt(op, { status: "saved", revision: 2 });
    });
    expect(await send(content, edited.version)).toMatchObject({ status: "updated", draft: { revision: 2 } });
  });

  it("uma recusa após perder a resposta mantém corpo e chave congelados", async () => {
    const local = await start(content, fields);
    respond([content], () => { throw new TypeError("resposta se perdeu"); });
    expect(await send(content, local.version)).toEqual({ status: "offline", draft: null });
    const frozen = (await readRoomCapture(content))!;
    const original = bodies.at(-1);
    respond([content], op => {
      expect(op).toEqual(original);
      return new Response(null, { status: 422 });
    });
    expect(await send(content, frozen.version)).toEqual({ status: "invalid", draft: null, editable: false });
    await expect(saveRoomCaptureLocally(content, frozen.version, { ...fields, title: "Outro" }))
      .rejects.toThrow("Resolva a captura");
  });

  it("a primeira recusa não libera o pedido depois de outra aba repetir o envio", async () => {
    const local = await start(content, fields);
    const firstStarted = deferred<Save>();
    const firstResponse = deferred<Response>();
    respond([content], op => { firstStarted.resolve(op); return firstResponse.promise; });
    const first = send(content, local.version);
    const op = await firstStarted.promise;
    const frozen = (await readRoomCapture(content))!;
    const retryStarted = deferred<Save>();
    const retryResponse = deferred<Response>();
    respond([content], op => { retryStarted.resolve(op); return retryResponse.promise; });
    const retry = send(content, frozen.version);
    expect(await retryStarted.promise).toEqual(op);
    firstResponse.resolve(new Response(null, { status: 422 }));
    expect(await first).toEqual({ status: "invalid", draft: null, editable: false });

    await discardRoomCapture(content, frozen.version);
    const replacement = await start(content, { ...fields, title: "Outro" });
    retryResponse.resolve(new Response(null, { status: 413 }));
    expect(await retry).toEqual({ status: "stale", draft: null });
    expect(await readRoomCapture(content)).toEqual(replacement);
  });

  it.each([{ person: "Outra pessoa" }, { commitment: "Outro compromisso" }, { due_date: "2030-06-18" }])(
    "bloqueia um conflito Social com mudança em um campo fixo (%j)", async change => {
      const local = await start(social, socialFields);
      respond([social], op => receipt(op, { status: "conflict", revision: 2,
        fields: { ...socialFields, draft: "Texto restrito do PC", ...change } }));
      const result = await send(social, local.version);
      expect(result).toMatchObject({ status: "updated", draft: { status: "unavailable", fields: socialFields } });
      expect(await readRoomCapture(social)).toEqual(result.draft);
      expect(JSON.stringify(result)).not.toContain("Texto restrito do PC");
    },
  );

  it("confirma o novo dono mesmo sem vínculos e recusa descoberta sem identidade", async () => {
    const local = await start(content, fields);
    const changedOwner = "b".repeat(64);
    respond([], undefined, undefined, changedOwner);
    expect(await discoverRoomCaptureAvailability()).toEqual({ owner_id: changedOwner, items: [], offline: [] });
    expect(await send(content, local.version)).toEqual({ status: "denied", draft: null });
    expect(await listLocalRoomCaptureDestinations(changedOwner)).toEqual([]);
    expect(await readRoomCapture(content)).toEqual(local);
    expect(bodies.every(body => body.kind === "destinations")).toBe(true);
    fetcher.mockResolvedValueOnce(Response.json({ items: [] }));
    await expect(discoverRoomCaptureAvailability()).rejects.toThrow("Resposta de destinos inválida");
  });

  it("distingue recusa da conta de vínculo revogado sem excluir texto guardado", async () => {
    const local = await start(content, fields);
    const accountDenied = () => Response.json({ code: "not_owner", message: "Conta sem acesso." }, { status: 403 });
    fetcher.mockResolvedValueOnce(accountDenied());
    expect(await send(content, local.version)).toEqual({ status: "denied", draft: null });
    expect(await readRoomCapture(content)).toEqual(local);

    respond([]);
    expect(await send(content, local.version)).toEqual({ status: "permission", draft: null });
    expect(bodies.every(body => body.kind === "destinations")).toBe(true);

    respond([content], accountDenied);
    expect(await send(content, local.version)).toEqual({ status: "denied", draft: null });
    expect(await readRoomCapture(content)).toMatchObject({ status: "awaiting", fields });
  });

  it("move em um commit e preserva a origem e o destino vazio se a gravação falhar", async () => {
    const origin = await start(content, fields);
    const destination = { ...content, installation_id: crypto.randomUUID() };
    const empty = await rememberRoomCaptureDestination(destination);
    database.failWrite();
    await expect(moveRoomCaptureLocally(content, origin.version, destination, empty.version))
      .rejects.toThrow("Não foi possível acessar");
    expect(await readRoomCapture(content)).toEqual(origin);
    expect(await readRoomCaptureSlot(destination)).toEqual(empty);

    const moved = await moveRoomCaptureLocally(content, origin.version, destination, empty.version);
    expect(moved).toMatchObject({ destination, status: "local", fields, revision: null });
    expect(moved.draftId).not.toBe(origin.draftId);
    expect(moved.version).not.toBe(empty.version);
    expect(await readRoomCaptureSlot(content)).toBeNull();
    expect(await readRoomCapture(destination)).toEqual(moved);
    expect(bodies).toEqual([]);
  });

  it("não copia quando a origem está obsoleta nem sobrescreve um destino existente", async () => {
    const first = await start(content, fields);
    const destination = { ...content, installation_id: crypto.randomUUID() };
    const fresh = await saveRoomCaptureLocally(content, first.version, { ...fields, title: "Edição recente" });
    await expect(moveRoomCaptureLocally(content, first.version, destination, null)).rejects.toThrow("mudou");
    expect(await readRoomCaptureSlot(destination)).toBeNull();

    const before = await rememberRoomCaptureDestination(destination);
    await expect(moveRoomCaptureLocally(content, fresh.version, destination, null)).rejects.toThrow("destino mudou");
    await discardRoomCapture(destination, before.version);
    const after = await rememberRoomCaptureDestination(destination);
    await expect(moveRoomCaptureLocally(content, fresh.version, destination, before.version)).rejects.toThrow("mudou");

    const other = await saveRoomCaptureLocally(destination, after.version, { ...fields, title: "Outro texto" });
    await expect(moveRoomCaptureLocally(content, fresh.version, destination, other.version))
      .rejects.toThrow("já tem uma captura");
    expect(await readRoomCapture(content)).toEqual(fresh);
    expect(await readRoomCapture(destination)).toEqual(other);
  });

  it("pode criar um destino ausente com opt-in e impede mudança de dono, sala ou escopo", async () => {
    const origin = await start(social, socialFields);
    const destination = { ...social, installation_id: crypto.randomUUID() };
    const crossed = [{ ...destination, owner_id: "b".repeat(64) }, { ...destination, scope: "work" } as const, content];
    for (const target of crossed) {
      await expect(moveRoomCaptureLocally(social, origin.version, target, null)).rejects.toThrow("mesmo destino");
      expect(await readRoomCaptureSlot(target)).toBeNull();
    }
    const moved = await moveRoomCaptureLocally(social, origin.version, destination, null);
    expect(await readRoomCaptureSlot(social)).toBeNull();
    expect(await readRoomCapture(destination)).toMatchObject({ fields: socialFields, draftId: moved.draftId });
  });

  it("reinicia em commit único sobre a versão exibida e impede mover uma tentativa em trânsito", async () => {
    const initial = await start(content, fields);
    const saved = (await send(content, initial.version)).draft!;
    await expect(moveRoomCaptureLocally(content, saved.version, content, initial.version)).rejects.toThrow("mudou");
    database.failWrite();
    await expect(moveRoomCaptureLocally(content, saved.version, content, saved.version))
      .rejects.toThrow("Não foi possível acessar");
    expect(await readRoomCapture(content)).toEqual(saved);
    const count = bodies.length;
    const reset = await moveRoomCaptureLocally(content, saved.version, content, saved.version);
    expect(reset).toMatchObject({ status: "local", fields, revision: null });
    expect(reset.draftId).not.toBe(saved.draftId);
    expect(await readRoomCapture(content)).toEqual(reset);
    expect(bodies).toHaveLength(count);

    respond([content], () => { throw new TypeError("resposta se perdeu"); });
    expect(await send(content, reset.version)).toEqual({ status: "offline", draft: null });
    const frozen = (await readRoomCapture(content))!;
    const other = { ...content, installation_id: crypto.randomUUID() };
    await expect(moveRoomCaptureLocally(content, frozen.version, content, frozen.version)).rejects.toThrow("Resolva");
    await expect(moveRoomCaptureLocally(content, frozen.version, other, null)).rejects.toThrow("Resolva");
    expect(await readRoomCapture(content)).toEqual(frozen);
    expect(await readRoomCaptureSlot(other)).toBeNull();
  });

  it("uma versão obsoleta não expõe a nova captura antes de validar a conta", async () => {
    const old = await start(content, fields);
    const latest = await saveRoomCaptureLocally(content, old.version, { ...fields, title: "Atual em outra aba" });
    const changedOwner = "b".repeat(64);
    respond([], undefined, undefined, changedOwner);
    expect(await send(content, old.version)).toEqual({ status: "stale", draft: null });
    fetcher.mockResolvedValueOnce(Response.json({ code: "not_owner", message: "Acesso recusado." }, { status: 403 }));
    expect(await send(content, old.version)).toEqual({ status: "stale", draft: null });
    expect(fetcher).not.toHaveBeenCalled();
    expect(await readRoomCapture(content)).toEqual(latest);
  });

  it.each(["not_owner", "capture_forbidden"])("mantém a classificação de 403 %s durante envio", async code => {
    const local = await start(content, fields);
    const posting = deferred<Save>();
    const reply = deferred<Response>();
    respond([content], op => { posting.resolve(op); return reply.promise; });
    const sending = send(content, local.version);
    await posting.promise;

    const changedOwner = "b".repeat(64);
    respond([], undefined, undefined, changedOwner);
    expect(await discoverRoomCaptureAvailability()).toEqual({ owner_id: changedOwner, items: [], offline: [] });
    reply.resolve(Response.json({ code, message: "Captura recusada." }, { status: 403 }));
    expect(await sending).toEqual({ status: code === "not_owner" ? "denied" : "permission", draft: null });
    expect(await readRoomCapture(content)).toMatchObject({ status: "awaiting", fields });
    expect(await listLocalRoomCaptureDestinations(changedOwner)).toEqual([]);
  });

  it("a falha de rede sem recusa mantém disponível a edição local já consentida", async () => {
    const local = await start(content, fields);
    fetcher.mockRejectedValueOnce(new TypeError("offline"));
    expect(await send(content, local.version)).toEqual({ status: "offline", draft: null });
    expect(await readRoomCaptureSlot(content)).toEqual({ version: local.version, draft: local });
    const edited = await saveRoomCaptureLocally(content, local.version, { ...fields, title: "Edição sem rede" });
    expect(edited).toMatchObject({ status: "local", fields: { title: "Edição sem rede" } });
  });

  it.each([
    ["owner_changed", "denied"],
    ["owner_same", "cancelled"],
    ["not_owner", "denied"],
    ["capture_forbidden", "cancelled"],
    ["csrf", "cancelled"],
  ] as const)("classifica a descoberta %s mesmo ao fechar o editor", async (outcome, status) => {
    const local = await start(content, fields);
    const controller = new AbortController();
    const entered = deferred<void>();
    const discover = deferred<Response>();
    fetcher.mockImplementationOnce(() => {
      entered.resolve();
      return discover.promise;
    });
    const sending = send(content, local.version, controller.signal);
    await entered.promise;
    controller.abort();
    discover.resolve(outcome === "owner_changed" || outcome === "owner_same"
      ? Response.json({ owner_id: outcome === "owner_changed" ? "b".repeat(64) : content.owner_id, items: [] })
      : Response.json({ code: outcome, message: "Pedido recusado." }, { status: 403 }));

    expect(await sending).toEqual({ status, draft: null });
    expect(fetcher).toHaveBeenCalledTimes(1);
    expect(await readRoomCapture(content)).toEqual(local);
  });

  it.each([
    [401, undefined, "denied"],
    [403, "not_owner", "denied"],
    [403, "capture_forbidden", "permission"],
    [403, "csrf", "unverified"],
    [403, "invalid_host", "unverified"],
    [403, "not_on_mobile", "unverified"],
    [403, undefined, "unverified"],
    [503, "not_owner", "offline"],
  ] as const)("classifica HTTP %s %s na descoberta e no POST", async (http, code, status) => {
    const local = await start(content, fields);
    const reply = () => code ? Response.json({ code, message: "Falha sintética." }, { status: http }) : new Response(null, { status: http });
    fetcher.mockResolvedValueOnce(reply());
    expect(await send(content, local.version)).toEqual({ status, draft: null });
    expect(await readRoomCapture(content)).toEqual(local);
    respond([content], reply);
    expect(await send(content, local.version)).toEqual({ status, draft: null });
    expect(await readRoomCapture(content)).toMatchObject({ status: "awaiting", fields });
  });

  it.each([
    ["not_owner", "denied"],
    ["capture_forbidden", "cancelled"],
  ] as const)("classifica o POST %s após o cancelamento do editor", async (code, status) => {
    const local = await start(content, fields);
    const controller = new AbortController();
    const posting = deferred<Save>();
    const reply = deferred<Response>();
    respond([content], op => { posting.resolve(op); return reply.promise; });
    const sending = send(content, local.version, controller.signal);
    await posting.promise;
    controller.abort();
    reply.resolve(Response.json({ code, message: "Captura recusada." }, { status: 403 }));

    expect(await sending).toEqual({ status, draft: null });
    expect(await readRoomCapture(content)).toMatchObject({ status: "awaiting", fields });
  });
});
