import { readFileSync, readdirSync } from "node:fs";
import path from "node:path";
import { PassThrough } from "node:stream";
import { createElement as h } from "react";
import { renderToPipeableStream, renderToStaticMarkup } from "react-dom/server";
import { createMemoryRouter, MemoryRouter, RouterProvider } from "react-router-dom";
import { QueryClient, QueryClientProvider } from "@tanstack/react-query";
import { expect, test } from "vitest";
import { settings } from "./settings-data";
import AppShell from "../src/app/AppShell";
import AppRoutes, { mvpPaths } from "../src/app/routes";
import Button, { ButtonLink } from "../src/components/Button";
import EmptyState from "../src/components/EmptyState";
import ErrorState from "../src/components/ErrorState";
import PageHeader from "../src/components/PageHeader";
import { secoes, sectionForHash } from "../src/views/Ajustes/secoes";

const render = async (path: string) => {
  const client = new QueryClient();
  client.setQueryData(["settings"], settings);
  client.setQueryData(["time", "tasks", ""], { items: [], total: 0, limit: 50, offset: 0 });
  const router = createMemoryRouter(
    [{ path: "*", element: h(AppShell, null, h(AppRoutes)) }],
    { initialEntries: [path] },
  );
  const tree = h(QueryClientProvider, { client }, h(RouterProvider, { router }));
  const html = new PassThrough();
  await new Promise<void>((resolve, reject) => {
    const renderer = renderToPipeableStream(tree, {
      // As asserções leem o HTML final, sem os scripts de transporte do Suspense.
      progressiveChunkSize: Number.MAX_SAFE_INTEGER,
      onAllReady() {
        renderer.pipe(html);
        resolve();
      },
      onError: reject,
    });
  });
  const chunks: Buffer[] = [];
  for await (const chunk of html) chunks.push(Buffer.from(chunk));
  return Buffer.concat(chunks).toString("utf8").replaceAll("<!-- -->", "");
};
const texto = (html: string) => html.replace(/<[^>]+>/g, " ").replace(/\s+/g, " ").trim();
const conteudo = (html: string) => texto(html.match(/<main[^>]*>([\s\S]*)<\/main>/)![1]);
const proibidos = /\b(marcos?|modo|rituais?|folga|palco|protagonista|manchete|próximo passo|zona|oops|ops)\b|!/i;

test("rotas do MVP seguem a tabela do 03 §7", () => {
  expect(mvpPaths).toEqual([
    "/hoje", "/hoje/encerrar", "/semana", "/mes/:month", "/dinheiro/investimentos",
    "/dinheiro/contas", "/dinheiro/lancamentos", "/dinheiro/faturas/:id", "/dinheiro/importar",
    "/dinheiro/categorias", "/dinheiro/regras", "/dinheiro/limites", "/dinheiro/recorrentes",
    "/tempo/agenda", "/tempo/tarefas", "/tempo/habitos",
    "/metas", "/metas/:id", "/metas/areas", "/listas/:id", "/salas", "/ajustes",
  ]);
});

// Hábitos, calendário, Hoje, Encerramento, Semana e Dinheiro têm dados do servidor e testes no e2e.
// A fatura (F-1) também lê o servidor: começa carregando, sem número inventado.
for (const pattern of [
  "/dinheiro/faturas/:id",
  "/tempo/agenda", "/tempo/tarefas",
  "/metas", "/metas/:id", "/metas/areas", "/listas/:id", "/salas", "/ajustes",
].filter(path => path !== "/ajustes")) {
  test(`${pattern} mostra estado vazio sem número fictício (03 §7)`, async () => {
    const path = pattern.replace(":month", "2026-10").replace(":id", "7");
    const html = await render(path);
    expect(html.match(/<h1[\s>]/g)).toHaveLength(1);
    if (path === "/salas") {
      expect(html).toContain('aria-labelledby="reading-nome"');
      expect(html).toContain('aria-labelledby="gaming-nome"');
      expect(conteudo(html)).toContain("Sem consulta");
    } else if (["/metas", "/metas/7", "/metas/areas", "/listas/7", "/tempo/agenda", "/dinheiro/faturas/7"].includes(path)) {
      // Telas com dados do servidor começam sem número inventado.
      expect(html).toMatch(/role="status"[^>]*>Carregando/);
    } else {
      expect(html).toContain('class="empty-state"');
      expect(html).toMatch(/<img class="empty-state__art"[^>]*alt=""/);
    }
    // O único número que pode aparecer é o ano que veio na própria URL (e a data de hoje no rótulo de Salas).
    const semData = path === "/salas" ? html.replace(/<p class="headline__kicker">[\s\S]*?<\/p>/, "") : html;
    expect(conteudo(semData).replaceAll("2026", "")).not.toMatch(/\d/);
    expect(texto(html)).not.toMatch(proibidos);
  });
}

