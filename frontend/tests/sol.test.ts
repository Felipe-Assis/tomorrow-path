// Sol e lua do céu vivo (WP 2.10): SunCalc 2.x no aparelho, sem rede (R10 §1; DD "Iteração 4").
import { expect, test } from "vitest";
import { RIO, moon, roundMinute, sunAltitude, sunDay } from "../src/lib/sol";

const hm = (value: Date | null) => value && new Intl.DateTimeFormat("pt-BR", { hour: "2-digit", minute: "2-digit", timeZone: "America/Sao_Paulo" }).format(value);
const at = (time: string) => new Date(`2026-10-24T${time}:00-03:00`);

test("Rio em 24/10/2026: sol nasce 05:13 e se põe 18:01", () => {
  const day = sunDay("2026-10-24", RIO);
  // A tela arredonda ao minuto (DD "Iteração 4"): 05:12:4x vira 05:13.
  expect(hm(roundMinute(day.nascer))).toBe("05:13");
  expect(hm(roundMinute(day.por))).toBe("18:01");
});

test("os eventos do dia saem em ordem e no dia civil do Rio", () => {
  const day = sunDay("2026-10-24", RIO);
  const order = [day.aurora, day.nascer, day.fimDaHoraDourada, day.meioDia, day.horaDourada, day.por, day.crepusculo];
  expect(order.every(Boolean)).toBe(true);
  const ms = order.map((value) => value!.getTime());
  expect([...ms].sort((a, b) => a - b)).toEqual(ms);
  expect(ms[0]).toBeGreaterThan(at("00:00").getTime());
  expect(ms[ms.length - 1]).toBeLessThan(at("23:59").getTime());
});

test("altura do sol: fronteiras do nascer, do meio-dia e da noite", () => {
  const day = sunDay("2026-10-24", RIO);
  // Altura aparente (com refração): no nascer o disco encosta no horizonte.
  expect(Math.abs(sunAltitude(day.nascer!, RIO))).toBeLessThan(1);
  expect(sunAltitude(day.meioDia!, RIO)).toBeGreaterThan(75);
  expect(sunAltitude(at("08:40"), RIO)).toBeGreaterThan(6);
  expect(sunAltitude(at("21:00"), RIO)).toBeLessThan(-10);
});

test("lua com altura e fração iluminada entre 0 e 1", () => {
  const value = moon(at("21:00"), RIO);
  expect(value.fraction).toBeGreaterThanOrEqual(0);
  expect(value.fraction).toBeLessThanOrEqual(1);
  expect(Math.abs(value.altitude)).toBeLessThanOrEqual(90);
  expect(typeof value.waxing).toBe("boolean");
});

test("arredonda ao minuto mais próximo e preserva o vazio", () => {
  expect(roundMinute(new Date("2026-10-24T05:12:30-03:00"))!.toISOString()).toBe("2026-10-24T08:13:00.000Z");
  expect(roundMinute(new Date("2026-10-24T05:12:29-03:00"))!.toISOString()).toBe("2026-10-24T08:12:00.000Z");
  expect(roundMinute(null)).toBeNull();
});
