# ADR-08 — Tokens room-ui v1 com valores próprios

Compartilhar nomes semânticos permite reaproveitar componentes sem uniformizar as salas.
O design system do TomorrowPath é a origem dos valores usados no frontend.

**Registro:** 24/10/2026. **Status:** diretriz da integração; fluxo de cópia proposto. **Requisito:** F-01.

## Contexto

Os três apps precisam parecer lugares da mesma família. A auditoria A1 mostra que componentes parecidos ainda têm CSS e dependências diferentes; um pacote comum agora exigiria manutenção adicional.

## Decisão

Adotar `room-ui v1`: `--bg`, `--surface`, `--surface-2`, `--border`, `--fg`, `--fg-muted`, `--accent`, `--font-display`, `--font-sans`, escalas `--step-*`, `--space-*`, `--radius-*` e `--motion-*`. Cada app mantém seus valores; extensões de área/sala são explícitas.

CSS puro BEM por componente. Copiar `design-system/tomorrow-path/tokens.css` para `frontend/src/styles/tokens.css` com origem registrada e checagem de igualdade. Fontes/licenças locais vão para `frontend/public/fonts`, com URLs ajustadas em `styles/fonts.css`. Tokens atuais usam Dia por padrão e Noite por escolha explícita. O design system está sendo consolidado em paralelo; sua versão aprovada será copiada na implementação.

## Consequências

Toda alteração de valor deve chegar à referência e ao frontend na mesma entrega. Componentes consomem tokens semânticos; cor de status vem acompanhada de texto/ícone. Primitivos do Gaming Room exigem revisão de tokens/imports ao copiar. Nenhuma sala muda de aparência por causa deste ADR.

## Alternativas descartadas

Pacote UI antes de estabilizar três consumidores aumenta acoplamento. Tailwind/CSS-in-JS mudariam o padrão escolhido. Copiar valores do Gaming Room inteiros apagaria a identidade visual do TomorrowPath.

## Referências

- [Decisão de integração](../plan/02-integracao-com-as-salas.md) e [A1 §3](../research/04-reuso-dos-apps-irmaos.md).
- [Tokens locais](../../design-system/tomorrow-path/tokens.css) e [fontes](../../design-system/tomorrow-path/fonts.css), lidos em 24/10/2026.
- [Arquitetura §7](../plan/03-arquitetura.md).

[Índice](README.md)
