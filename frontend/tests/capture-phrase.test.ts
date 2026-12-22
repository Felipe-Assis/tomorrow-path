import { expect, test } from "vitest";
import { readPhrase } from "../src/components/QuickCapture/phrase";

// Segunda-feira, 26/10/2026.
const TODAY = "2026-10-26";
const read = (text: string, today = TODAY) => readPhrase(text, today).suggestions.map(({ kind, date }) => (kind === "due" ? "prazo " : "") + date).join(" ou ");

// O texto nunca muda; a segunda coluna é o que aparece em botão, à espera do toque.
test.each([
  ["dentista terça 15h", "2026-10-27"], ["Dentista na terça-feira às 15h30", "2026-10-27"], ["mercado na sex", "2026-10-30"], ["trocar lâmpadas sex", "2026-10-30"],
  ["regar plantas quarta", "2026-10-28"], ["reunião nesta sexta", "2026-10-30"], ["feira neste sábado de manhã", "2026-10-31"], ["reunião terça da semana que vem", "2026-11-03"],
  ["mercado dia 30", "2026-10-30"], ["mercado no dia 30", "2026-10-30"], ["renovar CNH dia 20", "2026-11-20"], ["boleto dia 5 do mês que vem", "2026-11-05"],
  ["aniversário da Bia 5 de novembro", "2026-11-05"], ["festa dia 1º", "2026-11-01"], ["ligar depois de amanhã, 9:30", "2026-10-28"], ["revisar daqui a duas semanas", "2026-11-09"],
  ["terminar o relatório em 3 dias", "2026-10-29"], ["jantar hoje à noite", "2026-10-26"], ["ligar para o banco ainda hoje", "2026-10-26"], ["academia amanhã 7h 1h", "2026-10-27"],
  ["Amanhã comprar pão", "2026-10-27"], ["sexta, pagar a luz", "2026-10-30"], ["sexta pagar a luz", "2026-10-30"], ["terça dentista", "2026-10-27"], ["dentista (terça)", "2026-10-27"],
  ["buscar as crianças na escola amanhã", "2026-10-27"], ["PAGAR LUZ SEXTA", "2026-10-30"], ["Show Sexta", "2026-10-30"], ["amanhã", "2026-10-27"], ["mandar áudio pro Zé amanhã", "2026-10-27"],
  ["reunião 15:00 amanhã", "2026-10-27"], ["consulta Dr. Paulo quinta", "2026-10-29"],
  // Iguais na forma, diferentes no sentido: quem decide é a pessoa.
  ["estudar prova sexta", "2026-10-30"], ["pagar diarista sexta", "2026-10-30"], ["trocar plantão domingo", "2026-11-01"], ["comprar ingresso show sábado", "2026-10-31"],
  ["cancelar reunião de sexta", "2026-10-30"], ["estudar para a prova de sexta", "2026-10-30"], ["pedir folga sexta", "2026-10-30"], ["remarcar dentista quinta", "2026-10-29"],
  ["avisar que não vou amanhã", "2026-10-27"], ["saber se a loja abre domingo", "2026-11-01"], ["ligar apenas amanhã", "2026-10-27"], ["reunião primeira sexta", "2026-10-30"],
  ["dentista terça 15h no centro", "2026-10-27"], ["almoço com Ana sexta, levar bolo", "2026-10-30"], ["pedir segunda via do boleto sexta", "2026-10-30"], ["reservar mesa para sábado", "2026-10-31"],
  // Intervalo sugere o começo; dois dias, os dois.
  ["dia 10 a 12 congresso", "2026-11-10"], ["sábado a segunda praia", "2026-10-31"], ["sábado ou domingo no parque", "2026-10-31 ou 2026-11-01"],
  // Dois sentidos, dois botões.
  ["reunião segunda 10h", "2026-10-26 ou 2026-11-02"], ["reunião próxima terça", "2026-10-27 ou 2026-11-03"], ["reunião terça que vem", "2026-10-27 ou 2026-11-03"],
  ["reunião nesta segunda", "2026-10-26"], ["reunião próxima segunda", "2026-11-02"], ["pagar até segunda", "prazo 2026-10-26 ou prazo 2026-11-02"],
  // "até" depois de verbo de entrega é prazo; sem ele, pode ser só até quando dura.
  ["pagar a luz até sexta", "prazo 2026-10-30"], ["entregar o trabalho até a próxima quarta-feira", "prazo 2026-10-28 ou prazo 2026-11-04"], ["entregar até o dia 5", "prazo 2026-11-05"],
  ["enviar imposto até sexta 18h", "prazo 2026-10-30"], ["entregar prazo 30/10", "prazo 2026-10-30"], ["boleto vence amanhã", "prazo 2026-10-27"], ["luz vence dia 10", "prazo 2026-11-10"],
  ["pagar aluguel até 30/10", "prazo 2026-10-30"], ["férias até dia 5", "2026-11-05"], ["relatório amanhã, prazo sexta", "prazo 2026-10-30 ou 2026-10-27"],
  // Número/número só com sinal claro; o ano aparece quando não é o atual.
  ["consulta 20/11/2026", "2026-11-20"], ["consulta dia 30/10", "2026-10-30"], ["consulta em 30/10", "2026-10-30"], ["consulta no 30/10", "2026-10-30"], ["festa sábado 7/11", "2026-11-07"], ["festa sexta, dia 6", "2026-11-06"],
  ["reunião dia 20/10", "2027-10-20"], ["reunião dia 20 de outubro", "2027-10-20"], ["consulta dia 29/02", "2028-02-29"],
])("sugere: %s", (text, dates) => {
  expect(read(text)).toBe(dates);
});

