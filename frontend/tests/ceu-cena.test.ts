// Cena do céu vivo (WP 2.10): o que a tela escreve no palco a cada hora (R10 §2, §3.3, §3.4, §4;
// MASTER §5.4; DD "Iteração 4", Rio em 24/10/2026).
import { expect, test } from "vitest";
import { scene } from "../src/views/Hoje/Ceu/cena";
import { tokens } from "./ceu-tokens";

const day = tokens("light");
const at = (time: string) => new Date(`2026-10-24T${time}:00-03:00`);
const of = (time: string, clima: Parameters<typeof scene>[2] = "limpo", token = day) => scene("2026-10-24", at(time), clima, token);

test("o nome só cita a lua quando ela está desenhada", () => {
  const tarde = of("16:51");
  expect(Number(tarde.vars["--moon-op"])).toBe(0);
  expect(tarde.label).not.toContain(", lua");
  const noite = of("21:00");
  expect(Number(noite.vars["--moon-op"])).toBeGreaterThan(0);
  expect(noite.label).toContain(", lua");
  expect(tarde.moon).toContain("iluminada");
});

test("08:40 de céu limpo: dia, sol alto, nome do céu com nascer e pôr", () => {
  const value = of("08:40");
  expect(value.nome).toBe("Dia");
  expect(value.label).toMatch(/^Céu às 08:40 no Rio de Janeiro: dia, sol \d+° acima do horizonte, céu limpo\./);
  expect(value.label).toContain("Sol nasce 05:13 e se põe 18:01.");
  expect(Number(value.vars["--sun-op"])).toBe(1);
  expect(Number(value.vars["--stars-op"])).toBe(0);
});

test("05:30 é hora dourada; às 05:45 o sol do Rio ainda está baixo; 21:00 é noite com estrelas", () => {
  // No Rio a hora dourada da manhã acaba perto das 05:40 (no protótipo, de São Paulo, ia além).
  expect(of("05:30").nome).toBe("Hora dourada");
  expect(of("05:45").label).toMatch(/sol [6-9]° acima/);
  const noite = of("21:00");
  expect(noite.nome).toBe("Noite");
  expect(Number(noite.vars["--sun-op"])).toBe(0);
  expect(Number(noite.vars["--stars-op"])).toBeGreaterThan(0);
  expect(Number(of("21:00", "chuva").vars["--stars-op"])).toBe(0);
});

test("sem leitura do tempo, o céu segue a hora e o nome não fala do clima", () => {
  const value = of("15:30", null);
  expect(value.label).not.toMatch(/limpo|nublado|chuva|neblina/);
  expect(value.vars["--sky-top"]).toBe(of("15:30", "limpo").vars["--sky-top"]);
});

test("chuva às 15:30: nome com chuva e sol velado", () => {
  const value = of("15:30", "chuva");
  expect(value.label).toContain(", chuva.");
  expect(Number(value.vars["--sun-op"])).toBeLessThan(0.5);
});

test("tiques de nascer e pôr na escala das 05:00 à 01:00", () => {
  const value = of("08:40");
  expect(value.rise?.text).toBe("05:13");
  expect(value.set?.text).toBe("18:01");
  expect(value.rise!.hour).toBeCloseTo(5 + 12.7 / 60, 1);
  expect(value.set!.hour).toBeCloseTo(18 + 1 / 60, 1);
  expect(Number(value.vars["--sun-at"])).toBeCloseTo(8 + 40 / 60, 3);
});

test("Céu de hoje: horários do dia em ordem e a lua", () => {
  const value = of("08:40");
  expect(value.rows.map(([, name]) => name)).toEqual([
    "Começa a clarear", "Sol nasce", "Fim da hora dourada", "Sol mais alto", "Começa a hora dourada", "Sol se põe", "Escurece",
  ]);
  expect(value.rows[1][0]).toBe("05:13");
  expect(value.rows[5][0]).toBe("18:01");
  expect(value.moon).toMatch(/^Lua (crescente|minguante), \d+% iluminada$/);
});

test("arco do sol só acima do horizonte, dentro da escala", () => {
  const points = of("08:40").arc.split(" ").map((pair) => pair.split(",").map(Number));
  expect(points.length).toBeGreaterThan(50);
  for (const [x, y] of points) {
    expect(x).toBeGreaterThanOrEqual(0);
    expect(x).toBeLessThanOrEqual(1000);
    expect(y).toBeLessThanOrEqual(560);
  }
});