test("Semana espera o servidor sem inventar valores (2.7)", async () => {
  const html = await render("/semana");
  expect(html.match(/<h1[\s>]/g)).toHaveLength(1);
  expect(html).toContain('aria-label="Carregando a semana"');
  // Fora do rótulo com o período, nenhum número antes de o servidor responder.
  const semRotulo = html.replace(/<p class="headline__kicker">[\s\S]*?<\/p>/, "");
  expect(conteudo(semRotulo)).not.toMatch(/\d/);
  expect(texto(html)).not.toMatch(proibidos);
});

test("calendário espera dados do servidor sem inventar valores", async () => {
  const html = await render("/mes/2026-10");
  expect(html.match(/<h1[\s>]/g)).toHaveLength(1);
  expect(html).toContain('<p role="status">Carregando o calendário…</p>');
  expect(conteudo(html).replaceAll("2026", "")).not.toMatch(/\d/);
  expect(texto(html)).not.toMatch(proibidos);
});

test("casca: rótulos da navegação e link de pular (MASTER §5.1; V§6 6.3)", async () => {
  const html = await render("/hoje");
  expect(html).toContain('<a class="skip-link" href="#conteudo">Pular para o conteúdo</a>');
  expect(html).toMatch(/<main[^>]*id="conteudo"/);
  expect(html).toMatch(/<nav class="app-nav"[^>]*aria-label="Navegação principal"/);
  expect(html).toMatch(/<ul class="app-nav__list" aria-label="Períodos">/);
  expect(html).toMatch(/<nav class="bottom-nav" aria-label="Períodos">/);
  expect(html).toMatch(/<nav class="area-strip" aria-label="Áreas e ajustes">/);
  expect(html).toMatch(/<p class="app-nav__title" id="[^"]+">Áreas<\/p>/);
  expect(texto(html)).not.toMatch(/rituais?/i);
  for (const [key, label] of [["1", "Hoje"], ["2", "Semana"], ["3", "Mês"], ["4", "Ano"], ["5", "Diário"]]) {
    expect(html).toMatch(new RegExp(`aria-keyshortcuts="${key}"[^>]*>.*?${label}<kbd class="app-nav__kbd" aria-hidden="true">${key}</kbd>`));
  }
  expect(html).not.toContain('aria-keyshortcuts="6"');
  expect(html).toMatch(/<button[^>]*class="app-nav__link app-nav__theme"[^>]*aria-pressed="false"[^>]*>.*?Noite<\/button>/);
});

test("Ajustes tem o botão que desliga o atalho de uma tecla (MASTER §5.1; WCAG 2.1.4)", async () => {
  const html = await render("/ajustes/aparencia");
  expect(html).toContain('<button type="button" class="button button--secondary" aria-pressed="true">Atalho de uma tecla<span aria-hidden="true">: ligado</span></button>');
});

test("Ajustes é um índice: h1 Ajustes, um cartão por seção e a linha de estado dos ajustes", async () => {
  const html = await render("/ajustes");
  expect(html.match(/<h1[\s>]/g)).toHaveLength(1);
  expect(html).toMatch(/<h1 class="headline__title">Ajustes<\/h1>/);
  expect(html).toContain('aria-label="Seções de Ajustes"');
  for (const item of secoes) expect(html).toContain(`href="/ajustes/${item.slug}"`);
  expect(html.match(/class="ajustes-indice__item"/g)).toHaveLength(18);
  const text = texto(html);
  for (const line of ["Integrações Nenhum arquivo importado", "Horários Ainda sem janela", "Claude (MCP) Desligado", "Lembretes Todos desligados", "Aparência e reserva Tema Dia · barra completa"]) {
    expect(text).toContain(line);
  }
  expect(html).toContain('href="/comecar"');
});

test("subpágina de Ajustes tem o nome da seção como h1 e volta ao índice", async () => {
  const html = await render("/ajustes/okx");
  expect(html.match(/<h1[\s>]/g)).toHaveLength(1);
  expect(html).toContain('<p class="headline__kicker"><a href="/ajustes" data-discover="true">Ajustes</a></p><h1 class="headline__title">OKX</h1>');
  expect(texto(html)).toContain("Voltar para Ajustes");
});

test("âncoras antigas de /ajustes levam à subpágina certa", () => {
  expect(sectionForHash("#horarios")).toBe("horarios");
  expect(sectionForHash("#sobre")).toBe("sobre");
  expect(sectionForHash("#ia")).toBe("ia");
  expect(sectionForHash("#geral")).toBe("aparencia");
  expect(sectionForHash("#reserva-title")).toBe("aparencia");
  expect(sectionForHash("#integration-okx")).toBe("integracoes");
  expect(sectionForHash("#revisao-agendada")).toBe("revisao-agendada");
  expect(sectionForHash("")).toBeUndefined();
  expect(sectionForHash("#conteudo")).toBeUndefined();
});

test("aria-current marca o período nas duas navegações e a área só na barra e na faixa", async () => {
  const mes = await render("/mes/2026-10");
  expect(mes.match(/aria-current="page"[^>]*>(?:<svg[\s\S]*?<\/svg>)?Mês/g)).toHaveLength(2);
  const salas = await render("/salas");
  expect(salas.match(/aria-current="page"/g)).toHaveLength(2);
  expect(salas.match(/<nav class="bottom-nav"[\s\S]*?<\/nav>/)![0]).not.toContain("aria-current");
});

