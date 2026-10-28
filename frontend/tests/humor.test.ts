import { describe, expect, it } from "vitest";
import { moodRows, moodMissing } from "../src/views/Ano/Humor";
import { MOODS } from "../src/views/Hoje/model";

// X-10: um toque no Encerramento, sem nota nem média; no Ano, cor sempre com nome e contagem (GC §8).
describe("humor do dia", () => {
  it("o Encerramento oferece três opções, na ordem combinada", () => {
    expect(MOODS.map(([key, label]) => [key, label])).toEqual([["leve", "Leve"], ["normal", "Normal"], ["pesado", "Pesado"]]);
  });

  it("o Ano diz o nome e os dias de cada humor, sem média", () => {
    const rows = moodRows({ leve: 48, normal: 120, pesado: 1, sem_registro: 128 });
    expect(rows.map((row) => row.text)).toEqual(["Leve 48 dias", "Normal 120 dias", "Pesado 1 dia"]);
    expect(rows.map((row) => row.share)).toEqual([48 / 169, 120 / 169, 1 / 169]);
    expect(rows.map((row) => row.text).join(" ")).not.toMatch(/média|nota|\d+%/i);
  });

  it("dia sem registro aparece como texto discreto, sem cobrança", () => {
    expect(moodMissing({ leve: 1, normal: 0, pesado: 0, sem_registro: 296 })).toBe("Sem registro em 296 dias");
    expect(moodMissing({ leve: 1, normal: 0, pesado: 0, sem_registro: 1 })).toBe("Sem registro em 1 dia");
    expect(moodMissing({ leve: 1, normal: 0, pesado: 0, sem_registro: 0 })).toBeNull();
  });

  it("humor sem dia no ano fica de fora da barra", () => {
    expect(moodRows({ leve: 0, normal: 2, pesado: 0, sem_registro: 3 }).map((row) => row.key)).toEqual(["normal"]);
  });
});
