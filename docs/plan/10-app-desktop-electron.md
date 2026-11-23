# 10 — App desktop com Electron

As fases 0 a 5, implementadas em 30/10/2026, descrevem a primeira versão do hub para Windows. O usuário abre o programa pelo atalho e pode mantê-lo na bandeja.

A versão 0.2.0 acrescenta atalhos para Reading Room e Gaming Room e permite escolher os produtos instalados. As instruções atuais de instalação, atualização e build estão no [guia do desktop](../../desktop/README.md).

## Decisões já tomadas

| # | Decisão | Motivo |
|---|---|---|
| D1 | Electron como casca | Escolha do dono. Bandeja, notificações e atalho global são maduros nele. |
| D2 | Backend FastAPI continua igual, em processo filho | O app já serve o frontend e fala HTTP em `127.0.0.1`. Nada de reescrever. |
| D3 | Python portátil embutido, sem compilar (caminho 2) | Evita o PyInstaller, a parte mais frágil. Se o tamanho incomodar, migra depois. |
| D4 | Dados em `%LOCALAPPDATA%\TomorrowPath` | Já é assim (`app_db_path`). Falta só logs e o cofre. |
| D5 | Duas portas continuam: 8792 (PC) e 8794 (celular/Tailscale) | A segurança da 1.11 depende da porta. O Electron não mexe nisso. |
| D6 | Instalador `.exe` como principal; a pasta portátil sai do mesmo build, se for útil | Uso só no PC do dono; o instalador dá atalho e atualiza por cima. |
| D7 | Fechar a janela esconde o app na bandeja; Sair só pelo menu | Escolha do dono (30/10/2026). |
| D8 | Não inicia com o Windows; o dono abre quando quiser | Escolha do dono (30/10/2026). |
| D9 | O Electron fica em `desktop/` neste repositório | Escolha do dono (30/10/2026). |

## Decisões abertas (do dono)

Nenhuma por enquanto.

## O que já ajuda

- `app_db_path` já aponta para `%LOCALAPPDATA%`.
- `frontend_dist_path` é configurável por variável de ambiente.
- O `run.py` já sobe as duas portas e tem desligamento com prazo (3 s).
- O frontend compilado é servido pelo próprio backend.

## O que precisa mudar no backend

- `ROOT` (`app/settings.py`) assume o checkout. No pacote, o código fica em `resources/app`; é só
  apontar o `frontend_dist_path` e conferir os caminhos relativos (`migrations/pending`).
- Cofre de tokens (`keyring`): conferir se grava no Credential Manager do Windows e continua
  funcionando com outro executável Python.
- Logs: hoje saem no terminal. Passam a ir para `%LOCALAPPDATA%\TomorrowPath\logs`.
- `--reload` não é usado no pacote.

## Fases

Cada fase termina commitada, com o gate verde (`scripts/check.ps1`) e um teste de fumaça.

### Fase 0 — Casca mínima (1 dia)
- Pasta `desktop/` com `package.json`, `main.js` e Electron fixo em uma versão.
- Abre uma janela em `http://127.0.0.1:8792`, com o backend subido à mão.
- **Pronto quando:** a janela mostra o app, sem barra de endereço, tema claro/escuro correto.

### Fase 1 — Electron sobe e derruba o backend (1 dia)
- `main.js` inicia `python run.py` como processo filho, espera `/api/health` e só então abre a janela.
- Ao sair, encerra o filho e confere que a 8792 e a 8794 ficaram livres.
- Se a porta já estiver ocupada, usa o backend existente em vez de falhar.
- Instância única (`requestSingleInstanceLock`).
- **Pronto quando:** abrir duas vezes mostra uma só janela; matar o Electron não deixa Python órfão.

### Fase 2 — Bandeja e janela (1 dia)
- Ícone na bandeja com menu: Abrir, Abrir pasta de dados, Ver logs, Sair.
- Fechar a janela esconde o app (D7). Sair só pelo menu.
- Sem início automático com o Windows (D8).
- Lembra tamanho e posição da janela.
- **Pronto quando:** fechar a janela deixa o servidor no ar; reabrir pelo ícone mostra a mesma janela; Sair libera as duas portas.

