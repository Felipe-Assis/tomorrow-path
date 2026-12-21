import { describe, expect, test, vi } from "vitest";
import { installedRooms, roomOpeningUrl } from "../src/views/Salas/atalhos";

const officialRooms = [
  ["reading", 8788],
  ["gaming", 8790],
  ["watch", 8791],
  ["social", 8795],
  ["content", 8793],
  ["finance", 8796],
] as const;

describe.each(officialRooms)("%s", (room, port) => {
  const url = `http://127.0.0.1:${port}/`;

  test("a sala instalada abre sem sondagem, com falha na sondagem ou fechada", () => {
    expect(roomOpeningUrl(room, true, [room])).toBe(url);
    expect(roomOpeningUrl(room, true, [room], "closed")).toBe(url);
  });

  test("a sala avulsa precisa de sondagem que confirme a abertura", () => {
    expect(roomOpeningUrl(room, true, [])).toBeUndefined();
    expect(roomOpeningUrl(room, true, [], "closed")).toBeUndefined();
    expect(roomOpeningUrl(room, true, [], "open")).toBe(url);
  });

  test("a entrada do celular não navega para o loopback", () => {
    expect(roomOpeningUrl(room, false, [room], "open")).toBeUndefined();
  });

  test("o navegador mantém o comportamento anterior", () => {
    const legacy = room === "reading" || room === "gaming";
    expect(roomOpeningUrl(room, true, undefined)).toBe(legacy ? url : undefined);
    expect(roomOpeningUrl(room, true, undefined, "closed")).toBe(legacy ? url : undefined);
    expect(roomOpeningUrl(room, true, undefined, "open")).toBe(url);
  });
});

test("uma instalação sem salas tem lista vazia e se distingue de um navegador sem objeto do app", () => {
  try {
    vi.stubGlobal("window", {});
    expect(installedRooms()).toBeUndefined();
    vi.stubGlobal("window", { tomorrowPathDesktop: { rooms: Object.freeze([]) } });
    expect(installedRooms()).toEqual([]);
  } finally {
    vi.unstubAllGlobals();
  }
});
