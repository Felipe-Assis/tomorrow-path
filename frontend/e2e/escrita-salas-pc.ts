// PC simulado da captura móvel: guarda fichas e recibos como a sala, sem rede nem conta real.
import { expect, type BrowserContext, type Page, type Route } from "@playwright/test";

type Fields = Record<string, string>;
export type Destination = { room: string; scope: string; installation_id: string; owner_id: string };
type Operation = Destination & { kind: "save"; draft_id: string; request_id: string; base_revision: number | null; fields: Fields };
type Card = { fields: Fields; revision: number; receipts: Map<string, { body: string; revision: number }> };

export const ANA = "a".repeat(64), RUI = "b".repeat(64);
const uuid = (n: number) => `00000000-0000-4000-8000-${String(n).padStart(12, "0")}`;
export const content = (owner = ANA, installation = 1): Destination => ({ room: "content", scope: "default", installation_id: uuid(installation), owner_id: owner });
export const social = (scope: "personal" | "work" = "personal", owner = ANA, installation = 2): Destination => ({ room: "social", scope, installation_id: uuid(installation), owner_id: owner });

export class Pc {
  /** `lost`: grava e perde a resposta. */
  mode: "ok" | "offline" | "denied" | "lost" | "refused" = "ok";
  items: Destination[];
  /** O dono configurado no PC, informado mesmo sem salas liberadas. */
  owner: string;
  /** Salas vinculadas que não responderam ao PC. */
  offline: string[] = [];
  readonly cards = new Map<string, Card>();
  readonly saves: Operation[] = [];
  asks = 0;
  private gate: Promise<void> | null = null;

  constructor(...items: Destination[]) { this.items = items; this.owner = items[0]?.owner_id ?? ANA; }

  /** Outra conta passa a ser a dona do PC, com ou sem salas liberadas. */
  changeOwner(owner: string, ...items: Destination[]) { this.owner = owner; this.items = items; }

  /** Segura as próximas respostas até chamar o retorno. Quem já está preso continua preso com `letNew`. */
  hold(): () => void {
    let release!: () => void;
    this.gate = new Promise(resolve => { release = resolve; });
    return () => { this.gate = null; release(); };
  }

  letNew() { this.gate = null; }

  async attach(target: BrowserContext | Page) {
    // Conta as respostas que a página já leu, para `late` saber quando a atrasada chegou ao app.
    await target.addInitScript(() => {
      const state = window as typeof window & { roomAnswers: number };
      state.roomAnswers = 0;
      const { fetch } = window;
      window.fetch = async (...args) => {
        const response = await fetch(...args);
        if (response.url.endsWith("/api/mobile/room-capture")) {
          const read = response.json.bind(response);
          response.json = () => read().finally(() => { state.roomAnswers += 1; });
        }
        return response;
      };
    });
    await target.route("**/api/mobile/room-capture", route => this.answer(route));
  }

  only(): Card {
    if (this.cards.size !== 1) throw new Error(`Esperava uma ficha, há ${this.cards.size}.`);
    return [...this.cards.values()][0];
  }

  private async answer(route: Route) {
    const body = route.request().postDataJSON() as { kind: "destinations" } | Operation;
    const { gate, mode } = this;
    const { owner: owner_id } = this;
    const items = this.items.filter(item => !this.offline.includes(item.room));
    if (body.kind === "destinations") this.asks += 1;
    let reply: Parameters<Route["fulfill"]>[0] | null;
    if (mode === "offline") reply = null;
    else if (mode === "denied") reply = { status: 403, json: { code: "not_owner", message: "Este endereço só abre para a conta do dono." } };
    else if (body.kind === "destinations") reply = { json: { owner_id, items, ...(this.offline.length && { offline: this.offline }) } };
    else if (mode === "refused") { this.saves.push(body); reply = { status: 422, json: { code: "validation_error", message: "Dados inválidos na requisição." } }; }
    else {
      this.saves.push(body);
      const json = this.save(body);
      reply = mode === "lost" ? null : json;
    }
    if (gate) await gate;
    // A página pode ter fechado enquanto a resposta estava presa.
    await (reply ? route.fulfill(reply) : route.abort()).catch(() => {});
  }

  private save({ draft_id, request_id, base_revision, fields, ...target }: Operation) {
    const receipt = { draft_id, request_id }, body = JSON.stringify({ base_revision, fields });
    if (target.owner_id !== this.owner || !this.items.some(item => item.owner_id === target.owner_id && item.room === target.room && item.installation_id === target.installation_id && item.scope === target.scope)) {
      return { status: 403, json: { code: "capture_forbidden", message: "Autorize a captura na sala no PC." } };
    }
    const card = this.cards.get(draft_id);
    const known = card?.receipts.get(request_id);
    if (known) return known.body === body ? { json: { ...receipt, status: "saved", revision: known.revision } }
      : { status: 409, json: { code: "capture_conflict", message: "A sessão ou a chave de envio mudou." } };
    if (!card) {
      if (base_revision !== null) return { json: { ...receipt, status: "unavailable" } };
      this.cards.set(draft_id, { fields, revision: 1, receipts: new Map([[request_id, { body, revision: 1 }]]) });
      return { json: { ...receipt, status: "saved", revision: 1 } };
    }
    if (base_revision !== card.revision) return { json: { ...receipt, status: "conflict", revision: card.revision, fields: card.fields } };
    card.fields = fields;
    card.revision += 1;
    card.receipts.set(request_id, { body, revision: card.revision });
    return { json: { ...receipt, status: "saved", revision: card.revision } };
  }
}

/** Solta a resposta atrasada e só volta quando o app a leu e terminou o que ela provocaria: cada rodada entra na
 *  fila do IndexedDB atrás das leituras já pedidas, e os quadros deixam o React desenhar. */
export async function late(page: Page, release: () => void) {
  const read = () => page.evaluate(() => (window as typeof window & { roomAnswers: number }).roomAnswers);
  const before = await read();
  release();
  await expect.poll(read).toBeGreaterThan(before);
  await page.evaluate(async () => {
    for (let round = 0; round < 3; round += 1) {
      await new Promise<void>((resolve, reject) => {
        const open = indexedDB.open("tomorrowpath-room-capture");
        open.onerror = () => reject(open.error);
        open.onsuccess = () => {
          const tx = open.result.transaction("captures", "readwrite");
          tx.objectStore("captures").count();
          tx.oncomplete = () => { open.result.close(); resolve(); };
          tx.onabort = () => reject(tx.error);
        };
      });
      await new Promise(resolve => requestAnimationFrame(() => requestAnimationFrame(resolve)));
    }
  });
}

/** Tudo o que a escrita deixou neste navegador. */
export function stored(page: Page) {
  return page.evaluate(async () => {
    const owner = localStorage.getItem("tp.mobile.room-writing-owner")?.match(/^[0-9a-f]{64}(?=:)/)?.[0] ?? null;
    if (!(await indexedDB.databases()).some(item => item.name === "tomorrowpath-room-capture")) return { owner, rows: null };
    const db = await new Promise<IDBDatabase>((resolve, reject) => {
      const open = indexedDB.open("tomorrowpath-room-capture");
      open.onsuccess = () => resolve(open.result); open.onerror = () => reject(open.error);
    });
    const rows = await new Promise<{ draft: { status: string; version: string; fields: Record<string, string> } | null; destination: Destination }[]>((resolve, reject) => {
      const all = db.transaction("captures").objectStore("captures").getAll();
      all.onsuccess = () => resolve(all.result); all.onerror = () => reject(all.error);
    });
    db.close();
    return { owner, rows };
  });
}
