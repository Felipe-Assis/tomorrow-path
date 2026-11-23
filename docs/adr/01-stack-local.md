# ADR-01 — Stack local e uma origem

O TomorrowPath terá um processo FastAPI servindo API e frontend, com SQLite local.
O padrão das salas reduz trabalho de fundação; nenhuma delas precisa estar aberta para usar dinheiro e tarefas.

**Registro:** 24/10/2026. **Status:** diretriz do brief; detalhes de execução propostos. **Requisito:** F-00.

## Contexto

O usuário trabalha no Windows 11 e precisa consultar dados já importados sem rede. O brief fixa Python 3.12/uv, FastAPI, Pydantic v2, SQLite WAL, React 19, Vite, TypeScript estrito e TanStack Query.

## Decisão

Manter essa stack, com bind `127.0.0.1:8792` e frontend compilado servido pelo FastAPI. Propor Vite em 5175 durante desenvolvimento, com proxy e portas estritas. Jobs de importação/sync usam uma fila no processo, um worker e status persistido; polling basta no MVP. Não executar jobs quando o app estiver fechado.

Usar Host/origem permitidos, `X-TomorrowPath: 1` nas mutações, sem CORS e sem login no MVP pessoal. Segredos ficam no keyring do Windows. Migrações usam `user_version`, backup antes de reconstruir tabela e verificação de FKs. SQLite documenta WAL e backup por API; são fatos **verificados** nas fontes abaixo, acesso em 24/10/2026.

## Consequências

O servidor precisa estar aberto para sincronizar. Reinício interrompe jobs; nova tentativa deve ser idempotente. Há um banco próprio e nenhuma instalação obrigatória de Docker, broker ou serviço Windows. Acesso de celular exige revisão de segurança na V1.

## Estado em 23/11/2026

A decisão vale como está. A implementação foi além dela em três pontos:

- **Duas entradas, ambas em `127.0.0.1`.** Além da 8792, o mesmo processo escuta na 8794, que recebe só o
  Tailscale Serve e tem política própria. O celular entrou no MVP, com revisão de segurança na 1.11 e na 2.6
  (o ADR-10 foi substituído).
- **App desktop com Electron.** Por escolha do dono (30/10/2026), existe uma casca Electron em `desktop/` que
  sobe este mesmo servidor como processo filho (`docs/plan/10-app-desktop-electron.md`). O Electron tinha sido
  descartado abaixo por falta de requisito; o servidor e o banco não mudaram.
- **Revisão agendada fora do app.** O app continua sem rodar jobs quando está fechado, mas o Agendador do
  Windows pode chamar o script da revisão agendada (ADR-12).

## Alternativas descartadas

Node-only perderia a base de reuso já escolhida. Electron/Tauri acrescentariam empacotamento sem requisito. Celery/Redis e processos de worker separados aumentariam operação sem demanda concreta.

## Referências

- [Arquitetura §2, §8 e §9](../plan/03-arquitetura.md).
- [SQLite WAL](https://www.sqlite.org/wal.html), acesso 24/10/2026.
- [SQLite Backup API](https://www.sqlite.org/backup.html), acesso 24/10/2026.
- [keyring](https://keyring.readthedocs.io/en/latest/), backend Windows verificado em 24/10/2026.

[Índice](README.md)
