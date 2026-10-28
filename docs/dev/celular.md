# Celular: PWA pelo Tailscale

**Estado: ainda não.** O app só abre no PC, em `http://127.0.0.1:8792`. A instalação no celular, o
manifesto, o service worker e a fila offline vêm nos WPs 1.11 e 2.6 e dependem do passo P-T abaixo. Este
arquivo guarda o que o dono faz e o que o app vai fazer. Quando a 1.11 e a 2.6 entrarem, ele ganha o que
elas mostrarem na prática (o `Host` recebido, o aviso de certificado, o teste no seu celular).

## Passo P-T: o que você faz

Em [04 §4.2](../plan/04-integracoes.md), uma vez só:

1. Instale o Tailscale no PC e no celular e entre com a mesma conta.
2. **Antes de ligar o HTTPS**, dê um nome neutro à máquina (por exemplo `casa-01`), no console › Machines ›
   Edit machine name, ou com `tailscale set --hostname=casa-01`. Todo certificado vai para um registro
   público; não use `felipe-pc`, `tomorrowpath` nem nome de empresa.
3. No console › DNS, ligue o MagicDNS e depois o HTTPS Certificates.
4. No PowerShell: `tailscale serve --bg 8792`. O comando `tailscale serve status` mostra
   `https://casa-01.<tailnet>.ts.net` apontando para `http://127.0.0.1:8792`.
5. Nunca use o Funnel. Ele abre o app para a internet.

Para desligar: `tailscale serve reset`.

## O que o app vai fazer (WP 1.11)

- Continuar preso a `127.0.0.1`. O Serve é quem fala com o celular.
- Aceitar o `Host` do nome `.ts.net` só se vier em `TOMORROW_PATH_ALLOWED_HOSTS`, e só o login do dono
  (`TOMORROW_PATH_TAILSCALE_OWNER`). O primeiro dia serve para registrar o `Host` que o Serve realmente manda.
- Pelo celular, liberar só o necessário: ver o Hoje, marcar hábito, anotar tarefa e enviar arquivo. O resto
  responde 403.
- Manifesto e ícones para "Adicionar à tela inicial".

## O que o app vai fazer (WP 2.6)

- Sem o PC ligado, o celular mostra o último Hoje guardado, com a hora da leitura.
- Marcar hábito e anotar tarefa ficam numa fila no celular e vão quando o PC voltar. Cada item tem um
  identificador, então repetir o envio não duplica nada.
- Dinheiro não fica no celular. Só a fila de tarefa e de hábito é guardada ali.

## Limites que já valem

- Se o PC estiver desligado, suspenso ou sem Tailscale, o endereço não responde.
- Não há notificação no celular.
- Os links das salas no app apontam para `127.0.0.1` e só abrem no PC.