test("rota fora do MVP ou mês inválido leva ao aviso de página inexistente", async () => {
  for (const path of ["/ano/1999", "/mes/2026-13", "/qualquer"]) {
    const html = await render(path);
    expect(html).toContain('class="error-state"');
    expect(html.match(/<h1[\s>]/g)).toHaveLength(1);
    expect(html).toContain('href="/hoje"');
  }
});

test("Button é type=button por padrão e ButtonLink tem a aparência do kit", () => {
  expect(renderToStaticMarkup(h(Button, null, "Salvar a meta"))).toBe(
    '<button type="button" class="button button--secondary">Salvar a meta</button>',
  );
  expect(renderToStaticMarkup(h(Button, { variant: "primary", type: "submit" }, "Fechar outubro"))).toBe(
    '<button type="submit" class="button button--primary">Fechar outubro</button>',
  );
  expect(renderToStaticMarkup(h(MemoryRouter, null, h(ButtonLink, { to: "/hoje", variant: "ghost" }, "Ver o dia")))).toBe(
    '<a class="button button--ghost" href="/hoje" data-discover="true">Ver o dia</a>',
  );
});

test("PageHeader envolve o único h1 com rótulo e números rotulados", () => {
  const html = renderToStaticMarkup(h(PageHeader, { kicker: "Mês", title: "Outubro", sub: "Saídas R$ 1,00" }));
  expect(html).toBe(
    '<header class="headline" data-enter="1"><p class="headline__kicker">Mês</p><h1 class="headline__title">Outubro</h1>' +
      '<p class="headline__sub tabular-nums">Saídas R$ 1,00</p></header>',
  );
});

test("EmptyState tem ilustração decorativa, título, texto e ação primária", () => {
  const html = renderToStaticMarkup(
    h(MemoryRouter, null, h(EmptyState, {
      art: "02-dinheiro-sem-importacao", title: "Nenhum lançamento em outubro",
      action: { label: "Importar extrato ou fatura", to: "/dinheiro/importar" },
      children: "Importe o extrato ou a fatura do mês.",
    })),
  );
  expect(html).toContain('<img class="empty-state__art" src="/ilustracoes/02-dinheiro-sem-importacao.png" width="200" height="200" alt=""/>');
  expect(html).toContain("<h2>Nenhum lançamento em outubro</h2>");
  expect(html).toContain('<p class="muted">Importe o extrato ou a fatura do mês.</p>');
  expect(html).toContain('<a class="button button--primary" href="/dinheiro/importar"');
});

test("ErrorState anuncia o erro com ícone e texto e oferece repetir", () => {
  const html = renderToStaticMarkup(h(ErrorState, { title: "Não deu para ler esta fatura", onRetry: () => {}, children: "Nada foi gravado." }));
  expect(html).toMatch(/^<div class="error-state" role="alert"><h2 class="error-state__title"><svg class="icon"[^>]*aria-hidden="true"/);
  expect(html).toContain("Não deu para ler esta fatura</h2><p>Nada foi gravado.</p>");
  expect(html).toContain('<button type="button" class="button button--secondary">Tentar de novo</button>');
});


test("lista pertence a Salas na navegação", async () => {
  const html = await render("/listas/1");
  expect(html).toMatch(/aria-current="page"[^>]*href="\/salas"/);
  expect(html).not.toMatch(/aria-current="page"[^>]*href="\/metas"/);
});

const src = path.resolve(import.meta.dirname, "../src");
const fontes = () => readdirSync(src, { recursive: true, encoding: "utf8" })
  .filter(file => /\.tsx?$/.test(file))
  .map(file => ({ file, text: readFileSync(path.join(src, file), "utf8") }));

test("os links das telas apontam para a subpágina de Ajustes, não para a âncora antiga", () => {
  // O redirecionamento de /ajustes#... continua para links salvos; o código não depende mais dele.
  const antigos = fontes().flatMap(({ file, text }) => [...text.matchAll(/["'`]\/ajustes#[\w-]+/g)].map(match => `${file}: ${match[0]}`));
  expect(antigos).toEqual([]);
  expect(sectionForHash("#horarios")).toBe("horarios");
});

test("as rotas do MVP não incluem estados vazios provisórios", () => {
  const routes = readFileSync(path.join(src, "app/routes.tsx"), "utf8");
  expect(routes).not.toContain("OFX, CSV ou PDF do banco");
  expect(routes).not.toContain("quando forem ligados em Ajustes");
  expect(routes).not.toContain("PlaceholderView");
});

// Hoje, Encerramento, Semana, Mês e Investimentos têm testes próprios acima e no e2e.
for (const pattern of mvpPaths.slice(mvpPaths.indexOf("/dinheiro/contas"))) {
  test(`${pattern} abre a tela com um título`, async () => {
    const html = await render(pattern.replace(":month", "2026-10").replace(":id", "7"));
    expect(html, pattern).not.toContain("Página não encontrada");
    expect(html.match(/<h1[\s>]/g), pattern).toHaveLength(1);
  });
}
