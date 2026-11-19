# Revisão da documentação do TomorrowPath

A varredura inicial cobriu o README da raiz e 176 arquivos Markdown em `docs/`. Entre 433 referências locais em links Markdown de linha única, nove apontavam para arquivos ausentes. Eram os três protótipos de celular de fechamento, importação e semana e suas capturas nos temas Dia e Noite. Os arquivos estavam em `docs/design/v1/`. A [crítica dos protótipos](../design/drafts/critica-d1b.md) agora abre os destinos corretos.

## Documentação de uso

- O README atribuía todas as lacunas a arquivos ou contas do dono, mas o próprio guia inclui funcionalidades adiadas, como o widget do Windows e o bot de mensagens. A abertura agora distingue implementação pendente de configuração local.
- A tabela da família identifica o repositório irmão `reading-room`. O checkout também mantido em `stacks/librarian/webapp` continua identificado.
- O guia de desenvolvimento dizia que o app nunca lia `.env`. Ajustes permite importar a chave explicitamente. O avaliador manual de mapeamento também aceita um arquivo com a chave e o modelo. O [guia de execução](../dev/rodar-e-verificar.md) registra os dois fluxos.
- O roteiro do gate confere com os recortes de `scripts/check.ps1`: 12 etapas na execução completa, dez com `-SemE2E` e duas com `-SoDocs`.

## Alcance

A conferência dos links verificou a existência dos destinos relativos e ignorou exemplos em blocos de código. Âncoras, páginas externas e links gerados em HTML não entraram nessa contagem. A revisão de conteúdo se concentrou no README, no guia de execução, no guia de uso e nas pendências do dono. Planos, pesquisas, estudos visuais e revisões anteriores conservam o contexto histórico da data em que foram escritos.
