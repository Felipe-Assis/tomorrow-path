// Ajustes › Pulseira (V-10): frases de resultado da leitura e aviso de noites paradas.
// Fontes: R11 §6.5 ("Nenhuma noite nova desde …" após três dias), 02-voz-e-tom §6.2.
import { expect, test } from "vitest";
import type { Band } from "../src/views/Ajustes/Pulseira/api";
import { readNotice, staleSince, undoLabel, undoNotice } from "../src/views/Ajustes/Pulseira/model";

function band(extra: Partial<Band> = {}): Band {
  return {
    folder: "C:/Sync/GB", device_id: 1, devices_seen: [1], status: "ok", last_success_at: "2026-10-26T12:00:00+00:00",
    last_error_code: null, unreadable_file_date: null, last_night_date: "2026-10-25", last_batch: null, daily_metrics_enabled: false, ...extra,
  };
}
const batch = (id: number, night_count: number) => ({ id, night_count, created_at: "2026-10-26T12:00:00+00:00" });

test("a leitura diz quantas noites vieram", () => {
  expect(readNotice(band({ last_batch: batch(1, 2) }), band({ last_batch: batch(2, 2) }))).toBe("2 noites novas.");
  expect(readNotice(undefined, band({ last_batch: batch(1, 1) }))).toBe("1 noite nova.");
});

test("sem lote novo, a leitura diz que não veio noite", () => {
  expect(readNotice(band({ last_batch: batch(2, 2) }), band({ last_batch: batch(2, 2) }))).toBe("Nenhuma noite nova.");
  expect(readNotice(band(), band())).toBe("Nenhuma noite nova.");
});

test("leitura que falhou não ganha frase de resultado", () => {
  expect(readNotice(band(), band({ status: "erro" }))).toBeNull();
  expect(readNotice(band(), band({ status: "atrasada" }))).toBeNull();
});

test("desfazer diz quantas noites saíram", () => {
  expect(undoNotice(2)).toBe("2 noites saíram.");
  expect(undoNotice(1)).toBe("1 noite saiu.");
});

test("aviso de noites paradas só a partir de três dias da última noite", () => {
  expect(staleSince(band({ last_night_date: "2026-10-23" }), "2026-10-26")).toBe("2026-10-23");
  expect(staleSince(band({ last_night_date: "2026-10-24" }), "2026-10-26")).toBeNull();
  expect(staleSince(band({ last_night_date: null }), "2026-10-26")).toBeNull();
});

test("sem leitura em ordem não há aviso de noites paradas", () => {
  expect(staleSince(band({ last_night_date: "2026-10-01", status: "atrasada" }), "2026-10-26")).toBeNull();
  expect(staleSince(band({ last_night_date: "2026-10-01", folder: null }), "2026-10-26")).toBeNull();
});

test("uma leitura que só trouxe números não conta noites", () => {
  expect(readNotice(band({ last_batch: batch(1, 2) }), band({ last_batch: batch(2, 0) }))).toBe("Nenhuma noite nova.");
  expect(undoNotice(0)).toBe("Leitura desfeita.");
  expect(undoLabel(0)).toBe("Desfazer a última leitura");
  expect(undoLabel(1)).toBe("Desfazer a última leitura (1 noite)");
  expect(undoLabel(3)).toBe("Desfazer a última leitura (3 noites)");
});
