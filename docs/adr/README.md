# Decisões de arquitetura do TomorrowPath

Este índice reúne treze decisões para orientar a implementação do MVP e da V1.
O nome do produto é TomorrowPath; diretórios e identificadores técnicos permanecem `tomorrow-path`.
O [brief de produto](../plan/01-product-brief.md) define escopo e fases; a [arquitetura](../plan/03-arquitetura.md) detalha entidades, cálculos, API e testes.
Os ADRs são registros de ideação, não evidência de código implementado. A coluna "Situação" diz o que já está no código; foi conferida em 23/11/2026.
As diretrizes já fixadas pelo brief são mantidas; detalhes novos são propostas a validar na implementação.

Registro: **24/10/2026**. O nome TomorrowPath e o cabeçalho `X-TomorrowPath: 1` incorporam a decisão vinculante do dono transmitida pelo coordenador nesta data. Fontes locais foram lidas em 24/10/2026; fatos externos citam URL e acesso no ADR correspondente ou na seção 10 da arquitetura.

| ADR | Decisão | Requisitos | Situação |
|---|---|---|---|
| [01 — Stack local](01-stack-local.md) | Um processo, SQLite e frontend na mesma origem | F-00 | Em uso desde a 0.1; nota de 23/11/2026 no ADR (segunda porta e app desktop) |
| [02 — Repositório e cópia](02-repositorio-e-origem.md) | Repositório independente; cópia seletiva com origem | F-00, F-01 | Em uso desde a 0.1 |
| [03 — Valores monetários](03-dinheiro-e-moeda.md) | Centavos inteiros; origem cambial e IOF explícitos | F-10, F-14, F-18 | Em uso (WP 1.1) |
| [04 — Faturas e parcelas](04-faturas-parcelas-transferencias.md) | Compra gera gasto; pagamento é transferência | F-14, F-15, F-18 | Em uso (WP 1.6) |
| [05 — Importação reversível](05-deduplicacao-e-importacao.md) | FITID e conteúdo com revisão de ambiguidades | F-11–13, F-19 | Em uso (WP 1.2) |
| [06 — Google só leitura](06-google-calendar.md) | OAuth desktop, cursor por agenda e cache local | F-20 | Implementada com API simulada (2.1), com escopos ampliados (notas no ADR); falta a conta real |
| [07 — Resumo das salas](07-resumo-das-salas.md) | HTTP local versionado, sem acesso aos bancos | F-34, F-35 | Confirmado (WPs 3.4, 3.5, S-1, S-2); em 19/11 as três rodaram juntas com bancos sintéticos; falta o uso com os bancos reais |
| [08 — Tokens room-ui v1](08-tokens-room-ui.md) | Nomes semânticos comuns, aparência própria | F-01 | Em uso (WP 0.3) |
| [09 — Força dos hábitos](09-habitos-sem-streak.md) | Recorrência do Loop com pausa e sem streak | F-23 | Confirmado (WPs 2.4 e 2.11), com ajustes |
| [10 — PWA adiada](10-pwa-tailscale-v1.md) | **Substituída:** celular no MVP por decisão do dono (F-02 a F-05) | F-41 → F-02..F-05 | Substituída em 2026-10-24 |
| [11 — Investimentos e moeda do ativo](11-investimentos-e-moeda-do-ativo.md) | Conta por custodiante; ativo com moeda e mercado; posição datada e append-only; guardado é o real que saiu | F-50–F-52, F-60–F-62 | Validada pela implementação (28/10/2026), com ajustes; falta conferir com arquivos e chaves reais |
| [12 — O Claude lê, o app confere](12-claude-le-o-app-confere.md) | MCP só de leitura e desligado; revisão agendada devolve rascunho conferido; sem chave de API nem escrita | F-44, F-46 | Implementada (V-4, V-6) e ampliada com propostas (X-4; nota de 23/11/2026 no ADR); falta a primeira execução real |
| [13 — IA remota para formato de arquivo](13-ia-remota-openai-para-formato-de-arquivo.md) | OpenAI recebe linhas mascaradas de arquivo sem leitor, por pedido e com prévia; propõe como ler, o leitor local confere | F-12, F-13 | A-1 e I-2b integradas em 08/11/2026 (planilhas); I-3 (PDF) adiada |

Ao substituir uma decisão, acrescentar outro ADR com ligação ao anterior. Não apagar o motivo nem transformar proposta não validada em comportamento existente.