### Fase 3 — Python embutido e dados (1 a 2 dias)
- Python 3.12 portátil + dependências do `uv.lock` dentro de `resources/`.
- Script de build reproduzível (`desktop/build.ps1`) que gera o `frontend/dist`, copia o código e
  monta o ambiente.
- Logs em `%LOCALAPPDATA%\TomorrowPath\logs` com rotação.
- Variáveis de ambiente do filho montadas pelo Electron (sem listar nem imprimir o ambiente).
- **Pronto quando:** o app roda numa máquina sem Python nem Node instalados.

### Fase 4 — Instalador (1 dia)
- `electron-builder` com NSIS, ícone próprio, pasta de instalação por usuário (sem administrador).
- Sem assinatura de código: o SmartScreen avisa na primeira vez. Fica registrado.
- **Pronto quando:** instalar, abrir, atualizar por cima e desinstalar sem apagar os dados.

### Fase 5 — Notificações e atalho global (opcional, 1 dia)
- Notificações do Windows para lembretes e vencimentos, vindas de um endpoint já existente.
- Atalho global para captura rápida de tarefa.
- **Pronto quando:** o aviso aparece com a janela escondida.

## Testes

- Teste de fumaça do pacote: sobe, `/api/health` responde, a 8794 recusa `Host` fora do Tailscale,
  encerra sem deixar processo.
- O e2e atual continua rodando contra o servidor Python, como hoje.
- Conferir que nenhum dado financeiro real entra no pacote ou nos logs (varredura de segredos do gate).

## Riscos

| Risco | Plano |
|---|---|
| Processo Python órfão segura a porta | Fase 1 mata a árvore de processos e confere as portas. |
| Instalador grande (150 a 250 MB) | Aceito. Migrar para PyInstaller só se incomodar. |
| `keyring` não achar o cofre fora do ambiente de dev | Testar na Fase 3 antes de montar o instalador. |
| `claude -p`, Tailscale e `ollama` são programas externos | Continuam instalados na máquina; o app só os chama. |
| Atualizar exige novo instalador | Dia a dia segue pelo repositório; o pacote é para o uso diário. |

## Fora do escopo

Distribuir para outras pessoas, auto-atualização, assinatura de código, macOS e Linux.

## Esforço total

De 5 a 7 dias para as fases 0 a 4, mais 1 dia para a fase 5.

## Estado (30/10/2026)

Fases 0 a 5 feitas. Verificado: teste de fumaça em desenvolvimento, no pacote desempacotado e no
app instalado (sobe o backend, esconde ao fechar, a 8794 recusa `Host` estranho, sai sem deixar
porta ocupada); instalar e desinstalar em silêncio (atalho criado e removido, dados mantidos); a
captura rápida grava a tarefa (201) e o backend recusa a mesma chamada sem os cabeçalhos (403).
Instalador de 163 MB, pasta instalada de 511 MB.

Atualização de 08/11/2026: o Electron do checkout atual passou no smoke com banco/cofre sintéticos e rede
externa bloqueada. Ctrl+Alt+T com a Calculadora em primeiro plano abriu a captura e gravou uma única tarefa;
as portas ficaram livres ao sair. O aviso foi disparado com a janela escondida, mas o banner e seu clique
continuam sem comprovação visual. Evidência e limites em `docs/reviews/2026-11-08-desktop-smoke.md`.

Atualização de 20/11/2026: a versão 0.2.0 empacota o hub e as duas salas num instalador só, com escolha dos
produtos e um atalho para cada um. O pacote portátil e a extração do instalador foram verificados; a atualização
por cima e a desinstalação registradas no Windows ainda pedem uma conta descartável para fechar o aceite. Registro
em `docs/reviews/2026-11-20-instalador-familia.md`.
