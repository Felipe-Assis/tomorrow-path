# Pendências e integração — plano de orquestração

**Objetivo:** corrigir as pendências comprovadas da auditoria, concluir A-1/B-1 e I-2b, integrar na principal e remover worktrees encerradas. Dependências de conta, chave ou aceite pessoal ficam documentadas.

**Arquitetura:** preservar FastAPI/SQLite, React e os componentes existentes. Workers têm arquivos próprios; alterações na principal são commitadas pelo coordenador. A-1/B-1 são concluídas nas worktrees existentes e integradas sequencialmente após revisão.

**Stack:** Python 3.12, pytest, React/TypeScript, Vitest e Playwright.

**Fontes:** auditoria da conversa de 08/11; specs A-1, B-1 e I-2; ADR-13; DESIGN.md; revisão de produto desta rodada.

## Restrições

- Não ler ou revelar segredos, não ativar serviços externos nem usar dados reais em testes.
- Preservar alterações anteriores e trabalho de outros agentes. Sem push solicitado.
- Temporários em `X:/dev-tmp/tomorrow-path/rodada-1108/`; reutilizar dependências existentes.
- Commits com assunto simples, sem trailers. Integrar na main local após verificações.
- Não implementar widget, bot, OCR ou outros cortes deliberados sem necessidade demonstrada.
- TodoWrite não está exposta nesta sessão: este plano e as Tasks do Orca registram o acompanhamento.

## Execução

Estado inicial: revisão de produto em andamento. As tarefas técnicas independentes reproduzem primeiro os defeitos já comprovados; a revisão pode ajustar seu escopo.

| Etapa | Responsável | Effort | Entrega e aceite |
|---|---|---|---|
| 1 | Claude | alto solicitado ao agente; configuração herdada | Revisar achados, explorar pelo menos sete abordagens com product-brainstorming e registrar propostas aceitas/rejeitadas com evidência |
| 2 | Codex | high | IOF reassociado limpa compra anterior atomicamente; hábito futuro preserva início; regressões RED/GREEN |
| 3 | Codex A-1 | high | Concluir correções existentes de segurança, testar sem rede real e commitar branch limpa |
| 4 | Codex/Claude B-1 | xhigh herdado no Codex retomado; high no helper Claude | Concluir saldo e backup, resolver revisão de tela, testar prévia concorrente e falha de backup, commitar branch limpa |
| 5 | Claude | high | Corrigir metas (área reaproveitada, ritmo, precisão/datas), formulários pendentes, feedback de listas, tarefas filtradas, texto Ano e atalhos; testes de falha/demora e temas/mobile |
| 6 | Coordenador + revisão Codex | high | Revisar e integrar B-1 e A-1 sequencialmente, resolver conflitos e regenerar contratos quando necessário |
| 7 | Claude I-2b | high | Ajustes IA e sugestão de mapeamento conforme contrato A-1 atualizado; prévia exata e consentimento, sem envio automático; testes simulados |
| 8 | Codex revisor + coordenador | high | Revisão independente, correções, gate integrado; registrar limites dos aceites externos sem inventar aprovação |
| 8b | Codex desktop | medium | Tentar smoke do Electron atual com banco/cofre sintéticos e rede externa bloqueada; observar atalho/notificação somente quando houver caminho seguro; registrar resultados e limites |
| 8c | Claude Opus + revisor Codex | high | Fechar P3 encontrados na revisão: seletor Agenda sem dados, erro/foco do FormInput e vazio só com paginação; testes focados e revisão antes das etapas frontend do gate |
| 8d | Codex + revisão independente | high | Diagnosticar as cinco falhas reveladas pelo E2E completo, corrigir a causa com regressões e retomar os projetos desktop/celular completos |
| 8e | Claude Sonnet + coordenador | medium | Separar datas do cenário histórico celular que colide com o mês fechado pelo Inter; RED/GREEN com o mês fechado, sem alterar produto; repetir celular completo |
| 9 | Coordenador | padrão | Atualizar guias, progresso, decisões e pendências do dono; commits na main; liberar workers e limpar worktrees comprovadamente integradas e sem uso |

## Cenários obrigatórios de revisão

1. Importação anterior à abertura não duplica saldo; mudança de abertura usa prévia atual e falha de backup não grava lote.
2. Troca de IOF considera compra antiga em mês fechado e rollback; frequência futura não antecipa início.
3. Falha na segunda gravação não duplica área; resposta atrasada não fecha outro rascunho; erros preservam escolhas.
4. Prazo e ritmo são independentes; erros por campo e vazios filtrados dizem o que aconteceu.
5. IA desligada por padrão, chave no cofre, prévia do envio e confirmação explícita; erros/redirecionamentos não vazam dados.

## Checklist de conclusão

- [x] Revisão Claude e brainstorming incorporados; decisão 45 preservada e A-1 condicionada à revisão técnica atual.
- [x] Bugs backend corrigidos e verificados: commit `ec2f53a`, 203 testes focados e revisão independente com 42 testes e seis cenários adicionais.
- [x] B-1 concluída, revisada e integrada em `ac56a14`; 103 testes combinados passaram após o merge.
- [x] A-1 concluída, revisada e integrada em `c87f071`; 806 testes offline e revisão independente aprovada.
- [x] Correções UI/UX concluídas e verificadas em `a45d4d7`, com revisão Claude independente; teste da fila corrigido em `3a43c37`.
- [x] I-2b concluída e verificada em `0dafd14`, revisão independente aprovada e três cenários com API local real passando.
- [x] Smoke desktop sintético concluído: Electron atual, atalho global, captura única e portas livres; banner nativo fica para aceite visual do dono.
- [x] Complemento P3 de UI concluído e revisado em `34a7d21`: 104 unitários e 188 E2E focados passando, revisão independente aprovada.
- [x] Cinco falhas do E2E completo diagnosticadas, corrigidas e verificadas em `d9b216e`, com revisão independente; desktop completo verde. A colisão adicional do celular está no item seguinte.
- [x] Colisão temporal do E2E celular corrigida e verificada em `44dd319`; RED/GREEN e celular completo com 578 passando e 16 pulados.
- [x] Revisão independente e verificações integradas concluídas: 3452 Python, 381 Vitest, 585 E2E desktop e 578 E2E celular; retomadas e tentativas que falharam no relatório do gate.
- [x] Documentação e dependências humanas atualizadas; IA continua desligada até G16 remoto aprovado.
- [x] Commits integrados na main local, 20 trabalhos concluídos, workers encerrados e worktrees encerradas removidas com segurança; sem push.
- [ ] Exclusão dos descartáveis no X: recusada pela revisão automática com `blocked by policy`; caminhos e responsável no relatório de limpeza, sem tentativa de contorno.

## Dependências humanas e exclusões

Chaves, contas externas, pareamento real, medições de uso e aceite pessoal de release não serão simulados como concluídos. Funcionalidades podem ser entregues desativadas e verificadas com transportes simulados. A lista final indicará comando/caminho e ação necessária para retomar cada validação.
