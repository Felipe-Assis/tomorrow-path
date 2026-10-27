// Cor do céu vivo (WP 2.10): 8 paradas pela altura do sol em OKLab, clima que só tira cor e luz,
// Noite que escurece 10% e tinta do chão por contraste (R10 §2, §3.4, §6; MASTER §5.4).
import { expect, test } from "vitest";
import { RIO, sunAltitude, sunDay } from "../src/lib/sol";
import { climaOf, contrast, phaseName, sky, toOklab, type Clima } from "../src/views/Hoje/Ceu/cor";
import { tokens } from "./ceu-tokens";

const day = tokens("light");
const night = tokens("dark");
const dim = (token: (name: string) => string) => Number(token("ceu-tema-escurece"));

test("nomes da fase pelas fronteiras astronômicas", () => {
  expect(phaseName(-14, true)).toBe("Noite");
  expect(phaseName(-7, true)).toBe("Hora azul");
  expect(phaseName(-2, true)).toBe("Aurora");
  expect(phaseName(-2, false)).toBe("Ocaso");
  expect(phaseName(-0.833, true)).toBe("Hora dourada");
  expect(phaseName(3, false)).toBe("Hora dourada");
  expect(phaseName(6, true)).toBe("Dia");
});

test("na altura de uma parada, o céu limpo é a própria parada do design system", () => {
  const dia = sky(14, true, day, "limpo", 0);
  expect(dia.alto).toBe(day("ceu-dia-alto"));
  expect(dia.baixo).toBe(day("ceu-dia-baixo"));
  const ocaso = sky(-2, false, day, "limpo", 0);
  expect(ocaso.meio).toBe(day("ceu-ocaso-meio"));
  const noite = sky(-30, true, day, "limpo", 0);
  expect(noite.alto).toBe(day("ceu-noite-alto"));
});

test("entre duas paradas, a cor fica entre as duas em OKLab", () => {
  const meio = toOklab(sky(5.5, true, day, "limpo", 0).alto)[0];
  const [a, b] = [toOklab(day("ceu-dourada-alto"))[0], toOklab(day("ceu-dia-alto"))[0]];
  expect(meio).toBeGreaterThan(Math.min(a, b));
  expect(meio).toBeLessThan(Math.max(a, b));
});

test("o clima só tira cor e luz; a neblina clareia", () => {
  const limpo = toOklab(sky(30, true, day, "limpo", 0).alto);
  const chroma = (lab: number[]) => Math.hypot(lab[1], lab[2]);
  for (const clima of ["nublado-leve", "nublado", "chuva"] as Clima[]) {
    const lab = toOklab(sky(30, true, day, clima, 0).alto);
    expect(lab[0], clima).toBeLessThanOrEqual(limpo[0] + 1e-3);
    expect(chroma(lab), clima).toBeLessThan(chroma(limpo));
  }
  const nevoa = toOklab(sky(30, true, day, "neblina", 0).alto);
  expect(nevoa[0]).toBeGreaterThan(limpo[0]);
  expect(chroma(nevoa)).toBeLessThan(chroma(limpo));
});

test("o céu não depende do tema: a Noite só escurece a janela 10%", () => {
  expect(dim(day)).toBe(0);
  expect(dim(night)).toBeCloseTo(0.1);
  const claro = sky(30, true, day, "limpo", dim(day));
  const escuro = sky(30, true, night, "limpo", dim(night));
  expect(escuro.nome).toBe(claro.nome);
  expect(toOklab(escuro.alto)[0]).toBeCloseTo(toOklab(claro.alto)[0] * 0.9, 2);
});

test("WMO do 2.9 vira clima do céu; sem leitura, céu limpo pela hora", () => {
  expect(climaOf("limpo")).toBe("limpo");
  expect(climaOf("nublado_leve")).toBe("nublado-leve");
  expect(climaOf("nublado")).toBe("nublado");
  expect(climaOf("neblina")).toBe("neblina");
  expect(climaOf("chuva")).toBe("chuva");
  expect(climaOf(null)).toBe("limpo");
});

test("tinta do chão nunca abaixo do piso de 5,7:1, o dia inteiro, nos climas e nos dois temas", () => {
  const sun = sunDay("2026-10-24", RIO);
  let worst = Infinity;
  for (const token of [day, night]) {
    const piso = Number(token("ceu-chao-contraste-min"));
    for (const clima of ["limpo", "nublado-leve", "nublado", "chuva", "neblina"] as Clima[]) {
      for (let minute = 5 * 60; minute <= 25 * 60; minute += 5) {
        const at = new Date(Date.parse("2026-10-24T00:00:00-03:00") + minute * 60000);
        const value = sky(sunAltitude(at, RIO), at < sun.meioDia!, token, clima, dim(token));
        expect(contrast(value.tinta, value.chao), `${clima} ${minute}`).toBeGreaterThanOrEqual(piso);
        worst = Math.min(worst, value.contraste);
      }
    }
  }
  // Linha e tique ≥ 3:1 e rótulos ≥ 4,5:1 (R10 §2.3): o piso cobre os dois.
  expect(worst).toBeGreaterThanOrEqual(4.5);
});
