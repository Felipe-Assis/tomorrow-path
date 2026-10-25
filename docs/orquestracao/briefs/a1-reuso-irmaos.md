# Brief A1 — Auditoria de reuso: Reading Room e Gaming Room

Leia antes: `docs/orquestracao/contexto-comum.md`.

## Saída (único arquivo que você escreve)

`docs/research/04-reuso-dos-apps-irmaos.md`

## Pergunta que o documento responde

O que dos dois apps existentes pode ser aproveitado pelo Tomorrow Path (componentes, tokens,
padrões de backend, dados), e qual é a melhor forma de integrar os três daqui para frente:
juntar num monorepo, usar submódulos git, extrair um pacote compartilhado, copiar e adaptar, ou
manter apps separados conversando por API local? A integração é mesmo necessária?

## Fontes que você deve ler (somente leitura)

- `C:/Users/Felipe/Documents/GitHub/stacks/librarian/webapp` (Reading Room): `README.md`,
  `design-system/stacks-library/MASTER.md`, `frontend/src/styles/*`, `frontend/src/components/*`,
  `frontend/src/api/client.ts`, `app/main.py`, `app/db.py`, `app/routers/*`, `app/services/stats.py`.
- `C:/Users/Felipe/Documents/GitHub/gaming-room` (Gaming Room): `CLAUDE.md`, `README.md`,
  `design-system/gaming-room/MASTER.md`, `frontend/src/styles/*`, `frontend/src/components/*`,
  `frontend/src/api/client.ts`, `app/main.py`, `app/db.py`, `app/routers/*`, `docs/adr/*`,
  `docs/research/04-librarian-reuse-report.md` (relatório de reuso anterior, use como ponto de
  partida e não repita o que já está lá sem necessidade).
- Use `git log --oneline | wc -l` e leitura de arquivos. Não rode build, testes, servidores nem
  `npm install` nesses repositórios.

## Conteúdo obrigatório

1. **Resumo** (até 10 linhas) com a recomendação de integração.
2. **Inventário de frontend**: tabela com os componentes de cada app (nome, propósito, linhas de
   código aproximadas, dependências externas). Marque os pares equivalentes entre os dois apps
   (ex.: `EmptyState`, `ErrorState`, `PageHeader`, `FilterBar`, `SearchBox`, `CoverCard`,
   gráficos) e o grau de divergência (idêntico, mesmo contrato com visual diferente, diferente).
3. **Tokens**: compare os nomes de tokens de `tokens.css`/`theme.css`/`modes.css` dos dois apps.
   Liste o subconjunto semântico comum (ex.: `--bg`, `--surface`, `--fg`, `--accent`) e as
   divergências. Proponha um "contrato de tokens" mínimo que os três apps poderiam compartilhar
   sem que os dois existentes precisem mudar de aparência.
4. **Padrões de backend reaproveitáveis**: migrações SQLite por `user_version`, settings,
   jobs retomáveis e SSE, cofre de segredos (keyring), proteção de loopback/Host/origem,
   contrato de erro `{code, message}`, geração de OpenAPI e tipos, harness de testes, scripts
   `check.ps1`/`run_dev.ps1`. Para cada um: onde está (arquivo), qual app tem a versão mais
   madura, e se vale copiar.
5. **Dados que cada app poderia expor a um hub**: o que o Tomorrow Path gostaria de mostrar
   (lendo agora, progresso, metas de leitura, jogando agora, backlog, sessões, horas, "ano em
   revisão", gastos com livros e jogos). Para cada dado: existe endpoint hoje? Cite
   `arquivo:linha`. O que faltaria criar.
6. **Opções de integração** avaliadas numa tabela com os critérios: esforço, risco para os apps
   que já estão prontos, acoplamento, experiência de desenvolvimento no Windows, privacidade (o
   Reading Room é privado e mora dentro de um fork público), execução local (portas 8788/8790).
   Opções mínimas:
   a. monorepo único com os três apps;
   b. submódulos git num repositório "workspace";
   c. pacote compartilhado de UI/tokens (npm workspace, dependência git ou `file:`);
   d. copiar e adaptar (copy-and-own), com ou sem script de sincronização;
   e. apps separados com um "contrato de sala": cada app expõe um endpoint de resumo e o hub lê
      pela rede local;
   f. hub que embute as outras UIs (iframe ou micro-frontend);
   g. hub que lê o SQLite dos outros apps diretamente.
7. **Recomendação** com o que fazer agora, o que adiar e o que não fazer, incluindo uma resposta
   direta sobre submódulos. Indique a ordem dos próximos passos.
8. **Riscos e perguntas abertas**.

## Aceite observável

- O arquivo existe, começa pelo resumo e cobre as 8 seções.
- Toda afirmação sobre o código cita `arquivo` (e linha quando fizer sentido).
- A tabela da seção 6 avalia as 7 opções com os 6 critérios.
- Nenhum arquivo dos dois repositórios irmãos foi alterado (`git status` limpo neles no fim).
