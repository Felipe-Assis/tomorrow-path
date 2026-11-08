# TomorrowPath

O sistema visual vigente está em [design-system/tomorrow-path/MASTER.md](design-system/tomorrow-path/MASTER.md), com telas de referência em `docs/design/drafts/`. Os tokens de execução pertencem a `frontend/src/styles/tokens.css`; componentes usam os tokens sem criar outra paleta.

Resolver rápido reaproveita Button, field, fold, os estados de Dinheiro e as consultas de categorias/regras existentes. Seleção é explícita, ações dizem quantos itens serão revisados e erros preservam escolhas. Campos compartilhados de mês/data exibem formato brasileiro, aceitam ISO e validam antes de enviar.

Folhas que gravam mostram a operação em andamento, impedem novo envio e fechamento por Esc durante a gravação e conferem a sessão antes de aplicar respostas atrasadas. Erros de importação distinguem recusa definitiva de resultado incerto e oferecem conferência da lista; não afirmam que nada foi gravado sem essa garantia.

A sugestão de mapeamento por IA exige a prévia exata do envio e consentimento explícito. O retorno preenche um rascunho que o usuário revisa; não salva o perfil nem importa lançamentos automaticamente. Mudanças na amostra ou nas configurações invalidam a confirmação anterior.
