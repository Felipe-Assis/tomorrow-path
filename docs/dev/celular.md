# Celular: PWA pelo Tailscale

**Estado em 02/11/2026: telas e fila prontas e testadas no PC; falta o Tailscale real.** O WP 1.11 trouxe
o manifesto, os ícones, o service worker e a conferência de identidade e de rotas do Tailscale Serve. O WP 2.6 trouxe as telas `/m`, a
captura, a marcação de hábito, o envio de arquivo para a prévia e a fila offline. Nada disso foi conferido com o
Tailscale de verdade: o Host real e o seu celular ainda precisam do passo P-T.
O PC continua em `http://127.0.0.1:8792`; o Serve usa a entrada própria `http://127.0.0.1:8794`.
O PDF sintético da DriveWealth chega à prévia em 390 px pelo endereço local do PC.

## Passo P-T: o que você faz

Em [04 §4.2](../plan/04-integracoes.md), uma vez só:

1. Instale o Tailscale no PC e no celular e entre com a mesma conta.
2. **Antes de ligar o HTTPS**, dê um nome neutro à máquina (por exemplo `casa-01`), no console › Machines ›
   Edit machine name, ou com `tailscale set --hostname=casa-01`. Todo certificado vai para um registro
   público; não use `felipe-pc`, `tomorrowpath` nem nome de empresa.
3. No console › DNS, ligue o MagicDNS e depois o HTTPS Certificates.
4. No PowerShell: `tailscale serve --bg 8794`. O comando `tailscale serve status` mostra
   `https://casa-01.<tailnet>.ts.net` apontando para `http://127.0.0.1:8794`.
5. Nunca use o Funnel. Ele abre o app para a internet.

Para desligar: `tailscale serve reset`.

## Configuração do Serve (WP 1.11)

Sem configuração, o acesso remoto fica desligado. No PowerShell que inicia o app, preencha os
valores abaixo com o nome exato mostrado pelo Serve e o login do dono (os exemplos são fictícios):

```powershell
$env:TOMORROW_PATH_ALLOWED_HOSTS='["casa-01.exemplo.ts.net"]'
$env:TOMORROW_PATH_TAILSCALE_OWNER='dono@example.test'
uv run python run.py
```

A lista é JSON, sem `https://`, caminho ou curinga. Só nomes `.ts.net` são aceitos; a única porta
explícita permitida é `:443`, e só deve entrar se o Host recebido a incluir. O bind permanece
`127.0.0.1`; não abra uma porta na LAN. O login é comparado exatamente, incluindo maiúsculas.
Essas opções são configurações de processo, ainda sem campo em Ajustes.

O `run.py` abre as duas portas no mesmo processo, sempre em `127.0.0.1`, inclusive com
`--reload` pelo `run_dev.ps1`. `TOMORROW_PATH_MOBILE_PORT` muda a porta do Serve (padrão 8794);
se mudar, ajuste também o destino do `tailscale serve`. Ela deve ser diferente da porta do PC.
O Content Room usa 8793. Os testes e2e do TomorrowPath usam 18793 por padrão.

A política é escolhida pela porta do socket do servidor, nunca por um cabeçalho. Todo pedido
na 8794 exige Host `.ts.net` autorizado e identidade do dono, mesmo que o cliente envie Host
local ou cabeçalhos `X-Forwarded-*`. Host local nessa entrada recebe 403. A 8792 só aceita o
acesso local e recusa Host `.ts.net` com 403; apontar o Serve para ela é configuração incorreta.

