import { useQuery } from "@tanstack/react-query";
import { request } from "../../api/client";
import type { components } from "../../api/types";

export const catalog = {
  watch: ["Watch Room", "Filmes, séries e diário de exibição"],
  social: ["Social Room", "Pessoas, agenda e retornos"],
  content: ["Content Room", "Produção, montagem e campanhas"],
  finance: ["Finance Room", "Contas, lançamentos e carteira"],
} as const;
type Id = keyof typeof catalog;
const summaryRooms = ["watch", "social", "content"] as const;
export type SummaryRoom = typeof summaryRooms[number];
const summaryPrefix = "#consultar-resumo-";

export function summaryShortcut(id: Id) {
  if (summaryRooms.some(room => room === id)) return `/salas${summaryPrefix}${id}`;
}

export function shortcutRoom(hash: string) {
  return summaryRooms.find(room => hash === `${summaryPrefix}${room}`);
}

export type RoomDoor = components["schemas"]["RoomDoorResponse"];
const roomUrls = {
  reading: "http://127.0.0.1:8788/",
  gaming: "http://127.0.0.1:8790/",
  watch: "http://127.0.0.1:8791/",
  social: "http://127.0.0.1:8795/",
  content: "http://127.0.0.1:8793/",
  finance: "http://127.0.0.1:8796/",
} satisfies Record<RoomDoor["room"], string>;

declare global {
  interface Window {
    readonly tomorrowPathDesktop?: { readonly rooms: readonly string[] };
  }
}

export function installedRooms() {
  return typeof window === "undefined" ? undefined : window.tomorrowPathDesktop?.rooms;
}

export function roomOpeningUrl(room: RoomDoor["room"], onPc: boolean, installed: readonly string[] | undefined, state?: RoomDoor["state"]) {
  if (!onPc) return;
  // Sem a lista do app, as duas salas do contrato v1 mantêm seus links no navegador.
  const legacy = installed === undefined && (room === "reading" || room === "gaming");
  if (legacy || installed?.includes(room) || state === "open") return roomUrls[room];
}

export const roomWindowTarget = { target: "_blank", rel: "noopener noreferrer" };

export type Preferences = { order: Id[]; hidden: Id[]; pinned: Id[] };
export const keys = Object.keys(catalog) as Id[];
export const initial: Preferences = { order: keys, hidden: [], pinned: [] };
export const storageKey = "tomorrowpath:outros-atalhos:1";

export function getPreferences(): Preferences {
  try {
    const data: unknown = JSON.parse(localStorage.getItem(storageKey) ?? "null");
    if (!data || typeof data !== "object") return initial;
    const { order, hidden, pinned } = data as { order?: unknown; hidden?: unknown; pinned?: unknown };
    const ordered = new Set<Id>();
    if (Array.isArray(order)) {
      for (const id of order) if (keys.includes(id as Id)) ordered.add(id as Id);
    }
    for (const key of keys) ordered.add(key);
    const selected = (values: unknown) => Array.isArray(values) ? keys.filter(key => values.includes(key)) : [];
    return { order: [...ordered], hidden: selected(hidden), pinned: selected(pinned) };
  } catch {
    return initial;
  }
}

export function isOnPc() {
  return typeof window === "undefined" || ["127.0.0.1", "localhost"].includes(window.location.hostname);
}

export function useRoomDoors(enabled = true) {
  return useQuery({
    queryKey: ["rooms", "doors"],
    queryFn: () => request<RoomDoor[]>("/api/rooms"),
    staleTime: 60_000,
    retry: false,
    enabled,
  });
}
