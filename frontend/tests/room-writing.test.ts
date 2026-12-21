import { afterEach, expect, test, vi } from "vitest";
import { joinEntries, limited, problems, sameText, summary, toFields, typed, type Destination, type Draft } from "../src/views/Mobile/roomWritingModel";
import { claimOwner, CLOSED, closeOwner, forgetOwner, isEmptyMark, ownerOf, readMark, sameSession, writeOwner } from "../src/views/Mobile/roomWritingOwner";

const owner_id = "a".repeat(64);
const id = (n: number) => `00000000-0000-4000-8000-00000000000${n}`;
const content = (n = 1): Destination => ({ room: "content", scope: "default", installation_id: id(n), owner_id });
const social = (scope: "personal" | "work", n = 2): Destination => ({ room: "social", scope, installation_id: id(n), owner_id });
const draft = (destination: Destination): Draft => ({ destination, draftId: id(7), version: id(8), status: "local", revision: null, fields: { title: "Sintética", public_text: "" } });

test("sem resposta do PC nenhum destino guardado é dado como ativo", () => {
  expect(joinEntries([{ destination: content(), version: id(6), draft: null }], null).map(entry => entry.link)).toEqual(["unknown"]);
});

test("instalação e área diferentes não herdam a permissão", () => {
  const rows = [{ destination: content(1), version: id(8), draft: draft(content(1)) }, { destination: social("work"), version: id(6), draft: null }];
  const entries = joinEntries(rows, { owner_id, items: [content(9), social("personal")], offline: [] });
  expect(entries.map(({ link, version }) => [link, version])).toEqual([["replaced", id(8)], ["missing", id(6)], ["active", null], ["active", null]]);
  expect(entries[0].current).toEqual({ destination: content(9), version: null, taken: false });
  expect(summary(entries[0])).toBe("Da ligação anterior com o PC");
  // Restaurada e com outra área: o texto de Trabalho não vira retorno de Pessoal.
  expect(joinEntries([{ destination: social("work", 2), version: id(6), draft: null }], { owner_id, items: [social("personal", 5)], offline: [] })[0]).toMatchObject({ link: "replaced", current: undefined });
});

test("sala que não respondeu não é tratada como permissão retirada", () => {
  const rows = [{ destination: content(), version: id(6), draft: null }];
  expect(joinEntries(rows, { owner_id, items: [social("work")], offline: ["content"] }).map(entry => entry.link)).toEqual(["offline", "active"]);
});

test("os limites contam caracteres e a data digitada vira o dia do contrato", () => {
  expect(problems("content", { title: "😀".repeat(240), public_text: "" })).toEqual({});
  expect(problems("content", { title: "😀".repeat(241), public_text: "" }).title).toContain("241");
  expect(Object.keys(problems("social", { person: " ", commitment: "", due_date: "31/02/2026", draft: "" }))).toEqual(["person", "commitment", "due_date"]);
  const values = { person: "Bia", commitment: "Voltar", due_date: "02/11/2026", draft: "" };
  expect(toFields(values)).toEqual({ ...values, due_date: "2026-11-02" });
  expect(sameText("social", values, toFields(values))).toBe(true);
  expect(sameText("social", typed("social"))).toBe(true);
});

test("a espera termina no prazo e na troca de tela", async () => {
  const never = () => new Promise<never>(() => {});
  await expect(limited(new AbortController().signal, 5, never)).rejects.toMatchObject({ name: "TimeoutError" });
  const owner = new AbortController();
  const waiting = limited(owner.signal, 5000, never);
  owner.abort();
  await expect(waiting).rejects.toMatchObject({ name: "AbortError" });
  await expect(limited(new AbortController().signal, 5000, async () => 1)).resolves.toBe(1);
});

function fakeStorage() {
  const values = new Map<string, string>();
  vi.stubGlobal("localStorage", { getItem: (key: string) => values.get(key) ?? null, removeItem: (key: string) => values.delete(key),
    setItem: (key: string, value: string) => { values.set(key, value); } });
}
afterEach(() => vi.unstubAllGlobals());

test("uma leitura vazia antiga não apaga a marca gravada depois, nem a do mesmo dono", () => {
  fakeStorage();
  writeOwner(owner_id);
  const seen = readMark();
  claimOwner(owner_id);
  forgetOwner(seen);
  expect(ownerOf(readMark())).toBe(owner_id);
  forgetOwner(readMark());
  expect(isEmptyMark(readMark())).toBe(true);
});

test("um aceite atrasado não reabre a conta recusada nem toma a marca de outra", () => {
  fakeStorage();
  writeOwner(owner_id);
  closeOwner(readMark());
  expect([readMark(), ownerOf(readMark())]).toEqual([CLOSED, null]);
  expect(() => claimOwner(owner_id)).toThrow();
  writeOwner("b".repeat(64));
  expect(() => claimOwner(owner_id)).toThrow();
  expect(ownerOf(readMark())).toBe("b".repeat(64));
});

test("recusa antes do aceite grava só o fechamento e não afeta uma sessão nova", () => {
  fakeStorage();
  const seen = readMark();
  expect(seen).toBeNull();
  expect(closeOwner(seen)).toBe(true);
  expect(readMark()).toBe(CLOSED);
  expect(ownerOf(readMark())).toBeNull();
  expect(() => claimOwner(owner_id, seen)).toThrow();

  writeOwner(owner_id);
  const confirmed = readMark();
  expect(closeOwner(seen)).toBe(false);
  expect(readMark()).toBe(confirmed);
});

test("aceite e descarte local avançam a revisão da marca dentro da mesma sessão", () => {
  fakeStorage();
  const legacy = `${owner_id}:${id(4)}`;
  localStorage.setItem("tp.mobile.room-writing-owner", legacy);
  expect(ownerOf(readMark())).toBe(owner_id);
  claimOwner(owner_id);
  const accepted = readMark();
  expect(accepted).not.toBe(legacy);
  expect(sameSession(legacy, accepted)).toBe(true);
  forgetOwner(accepted);
  expect(ownerOf(readMark())).toBeNull();
  expect(sameSession(legacy, readMark())).toBe(true);
  expect(closeOwner(legacy)).toBe(true);
  expect(readMark()).toBe(CLOSED);
  writeOwner(owner_id);
  const returned = readMark();
  expect(closeOwner(legacy)).toBe(false);
  expect(readMark()).toBe(returned);
});

test("uma recusa com falha de leitura vale para a sessão e não para uma reconfirmação", () => {
  fakeStorage();
  writeOwner(owner_id);
  const seen = readMark();
  claimOwner(owner_id);
  const getItem = vi.spyOn(localStorage, "getItem").mockImplementation(() => { throw new Error("Leitura indisponível."); });
  try {
    expect(closeOwner(seen)).toBe(true);
  } finally {
    getItem.mockRestore();
  }
  expect(readMark()).toBe(CLOSED);
  writeOwner(owner_id);
  expect(ownerOf(readMark())).toBe(owner_id);
});