test.each([
  // Número/número sem sinal: parcela, apartamento, medida.
  "pagar prestação 10/12", "apto 11/12", "comprar chave 10/11", "pagar parcela 3/12", "ler 1/2 do livro", "enviar recap 12/11", "reunião 20/10", "visitar apto 11/12 às 10h",
  // Limite ou começo de período, não o dia.
  "antes de sexta comprar pão", "comprar pão antes de sexta", "dieta a partir de segunda", "ligar depois de quarta", "fechado desde sexta", "planejar a semana que vem", "reunião semana que vem terça",
  // Repetição.
  "todo dia 5 pagar aluguel", "pagar aluguel todo dia 5", "academia toda segunda", "academia toda ter", "aula às segundas", "regar plantas todo dia até sexta", "beber água a cada 2 horas",
  // Nomes, lugares e ordem.
  "ler Sexta-feira 13", "visitar Rua 7 de Setembro", "compras na 25 de março", "ir à Quinta Avenida", "ouvir a quinta sinfonia", "pedir segunda via do boleto", "pensar no amanhã",
  "ver a quarta temporada", "segunda tentativa de ligar", "quarta de cinzas comprar peixe", "até segunda ordem não viajar", "ver o jogo de sexta passada",
  // Dias úteis e números comuns.
  "entregar em 5 dias úteis", "preciso ter 15 reais", "dormir para ter 8h de sono", "descobrir seu dom", "visitar sex shop", "comprar 2 lâmpadas", "ler 1984", "reunião 3h", "ligar até 15h",
  // Datas que não existem ou já passaram.
  "IPVA dia 31/02", "consulta 20/10/2026", "consulta dia 20/10/2026", "ver fotos de 20 de outubro de 2025", "pagar até 20/10/2026",
  // Mais de dois dias.
  "segunda, quarta e sexta academia", "correr de manhã", "",
])("não sugere: %s", (text) => {
  expect(read(text)).toBe("");
});

test("nenhuma sugestão cai no passado, em nenhum dia do ano", () => {
  for (let i = 0; i < 366; i++) {
    const today = new Date(Date.UTC(2027, 11, 1 + i, 12)).toISOString().slice(0, 10);
    for (const text of ["hoje", "sexta", "próxima sexta", "dia 31", "dia 5 do mês que vem", "em 29/02", "dia 1/01", "31 de dezembro", "pagar até sab", "domingo da semana que vem"])
      for (const { date } of readPhrase(text, today).suggestions) expect(date >= today, `${text} em ${today}: ${date}`).toBe(true);
  }
});

test("o trecho é reconhecido inteiro: se ele muda, a sugestão é outra", () => {
  const keys = ["reunião de sexta", "reunião sexta da semana que vem", "reunião dia 10", "reunião dia 10 de dezembro", "reunião dia 10/12", "pagar até sexta"].map((text) => readPhrase(text, TODAY).suggestions[0].key);
  expect(new Set(keys).size).toBe(keys.length);
  expect(readPhrase("pagar a luz Até  Sexta", TODAY).suggestions[0].text).toBe("Até  Sexta");
});

test("repetição é dita, porque a captura guarda uma tarefa só", () => {
  expect(readPhrase("todo dia 5 pagar aluguel", TODAY).repeats).toBe("todo dia 5");
  expect(readPhrase("Academia às segundas-feiras", TODAY).repeats).toBe("às segundas-feiras");
  expect(readPhrase("trabalhar o dia todo", TODAY).repeats).toBeNull();
});

test.each([
  ["ler 30 min", 30], ["passar roupas 20 min", 20], ["ler 45 minutos", 45], ["caminhar meia hora", 30], ["estudar 1 hora", 60], ["estudar duas horas", 120], ["estudar por 2h", 120], ["estudar durante 1h30", 90],
])("%s: acha a duração", (text, minutes) => {
  expect(readPhrase(text, TODAY).minutes?.minutes).toBe(minutes);
});
test.each(["sair em 30 min", "reunião de 30 min", "15 min de alongamento", "chegar 10 min antes", "beber água a cada 2 horas", "dentista 15h", "0 min"])("%s não é duração", (text) => {
  expect(readPhrase(text, TODAY).minutes).toBeNull();
});

test("vira mês e ano sem depender do fuso da máquina", () => {
  expect(["pagar amanhã", "pagar sexta", "pagar dia 5/01", "boleto dia 5 do mês que vem"].map((text) => read(text, "2026-12-31"))).toEqual(["2027-01-01", "2027-01-01", "2027-01-05", "2027-01-05"]);
  expect(read("pagar dia 30", "2027-01-31")).toBe("2027-03-30");
});
