# Celular: PWA pelo Tailscale

**Estado em 29/10/2026: base pronta, uso no celular ainda pendente.** O WP 1.11 acrescentou
manifesto, ícones, service worker e a checagem de identidade e rotas do Serve, testados sem Tailscale.
O PC continua em `http://127.0.0.1:8792`; o Serve usa a entrada própria `http://127.0.0.1:8794`.
O Tailscale ainda precisa ser instalado e o Host real
conferido. **Até a 2.6, abrir o endereço `.ts.net` não mostra uma tela útil**: as telas `/m`, a captura,
a marcação de hábito, o envio pelo celular e a fila offline entram juntas naquele WP.
O PDF sintético da DriveWealth já chega à prévia em 390 px pelo endereço local do PC.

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
Não use 8793: é a porta padrão dos testes e2e.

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

O manifesto aponta para `/m/hoje`, reservado à 2.6. O service worker desta base guarda **somente
os três ícones da marca**: nenhuma resposta da API, página HTML, arquivo enviado ou senha de PDF.
Ele não oferece Hoje offline nem fila. É registrado no build de produção; `npm run dev` não o registra.
No PC, o loopback é contexto seguro para testar; no celular será necessário o HTTPS do Serve.

## Conferência no primeiro dia com Tailscale

- Registre o Host recebido pelo app, somente esse cabeçalho, sem login, cookies ou payload.
  A checagem automatizada usa um Host sintético; ela não prova o comportamento do proxy real.
- Confira `tailscale serve status`: destino `http://127.0.0.1:8794`, sem Funnel.
- Preencha o Host e o login; reinicie o app e confirme que outra identidade ou identidade ausente
  recebe `403 not_owner`, e uma rota fora da lista recebe `403 not_on_mobile`.
- Com o SNI do serviço HTTPS e `Host: 127.0.0.1:8792`, confirme 403 tanto com outra identidade
  quanto sem login, em leitura e POST. Repita com Host normal `.ts.net` na porta local 8792:
  também deve retornar 403. Essa conferência cobre o Host preservado pelo proxy.
- Quando a 2.6 entrar, abra `/m/hoje` no Chrome do Android e use "Adicionar à tela inicial".
  Confira captura, hábito e envio de PDF; a confirmação da importação continua no PC.
- Registre a data da conferência e a renovação do certificado. O item 3 das
  [pendências do dono](../orquestracao/pendencias-do-dono.md) continua aberto até essa conferência.

## O que o app vai fazer (WP 2.6)

- Sem o PC ligado, o celular mostra o último Hoje guardado, com a hora da leitura.
- Marcar hábito e anotar tarefa ficam numa fila no celular e vão quando o PC voltar. Cada item tem um
  identificador, então repetir o envio não duplica nada.
- Dinheiro não fica no celular. Só a fila de tarefa e de hábito é guardada ali.

## Limites que já valem

- Se o PC estiver desligado, suspenso ou sem Tailscale, o endereço não responde.
- Não há notificação no celular.
- Os links das salas no app apontam para `127.0.0.1` e só abrem no PC.
