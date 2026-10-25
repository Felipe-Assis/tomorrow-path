# ADR-10 — PWA por Tailscale Serve adiada à V1

> **Substituída em 2026-10-24 por decisão do dono:** o suporte a celular faz parte do MVP. A PWA por
> Tailscale Serve entra no MVP (F-02 a F-05 do brief), começando no fim da fase 1 para o envio de
> arquivos de fatura e extrato, e com fila offline só para tarefa e hábito. Valem as condições de
> segurança abaixo (identidade do Serve, Host do proxy, cabeçalhos confiáveis, idempotência da fila).
> O restante deste ADR fica como registro da decisão anterior. O escopo "não importar fatura pelo
> celular" também mudou: enviar o PDF pelo celular é um caso de uso do MVP.

O MVP acontece no PC; marcar hábito no celular não amplia este corte.
Tailscale Serve é a direção escolhida para F-41, com revisão própria de segurança e fila offline.

**Registro:** 24/10/2026. **Status:** adiamento definido no brief; detalhes da V1 ainda por desenhar. **Requisito:** F-41.

## Contexto

Celular é útil para consulta, marca de hábito e captura rápida. O brief de produto resolveu a sugestão de R2: PWA vem depois do MVP, quando os modelos e rituais já estiverem estáveis.

## Decisão

Adiar PWA, service worker, fila IndexedDB e sincronização offline à V1. Manter servidor no loopback. Planejar acesso por Tailscale Serve, que encaminha serviço local à tailnet e suporta HTTPS (**verificado** na documentação oficial, acesso em 24/10/2026). Não habilitar Funnel nem abrir bind na LAN nesta fase.

Antes de implementar F-41, definir identidade autorizada, origem/Host do proxy, confiança dos cabeçalhos, conflito entre dispositivos e idempotência da fila. Acesso por identidade de proxy não deve confiar em cabeçalho arbitrário enviado diretamente ao app. Escopo móvel inicial: consulta, hábito e tarefa; não importar fatura pelo celular.

## Consequências

O MVP não tem esquema de dados para fila offline. App e PC precisam estar disponíveis para sync; na V1, fila local deve tornar indisponibilidade temporária um atraso visível. Acessibilidade e responsividade do frontend podem ser cuidadas agora sem prometer suporte offline ou acesso remoto já existente.

## Alternativas descartadas

Trazer celular para o MVP amplia autenticação e conflitos antes de validar os rituais. HTTP aberto na LAN muda a fronteira de acesso. Funnel público não atende ao app pessoal sem desenho adicional de autenticação. Aplicativo nativo está fora do escopo.

## Referências

- [Brief F-41](../plan/01-product-brief.md) e [síntese §3](../research/05-sintese.md).
- [Tailscale Serve](https://tailscale.com/docs/features/tailscale-serve), acesso 24/10/2026.
- [Arquitetura §8 e §10](../plan/03-arquitetura.md).

[Índice](README.md)
