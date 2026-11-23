# ADR-07 — Resumo versionado das salas pelo loopback

Livros e jogos continuam nas salas; o TomorrowPath recebe apenas as medidas necessárias.
Sala fechada preserva o último resumo com sua data, sem transformar dado desconhecido em zero.

**Registro:** 24/10/2026. **Status:** confirmada pela implementação (WPs 3.4, 3.5, S-1, S-2 e 3.6, 26/10/2026), com os ajustes abaixo. **Requisitos:** F-34, F-35.

## Contexto

Hoje e metas de leitura/jogo precisam de resumo, não de catálogo, credencial ou banco completo. As salas podem ser atualizadas ou fechadas independentemente.

## Decisão

Links desde a primeira fase. Na fase 3, consultar somente `GET /api/hub/summary`, pelo backend, com ano e leitor explícito no Reading Room. Versão 1 inclui sala, ano, fuso, `generated_at`, itens atuais e medidas anuais; cada medida informa unidade e qualidade measured/estimated/unknown. O TomorrowPath acrescenta `fetched_at` e mantém cache por sala/leitor/ano.

Validar identidade e versão antes de trocar cache. Usar destinos fixos `127.0.0.1:8788/8790`, caminho permitido, sem redirect e sem encaminhar cookies/cabeçalhos. Não abrir processos de sala. Versão incompatível, sala indisponível e dado desconhecido têm mensagens distintas. Endosso previsto: “Conectado ao TomorrowPath”.

## Consequências

Falha de sala não impede dinheiro, tarefas ou revisão. Metas usam observações absolutas e nunca somam snapshots. Item ausente de `now` não prova conclusão. Horas estimadas de leitura não se misturam a horas medidas de jogos sem rótulo. Preço pago registrado em jogo não vira lançamento financeiro.

## Ajustes da implementação (WPs 3.4 a 3.6, S-1 e S-2)

As duas salas publicam `GET /api/hub/summary` na v1 e o hub lê só essa rota. Além do que está acima:

1. **Limites do cliente.** No máximo 64 KiB de bytes UTF-8 (o download é interrompido acima), sem redirect,
   sem proxy do ambiente, com timeouts de 0,5 s, 1,5 s e 2 s. A validação segue a ordem UTF-8, JSON, versão e
   estrutura, e a identidade (sala, ano, leitor) é conferida antes de gravar.
2. **Cache.** Por (sala, leitor, ano). O último resumo válido fica separado da última tentativa e do último
   erro. A leitura pela API não consulta a sala; só o refresh consulta (válido por 5 minutos, 60 s entre
   tentativas por sala).
3. **Leitor do Reading Room.** `reader_id` explícito, com padrão no leitor 1. O hub guarda a seleção no próprio
   banco e não troca o leitor ativo da sala.
4. **Horas de leitura** vão como `unknown` com valor `null` (decisão 43 em `06`); páginas vão como `estimated`.
5. **Metas.** Cada resumo válido vira uma observação absoluta das metas ligadas à medida (`resumo_sala`), na
   mesma transação do refresh, e o progresso é a última observação. Desligar a sala copia a última medida
   como manual.
6. **Links para as salas.** Na tela Salas, os links aparecem quando o endereço do hub é `localhost` ou
   `127.0.0.1`. Nos demais hosts, a tela indica que a sala abre no PC.

Em 19/11/2026, os três servidores rodaram juntos no loopback com bancos sintéticos. O hub atualizou
os dois resumos e conservou os dados e a data do Gaming Room quando essa sala foi encerrada.

**Estado em 23/11/2026.** O contrato e o cliente seguem como descritos. Mudou a frase "não abrir processos de
sala": o servidor do hub continua sem abrir sala nenhuma, mas o app desktop 0.2.0 instala as três e a casca
Electron inicia o servidor de cada sala sob demanda, quando a pessoa abre a sala (`desktop/README.md`). O push
do `GET /api/hub/summary` nos repositórios das salas continua na lista de pendências do dono.

## Alternativas descartadas

Leitura direta de SQLite acopla o hub ao schema e amplia acesso a dados privados. Iframe mistura navegação e segurança. Buscar múltiplos endpoints para preencher um campo ausente viola o contrato mínimo. CORS amplo não é necessário para o backend consultar o loopback.

## Referências

- [Decisão de integração e contrato v1](../plan/02-integracao-com-as-salas.md).
- [Auditoria A1 §5–7](../research/04-reuso-dos-apps-irmaos.md), evidência local lida em 24/10/2026.
- [Arquitetura §4.3](../plan/03-arquitetura.md).

[Índice](README.md)
