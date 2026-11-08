// Textos da importação de CSV nas listas (X-8): número + substantivo no plural certo, sem zeros
// soltos, o site de origem no texto e uma mensagem por código de erro (voz e tom §4 e §6).
import { expect, test } from "vitest";
import { doneText, importErrorText, previewText } from "../src/views/Salas/importText";

test("prévia: filmes novos do site e quantos já estavam, no plural certo", () => {
  expect(previewText("filme", { source: "letterboxd", new: 3, existing: 2, ignored: 0 })).toBe("3 filmes novos do Letterboxd. 2 já estavam na lista.");
  expect(previewText("filme", { source: "imdb", new: 1, existing: 1, ignored: 0 })).toBe("1 filme novo do IMDb. 1 já estava na lista.");
  expect(previewText("serie", { source: "trakt", new: 1, existing: 0, ignored: 0 })).toBe("1 série nova do Trakt.");
  expect(previewText("serie", { source: "trakt", new: 4, existing: 0, ignored: 0 })).toBe("4 séries novas do Trakt.");
});

test("prévia: sem zeros, e o que ficou de fora vem por último", () => {
  expect(previewText("filme", { source: "letterboxd", new: 0, existing: 3, ignored: 0 })).toBe("Nenhum filme novo do Letterboxd. 3 já estavam na lista.");
  expect(previewText("filme", { source: "letterboxd", new: 2, existing: 0, ignored: 1 })).toBe("2 filmes novos do Letterboxd. 1 linha de outro tipo ficou de fora.");
  expect(previewText("filme", { source: "imdb", new: 2, existing: 0, ignored: 5 })).toBe("2 filmes novos do IMDb. 5 linhas de outro tipo ficaram de fora.");
  expect(previewText("filme", { source: "imdb", new: 0, existing: 0, ignored: 4 })).toBe("Nenhum filme neste arquivo do IMDb. 4 linhas de outro tipo ficaram de fora.");
});

test("depois de importar: quantos entraram, sem 0 e com o gênero certo", () => {
  expect(doneText("filme", { source: "letterboxd", created: 3, existing: 0, ignored: 0, batch: "a" })).toBe("3 filmes importados do Letterboxd.");
  expect(doneText("filme", { source: "trakt", created: 1, existing: 0, ignored: 0, batch: "a" })).toBe("1 filme importado do Trakt.");
  expect(doneText("serie", { source: "imdb", created: 1, existing: 0, ignored: 0, batch: "a" })).toBe("1 série importada do IMDb.");
  expect(doneText("serie", { source: "imdb", created: 2, existing: 0, ignored: 0, batch: "a" })).toBe("2 séries importadas do IMDb.");
  expect(doneText("filme", { source: "imdb", created: 0, existing: 3, ignored: 0, batch: null })).toBe("Nada novo para importar.");
});

test("erro: o que houve e o que fazer, uma mensagem por código", () => {
  const codes = ["list_layout_unknown", "list_too_large", "list_encoding", "list_csv_invalid", "upload_too_large", "upload_empty"];
  const texts = codes.map((code) => importErrorText(code));
  expect(new Set(texts).size).toBe(codes.length);
  expect(importErrorText("list_layout_unknown")).toBe("Esse arquivo não parece um export do Letterboxd, do IMDb ou do Trakt. Use o CSV da watchlist, do diário ou das avaliações.");
  expect(importErrorText("list_too_large")).toBe("O arquivo passa de 5.000 linhas. Divida em partes e importe uma de cada vez.");
  expect(importErrorText("list_encoding")).toBe("O arquivo não está em UTF-8. Exporte de novo pelo site.");
  expect(importErrorText("list_csv_invalid")).toBe("O arquivo tem linhas quebradas. Exporte de novo pelo site.");
  expect(importErrorText(undefined)).toBe("Não foi possível ler o arquivo. Nada foi gravado.");
});

test("erro sem código: só a recusa do servidor ou a leitura afirmam o resultado", () => {
  expect(importErrorText(undefined, "preview")).toBe("Não foi possível ler o arquivo. Nada foi gravado.");
  // Sem resposta ou com erro do servidor: importar ou desfazer pode ter acontecido, o texto manda conferir.
  expect(importErrorText("network", "import")).toBe("Não foi possível confirmar a importação. Ela pode já ter entrado, confira a lista. Importar de novo não repete o que já veio do mesmo site.");
  expect(importErrorText("http_500", "undo", 500)).toBe("Não foi possível confirmar se a importação foi desfeita. Confira a lista ou tente de novo. Desfazer de novo não apaga nada além desta importação.");
  for (const step of ["import", "undo"] as const) {
    expect(importErrorText("network", step, 0)).not.toMatch(/Nada foi gravado|continuam na lista/);
    expect(importErrorText("internal_error", step, 503)).not.toMatch(/Nada foi gravado|continuam na lista/);
  }
  // A recusa (4xx) é certa: o servidor não gravou nem apagou.
  expect(importErrorText("item_linked", "undo", 409)).toBe("Um item desta importação está ligado a uma meta. Remova o vínculo na meta e desfaça de novo. Os itens continuam na lista.");
  expect(importErrorText("not_found", "undo", 404)).toBe("O servidor recusou desfazer a importação. Os itens continuam na lista.");
  expect(importErrorText("validation_error", "import", 422)).toBe("O servidor recusou a importação. Nada foi gravado.");
  // O arquivo recusado antes de gravar mantém a mensagem do código.
  expect(importErrorText("list_too_large", "import", 400)).toBe("O arquivo passa de 5.000 linhas. Divida em partes e importe uma de cada vez.");
});
