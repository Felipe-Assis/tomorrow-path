# ADR-07 — Resumo versionado das salas pelo loopback

Livros e jogos continuam nas salas; o TomorrowPath recebe apenas as medidas necessárias.
Sala fechada preserva o último resumo com sua data, sem transformar dado desconhecido em zero.

**Registro:** 24/10/2026. **Status:** diretriz da integração; endpoints dos irmãos ainda por implementar. **Requisitos:** F-34, F-35.

## Contexto

Hoje e metas de leitura/jogo precisam de resumo, não de catálogo, credencial ou banco completo. As salas podem ser atualizadas ou fechadas independentemente.

## Decisão

Links desde a primeira fase. Na fase 3, consultar somente `GET /api/hub/summary`, pelo backend, com ano e leitor explícito no Reading Room. Versão 1 inclui sala, ano, fuso, `generated_at`, itens atuais e medidas anuais; cada medida informa unidade e qualidade measured/estimated/unknown. O TomorrowPath acrescenta `fetched_at` e mantém cache por sala/leitor/ano.

Validar identidade e versão antes de trocar cache. Usar destinos fixos `127.0.0.1:8788/8790`, caminho permitido, sem redirect e sem encaminhar cookies/cabeçalhos. Não abrir processos de sala. Versão incompatível, sala indisponível e dado desconhecido têm mensagens distintas. Endosso previsto: “Conectado ao TomorrowPath”.

## Consequências

Falha de sala não impede dinheiro, tarefas ou revisão. Metas usam observações absolutas e nunca somam snapshots. Item ausente de `now` não prova conclusão. Horas estimadas de leitura não se misturam a horas medidas de jogos sem rótulo. Preço pago registrado em jogo não vira lançamento financeiro.

## Alternativas descartadas

Leitura direta de SQLite acopla o hub ao schema e amplia acesso a dados privados. Iframe mistura navegação e segurança. Buscar múltiplos endpoints para preencher um campo ausente viola o contrato mínimo. CORS amplo não é necessário para o backend consultar o loopback.

## Referências

- [Decisão de integração e contrato v1](../plan/02-integracao-com-as-salas.md).
- [Auditoria A1 §5–7](../research/04-reuso-dos-apps-irmaos.md), evidência local lida em 24/10/2026.
- [Arquitetura §4.3](../plan/03-arquitetura.md).

[Índice](README.md)
