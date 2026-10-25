# ADR-02 — Repositório independente e cópia com origem

O TomorrowPath permanece independente e privado.
Reutilizar infraestrutura e primitivos do Gaming Room por cópia seletiva, registrando arquivo e revisão.

**Registro:** 24/10/2026. **Status:** diretriz da integração, por implementar. **Requisitos:** F-00, F-01.

## Contexto

As salas têm domínio e releases próprios. O Reading Room é privado e fica dentro de um fork público; essa árvore não deve ser movida ou publicada. A auditoria local A1 identificou padrões reaproveitáveis, mas não componentes universalmente idênticos.

## Decisão

Copiar do Gaming Room somente o necessário: settings/factory, mecanismo de migração, segurança, erros, cofre, OpenAPI, harness, scripts e primitivos quando uma tela pedir. Registrar caminho original, revisão `07eab5c29d1366e970237c72b40864ce494059e2`, data e adaptação. A lista exata está na arquitetura §3.

Não copiar schema, migrações antigas, provedores, tracker ou telas de jogos. Adaptar o envelope real de erro da origem ao contrato plano `{code, message}` deste projeto, incluindo cliente e testes. Não copiar código do Reading Room nesta fundação; ele é apenas referência visual e parceiro de contrato.

## Consequências

Correções úteis da origem exigem comparação manual. Não há atualização automática nem script que copie de volta. Cada app continua dono de seu banco e tokens. Registrar origem permite revisar divergências sem acoplar versões.

## Alternativas descartadas

Submódulo não entrega integração de dados. Monorepo exigiria migração de apps existentes. Pacote de UI só se justifica após repetição de componentes estáveis e correções nos três apps. Copiar pastas inteiras traria dependências e domínio desnecessários.

## Referências

- [Decisão de integração](../plan/02-integracao-com-as-salas.md).
- [Auditoria A1, §2–4 e §6](../research/04-reuso-dos-apps-irmaos.md), evidência local lida em 24/10/2026.
- [Arquitetura §3](../plan/03-arquitetura.md).

[Índice](README.md)