A borda já permite ler o Hoje, criar tarefa, marcar um hábito existente e enviar arquivos para
prévia. Os caminhos exatos estão em [04 §4.4](../plan/04-integracoes.md#44-identidade-injetada-pelo-serve).
Criar conta, confirmar importação, consultar lançamentos e alterar configurações ficam no PC.
Toda mutação remota exige `X-TomorrowPath: 1` e `Origin` HTTPS do mesmo Host, ou `Referer` da
mesma origem quando não houver `Origin`. Cabeçalhos duplicados são recusados.
Toda resposta da entrada do Serve usa `Cache-Control: no-store`, inclusive recusas.

O manifesto aponta para `/m/hoje`, e a raiz do endereço Tailscale redireciona para lá. O service worker guarda
o shell do app, os arquivos estáticos permitidos e uma projeção do último Hoje (data, hora da leitura, agenda,
tarefas e hábitos). Não guarda resposta de dinheiro, importação, arquivo enviado nem senha de PDF. Resposta 401 ou
403 apaga o Hoje guardado. É registrado no build de produção; `npm run dev` não o registra.
No PC, o loopback é contexto seguro para testar; no celular é necessário o HTTPS do Serve.

## Conferência no primeiro dia com Tailscale

- Registre o Host recebido pelo app, somente esse cabeçalho, sem login, cookies ou payload.
  A checagem automatizada usa um Host sintético; ela não prova o comportamento do proxy real.
- Confira `tailscale serve status`: destino `http://127.0.0.1:8794`, sem Funnel.
- Preencha o Host e o login; reinicie o app e confirme que outra identidade ou identidade ausente
  recebe `403 not_owner`, e uma rota fora da lista recebe `403 not_on_mobile`.
- Com o SNI do serviço HTTPS e `Host: 127.0.0.1:8792`, confirme 403 tanto com outra identidade
  quanto sem login, em leitura e POST. Repita com Host normal `.ts.net` na porta local 8792:
  também deve retornar 403. Essa conferência cobre o Host preservado pelo proxy.
- Abra `/m/hoje` no Chrome do Android e use "Adicionar à tela inicial". Confira a captura, a marca de hábito e o
  envio de OFX ou PDF; a confirmação da importação continua no PC.
- Desligue o PC (ou o Tailscale) e confira que o celular mostra o último Hoje com a hora da leitura e guarda a
  tarefa e a marca na fila. Ligue de novo e confira que cada item chega uma vez só.
- Registre a data da conferência e a renovação do certificado. O item 3 das
  [pendências do dono](../orquestracao/pendencias-do-dono.md) continua aberto até essa conferência.

## O que o app faz no celular (WP 2.6)

- **Hoje** (`/m/hoje`): próxima ação, agenda, tarefas e hábitos do dia, com o céu.
- **Anotar tarefa:** só o título é obrigatório; dia, prazo e estimativa são opcionais. Dá para colar uma lista, e cada
  linha vira um item da fila.
- **Marcar hábito:** escolha feito ou mínimo. No mesmo navegador, a outra opção corrige a marca de hoje
  e **Desfazer marcação** a remove. Antes do primeiro envio, desfazer cancela a marca na fila.
  Se o envio já começou, o celular espera a confirmação e envia a correção. Pode fechar e reabrir a página.
  Marcas sincronizadas antes desta versão continuam editáveis no PC.
- **Enviar arquivo:** OFX, fatura Inter em PDF, PDF da DriveWealth, planilha da B3 e CSV da OKX vão
  para a prévia. Confirme no PC. Extratos bancários em CSV e XLSX precisam de mapeamento no PC.
- **Sem o PC:** o celular mostra o último Hoje guardado, com a hora da leitura, e avisa "Sem conexão com o PC.".
  Marcar hábito e anotar tarefa ficam numa fila no celular (IndexedDB) e vão quando o PC volta, sozinhos ou por
  "Atualizar e enviar pendentes". Cada item tem um identificador, então repetir o envio não duplica nada
  (`POST /api/mobile/sync`, até 100 itens por lote).
- **Conflitos:** o PC vence. Tarefa do celular só entra como nova. A primeira marca preenche um dia vazio.
  Para corrigir ou desfazer, o aparelho precisa do recibo da última marca daquele hábito e dia. Correção ou
  exclusão feita no PC fica, e um registro de exclusão impede que um envio atrasado desfaça a exclusão. O relógio
  do celular não decide nada. O que o PC recusa aparece em "Não foi enviado", com o motivo.
- O navegador guarda a fila, o último Hoje e o recibo das suas marcas. Os recibos locais de dias anteriores
  saem na próxima atualização com o PC conectado. Dinheiro não fica no celular.
- **Escrever nas salas** abre uma pauta para o Content Room ou um retorno para o Social Room, com o contrato de
  [room-capture-v1](../contracts/room-capture-v1.md). Os textos ficam em um banco separado no navegador
  (`tomorrowpath-room-capture`). A tela só grava depois do aceite e só envia quando a pessoa escolhe **Enviar**.
  O service worker guarda o código da tela na instalação para que ela abra sem conexão.
  A chave `tp.mobile.room-writing-owner` do `localStorage` identifica a conta por um pseudônimo e a sessão por
  uma versão. Quando o PC recusa a conta, as abas fecham o editor. Mesmo antes do primeiro aceite, a chave pode
  guardar o aviso `closed`, sem conta nem texto. Os rascunhos de uma conta fechada permanecem no IndexedDB e
  só voltam a aparecer quando o PC confirma essa conta. O prefixo `empty` indica o descarte local do último texto.

### Atualização com uma aba aberta

Na passagem de v3 para v4, o navegador conserva os arquivos JavaScript e CSS identificados pela versão anterior
para que **Escrever nas salas** abra mesmo na aba antiga, sem uma visita prévia ao editor. Ao recarregar, entra
a versão nova. A fila e os rascunhos continuam no IndexedDB. Para voltar a ter um **Hoje** guardado, conecte-se
ao PC e faça a primeira leitura autorizada. Uma recusa do PC invalida também respostas que ainda estavam a caminho.

Uma aba aberta antes desta versão não lê uma fila que já tenha uma tarefa com prazo. Ela pode mostrar "Não foi
possível guardar neste celular" depois de guardar a tarefa, e tentar de novo cria uma tarefa repetida. Recarregar a
aba resolve.

Ao publicar outra versão do aplicativo móvel, troque o nome do cache em
[`sw.ts`](../../frontend/src/sw.ts) e ajuste os nomes da versão anterior. Confira a atualização com a aba aberta,
a recarga sem rede e a fila de envio com os testes de [escrita](../../frontend/e2e/mobile-room-entry.spec.ts)
e de [uso sem o PC](../../frontend/e2e/offline.spec.ts).

## Limites que já valem

- Se o PC estiver desligado, suspenso ou sem Tailscale, o endereço não responde.
- Não há notificação no celular.
- Os links das salas no app apontam para `127.0.0.1` e só abrem no PC.
