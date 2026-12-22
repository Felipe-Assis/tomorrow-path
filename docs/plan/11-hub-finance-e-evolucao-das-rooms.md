# Plano de evolução do TomorrowPath e das Rooms

**Plano em execução · 22/12/2026.** O TomorrowPath fica responsável pela rotina e pelas metas pessoais. O plano leva a gestão de dinheiro e carteira ao Finance Room em etapas. Cada sala continua disponível individualmente. O andamento e as provas estão em [Execução local](#execução-local).

## Linha de base usada para o plano

- O Finance Room começou com um repositório local vazio. O ponto de partida de finanças é o TomorrowPath. A matriz abaixo é de migração de produto e dados, com as regras existentes como referência.
- O desktop do TomorrowPath já usa uma casca Electron, inicia Reading e Gaming sob demanda e fixa suas revisões em `desktop/rooms.lock.json`. O consumidor do hub é v1 para essas duas salas. Watch, Social e Content já produzem e consomem resumos v2 por perfil/escopo e ano, com consentimento de sessão, e também trocam ideias por arquivo. São dois fluxos distintos. [Integração atual](../adr/07-resumo-das-salas.md) · [Instalador](../../desktop/README.md)
- Social e TomorrowPath disputavam `8792`. O Social passou a usar `8795`, e o e2e do TomorrowPath deixou livre a `8793` do Content. A porta `8794` serve ao acesso móvel do hub. A execução também passou a verificar a identidade da sala antes de reutilizar a porta.
- Os lockfiles de Watch, Social e Content têm **123 pares de nome e versão em comum**. Cada um tem 123 pares e a união também tem 123. Isso aponta oportunidade no desenvolvimento e no CI. Os três checkouts observados estavam sem `node_modules`. O inventário mede o lockfile, sem estimar bytes, memória ou tempo de build.

## Brainstorming e decisões propostas

| Alternativa | Ganho | Custo e decisão |
| --- | --- | --- |
| **Repositórios irmãos com versões fixadas no integrador** | Mantém uso individual, dados e releases separados. A casca existente permite testar versões em conjunto. | Usar agora. Estender o manifesto e a matriz de compatibilidade. Fazer o build recusar artefato fora do commit efetivamente selecionado. |
| **Submódulos Git no TomorrowPath** | Trazem o checkout de uma revisão específica para dentro do clone. | Acrescentam inicialização recursiva, atualização de ponteiros e coordenação de mudanças em vários repositórios. O manifesto existente já permite fixar versões. Reservar submódulos para uma necessidade de checkout integrado que o manifesto não cubra. [Git Submodules](https://git-scm.com/book/en/v2/Git-Tools-Submodules) |
| **Monorepo com workspaces** | Facilita mudanças atômicas em bibliotecas compartilhadas e centraliza instalação e lockfile. | Aumenta o acoplamento de CI e releases. Reavaliar se mudanças coordenadas e pacotes de uso real virarem rotina, com dados do piloto de dependências. [npm Workspaces](https://docs.npmjs.com/cli/v11/using-npm/workspaces/) |
| **Junction de `node_modules` entre apps** | Poupa espaço se todos usam exatamente a mesma instalação e plataforma. | A instalação de um app pode alterar as ferramentas do outro. Builds nativos, lockfiles divergentes e limpeza tornam a manutenção delicada. Usar instalação isolada e cache compartilhado. |

### Menos dependências, runtimes e superfícies

1. **Manter npm e uv por enquanto.** Padronizar versões mínimas e compartilhar caches de downloads/builds em X:. Usar `npm ci` e `uv sync --locked` por projeto. O cache do npm reduz downloads e um ambiente uv separado por app conserva o lockfile. Cache de download por si só não deduplica as instalações de `node_modules`. [npm cache](https://docs.npmjs.com/cli/v11/commands/npm-cache/) · [Cache do uv](https://docs.astral.sh/uv/concepts/cache/)
2. **Medir antes de trocar gerenciador.** Comparar checkout individual, build conjunto frio e quente, bytes de cache e de instalação em X:, tamanho do instalador, abertura do hub e memória ociosa com zero/uma sala. Usar a mesma máquina, lockfiles, versão de ferramentas e três execuções por condição. Anotar mediana e condição. Só pilotar pnpm em Watch/Social/Content se a instalação repetida continuar relevante. Usar store no mesmo volume, `node_modules` próprios e testar Vite, Playwright, arquivos nativos e empacotamento Windows no piloto. [Estrutura do pnpm](https://pnpm.io/symlinked-node-modules-structure)
3. **Empacotar só o que executa.** Uma casca Electron no instalador familiar, frontends compilados e salas opcionais iniciadas sob demanda. Ferramentas de desenvolvimento e dependências do frontend ficam no build. Medir primeiro a duplicação dos runtimes Python no instalador. Avaliar um interpretador comum com dependências isoladas por sala apenas se o tamanho justificar. Releases individuais continuam publicáveis.
4. **Extrair só o que já tem consumidores.** Primeiro, contrato de integração, fixtures canônicas e tokens comprovadamente comuns. Depois, se a manutenção duplicada reaparecer, extrair cliente de resumos ou infraestrutura local pequena. Evitar um design system genérico, pacote compartilhado de domínio ou serviço extra para a primeira entrega. Preservar identidade visual. Reaproveitar a bandeja e os lembretes existentes quando encaixarem nas regras da sala.

## Sequência de entrega

`H1 catálogo e portas → H2 contratos de leitura → H3 áreas e cartões configuráveis`

`F1 inventário e provas de paridade → F2 Finance Room local em base sintética → F3 migração ensaiada → F4 corte com escrita exclusiva → F5 retirar a implementação duplicada do hub`

Em paralelo, executar os lotes locais de Watch, Social e Content. Conectores reais avançam por provedor oficial, com testes simulados antes da homologação. Integrar as partes que comprometem dinheiro, autorização, migração e dados uma por vez por esquema e com revisão independente.

### H1 a H3 · TomorrowPath como hub

- [x] **H1 · Descobrir.** O [catálogo de produtos](../../desktop/rooms.js) e a [sondagem do hub](../../core/integrations/rooms_probe.py) reservam 8795 para Social e 8796 para Finance. A sondagem reconhece as quatro salas novas pela identidade e pela página servida. Reading e Gaming conservam o contrato v1. O acesso pelo celular orienta a abrir no PC.
- [x] **H1 · Abrir pelo hub.** A área Salas verifica a identidade da sala avulsa ao abrir. No aplicativo de computador, o clique também pode iniciar uma sala instalada que está fechada. O usuário recebe orientação quando o componente está ausente ou a porta responde por outro produto. Os [cenários de Salas](../../frontend/e2e/salas.spec.ts) e os [testes do aplicativo](../../desktop/tests/) verificam o encaminhamento e a preservação do foco. A prova com executáveis instalados fica em H3.
- [x] **H2 · Ler com consentimento.** Reading e Gaming mantêm o cliente v1. Watch, Social e Content usam o [cliente v2](../../core/integrations/room_local_summary.py) por [consulta explícita](../../app/routers/room_local_summary.py). A separação evita gravar códigos e resumos v2 no cache de leituras v1 ou nas observações de metas. O servidor confere destino local fixo, versão, sala, escopo, ano e tamanho. O código identifica o escopo. A autorização vale no produtor durante a sessão e pode ser revogada. O código pode voltar a funcionar após nova autorização do mesmo escopo.

  A tela conserva o resumo em memória só na visita a Salas. Perda temporária de conexão admite a última leitura válida com data. A próxima consulta detecta a revogação. Negação e troca de escopo limpam o resultado. Sair de Salas ou recarregar encerra a visita. A [prova do cliente](../../tests/test_room_local_summary.py) e os [percursos da tela](../../frontend/e2e/salas.spec.ts) cobrem os erros e as respostas atrasadas. Dados que exijam destinatário exclusivo ficam fora desse contrato.
- [x] **H3 · Personalizar.** Preferências por navegador para ocultar, fixar no Hoje, ordenar e restaurar. O atalho do Finance dispensa a consulta de montantes. Os atalhos com código levam ao formulário da sala escolhida.
- [ ] **H3 · Conferir a instalação no Windows.** O [inspetor](../../desktop/tests/inspect-installer.py) confere os componentes, os arquivos e o manifesto do portátil em relação ao instalador e às [versões das seis salas](../../desktop/rooms.lock.json). Em um [Windows descartável sem rede externa](../../desktop/README.md), ainda é preciso medir abertura e memória com zero salas ligadas, confirmar que exibir os cartões mantém os serviços parados e testar atalhos, abertura, ausência, convivência com a versão anterior, atualização e conflito na porta 8792. Verificar que o aplicativo preserva o processo anterior e que cada base permanece separada.

## Finance Room · levantamento e transferência

| Conjunto | Origem no TomorrowPath | Responsável depois da migração |
| --- | --- | --- |
| Contas, categorias, lançamentos, rotina dos gastos, limites, transferências, conciliação, cartões, faturas e parcelas | `app/services/money/`, `app/models/money*.py`, `app/routers/money_*.py`, `frontend/src/views/Dinheiro/` | Finance. Mover a implementação com os testes e manter significados, revisões, regras de competência e valor em unidades inteiras da moeda. |
| Importação, mapeamento, deduplicação, desfazer, anexos e trilha do lote | `app/services/imports/batches.py`, parsers em `core/imports/`, `tests/test_money_*imports.py`, testes de fatura e importação | Finance é dono dos lotes e suas relações. Tratar individualmente o que é referência a um documento no hub. Incluir perfis OFX/CSV/XLSX, extratos Inter/BB, PDF Inter, Pluggy e estados de jobs e prévias já criadas. Testar formatos legados e importação repetida. |
| Carteira, posições e histórico, preços, câmbio, saldos e metas financeiras | `app/services/investments/`, `app/models/investments.py`, `frontend/src/views/Investimentos/`, `app/migrations/pending/goal_investments.sql` | Finance detém posições, aportes, cotações, regras de câmbio e alocações financeiras. O hub detém metas pessoais e observações derivadas por chave idempotente. Revisar explicitamente a garantia hoje oferecida pela transação conjunta. |
| Fechamentos, revisões, tarefas de vencimento e resumos do dia/semana/mês | `app/services/rituals/`, `app/services/goals/`, `mcp_server/`, testes de isolamento | Hub mantém a rotina e o relato pessoal. Finance assume o fechamento financeiro e as regras que limitam escritas em período fechado. Finance fornece fatos financeiros com data e moeda. Conservar revisões antigas e seus valores congelados. Uma alteração ou desfazer no Finance não recalcula retroativamente um fechamento já publicado no hub. |
| Chaves e preferências de fontes | Cofre e serviços atuais de preço, importação e IA | Configurar no Finance mediante autorização. Transferir apenas dados de preferência que façam sentido. Religar credenciais no cofre por escopo. |

### F1 a F5 · Entregas e provas

- [x] **F1 · Inventário e provas em dados fictícios.** A [matriz de paridade](../../../finance-room/docs/PARIDADE.md) identifica dependências, chaves, revisões, gatilhos e consumidores. As comparações cobrem saldo livre, fatura com parcelas, transferência, competência, importação, duplicatas, desfazer e posições em mais de uma moeda, inclusive sem cotação. Hoje ainda consulta `free_today(con, day)` no banco do hub. A matriz delimita os exemplos verificados.
- [ ] **F2 · Aplicativo independente em dados sintéticos.** O Finance Room tem serviço, tela e arquivos SQLite próprios. Em [Praticar](../../../finance-room/README.md#praticar-sem-mexer-no-caixa-real), já é possível lançar e corrigir movimentações, importar e desfazer lotes, vincular transferências, conciliar cartões, revisar limites, fechar e reabrir o mês e anotar a carteira. PDFs do Inter e da DriveWealth, o XLSX mensal da B3 e os CSVs da OKX permitem conferir dados fictícios sem alterar o saldo. Falta demonstrar a cobertura completa das origens e dos dados vinculados. O hub continua responsável pelos dados de uso.
- [ ] **F3 · Ensaio repetível da migração.** O [ensaio conjunto](../../../finance-room/docs/MIGRATION-REHEARSAL.md) usa uma cópia independente, valida chaves, anexos, contas, moedas, competências, avaliações e histórico e verifica a recuperação após interrupção. O aplicativo abre o conjunto para leitura. O teste de uma despesa e a reabertura pelo navegador usam cópias de teste específicas. Faltam uma prova de escrita sobre o conjunto completo restaurado e a equivalência integral antes de propor o corte.
- [ ] **F4 · Trocar a fonte de verdade.** Depois da reconciliação e da revisão de domínio, apresentar prévia e confirmação para os dados reais. Bloquear escritas financeiras legadas durante snapshot e promoção. Manter o backup anterior verificado. Um único app fica autorizado a escrever após a promoção. O hub troca a tela de gestão por atalho local e resumo opcional. Não sincronizar o mesmo lançamento entre dois bancos. Antes da primeira escrita no Finance, pode voltar à origem preservada. Depois da primeira escrita, impedir retorno automático a cópia antiga. Qualquer volta exige exportação reversa reconciliada ou correção que preserve as novas operações. Rever efeitos de versões antigas do hub, jobs, APIs de importação e MCP na política de escrita. Manter schemas, filtros e mascaramento do MCP e aplicar propostas financeiras no Finance com a revisão esperada. Fluxos móveis pendentes precisam de reenvio com a mesma chave de idempotência ou recusa clara.
- [ ] **F5 · Retirar duplicações.** Depois de verificar que as rotas e clientes antigos podem ser removidos, apagar lógica financeira do hub numa entrega própria. Conservar referências de relatórios históricos e caminho de recuperação. Verificar que o instalador e o hub sozinho funcionam sem Finance. Conferir bibliotecas financeiras e imports que ficaram sem consumidor e medir a redução real em tamanho, dependências carregadas e tempo de abertura.

**Aceite funcional mínimo do corte.** Mesmos saldos por conta e dia, mesmas faturas e vencimentos, mesmas posições, mesma moeda e mesma origem para avaliação. Valor ausente continua desconhecido. Um import interrompido, repetido ou concorrente preserva a trilha e não repete lançamentos. Revisões financeiras já fechadas continuam legíveis. As tarefas pessoais e metas gerais seguem operando com o Finance fechado.

## Lotes de evolução por Room

A referência é a 0.2.0 publicada. Os checklists continuam como registro de aceite. As linhas abaixo agrupam **os 76 IDs que estavam abertos naquela versão**, incluindo os parciais. A ordem preserva entregas verificáveis com dados sintéticos e explicita o que exige ambiente real.

| Lote | IDs | Entrega e prova |
| --- | --- | --- |
| W1 · Atualização de estreias | WR-038 | Primeiro lote. Agendamento opt-in por um provedor com identificador estável. Botão manual e agendador usam a mesma operação idempotente. Adiamento atualiza uma ocorrência. Dados manuais permanecem em falha e em limite de requisições. Estado distingue última tentativa da última leitura válida. Conferir suporte e licença do endpoint antes do smoke público. |
| W2 · Avisos Windows | WR-039 | Reusar preferências, horários silenciosos e deduplicação por revisão. Testar meia-noite, troca de fuso e permissão negada. Verificar no Windows com sala aberta, minimizada e encerrada. Só prometer entrega fechada se existir processo autorizado para isso. |
| W3 · Hub | WR-044/046 | H1 e H2 com dois perfis, zero, valor ausente, estado desatualizado e revogação. |
| S1 · Pessoas e operação local | SR-28/32/33/62 | Capacidade por conta e caixa com eventos sintéticos. Rascunhos sem notas particulares e dois compromissos oriundos da mesma conversa. Cobrir troca de contexto com resposta tardia. |
| S2 · Autorização e sincronização | SR-26/29/30/31/58/63 | Primeiro recorte de Social em paralelo com S1. Unir os testes de cópia/restauração e assistente em trânsito. Depois, cofre, identificação explícita, feed/checkpoint, revogação, falhas, cobertura e reconexão em uma rede por vez. Homologação oficial com conta de teste para leitura. Preservar modo manual offline. |
| S3 · Envio oficial | SR-34–37 | Primeiro provedor com fluxo de teste autorizado. Fila, deduplicação e confirmação de status por destino. Simular retry, rate limit, retirada de permissão e entrega duplicada. Cobrir WhatsApp, Telegram e demais destinos previstos apenas conforme permissões oficiais. |
| S4 · Comunidade | SR-38/39/64 | Comentários, menções e conferência antes de moderar. Pausa local imediata. Moderação real exige escopo específico. |
| S5 · Campanhas sociais | SR-40–44/65 | Calendário, adaptação e registro manual podem começar cedo. Programação, resultados e correção por canal seguem os provedores validados em S3. |
| S6 · Assistente | SR-45–47 | Reusar cofre e autorização por contexto. Homologar com conta de teste, orçamento autorizado e texto sintético. No cliente, a pausa descarta resultados tardios. No provedor, uma operação já recebida pode continuar. |
| S7 · Atendimento automatizado | SR-49–51 | Reusar simulador. Ativação por conta e período, auditoria sem corpo de mensagens, limite e passagem para humano. Escrita externa depois de S2/S3 e de autorização específica. |
| S8 · Continuidade | SR-53/54/55/57 | H2 para resumos. Mobile com fila idempotente e autenticação autorizada, testado em dispositivo. Conferir teclado, ampliação e retorno à lista nas telas novas. |
| C1 · Produção e revisão | CR-101–107/118/903/905 | Primeiro recorte CR-102/103/107. Percurso só com teclado, avanço sem duração e aprovação restrita à versão. Depois promoção de pauta, ensaio, protótipo, gravação, carrossel e adaptação. Juntar restauração do SQLite e religação de arquivo original no mesmo cenário. |
| C2 · Campanha e biblioteca | CR-108–111/115/308 | Calendário e conflitos, UTM, pesquisa e avaliação na UI usando serviços atuais. Reproduzir campanha de 20 e 32 cliques acumulados sem dobrar a métrica. |
| C3 · Mídia e acessibilidade | CR-201–206/209/908 | Arquivo homônimo, áudio avulso, créditos, corte pela fala, prévia de legenda sem som e vídeo composto de 30 s. Verificar cancelamento, espaço insuficiente, retomada e escrita em outra peça. |
| C4 · Pacote e entrega local | CR-112/113/207/208 | Fechar comparação visual e cópia. Testar manifesto em editor de destino. WebM já funciona no navegador. Conferir espaço do destino por fluxo desktop se a API do navegador não o informar. |
| C5 · Regras locais | CR-304 | Ligar gatilhos do produto às regras já existentes. Pausa e deduplicação por evento. |
| C6 · IA e privacidade | CR-301–303/906 | Homologar texto separadamente de transcrição e estudo visual. Autorizar envio de mídia e provar que notas, segredos e anexos fora do escopo não saem. |
| C7 · Canal real | CR-305–307/311 | Reusar pacote e modelo de distribuição existentes. Implementar identidade, OAuth e envio por um destino de teste. Vincular aprovação e agenda à revisão exata. Simular 429, revogação, idempotência e recepção duplicada. Homologar com permissão de teste prestada pelo dono e revisão do provedor quando exigida. |
| C8 · Continuidade | CR-309/310 | H2 para resumos e mesma decisão de rede autenticada que S8 para o móvel. Identidades da fila e do rascunho continuam por app. |

Atalhos de validação já existentes. [Watch](https://github.com/Felipe-Assis/watch-room/blob/265ee795ce881c7ee85dd3a097c4a8e10d34b3f6/docs/CHECKLIST.md) · [Social](https://github.com/Felipe-Assis/social-room/blob/9434b059bf6af9253363045bd6eaa6a524e726a2/docs/CHECKLIST.md) · [Content](https://github.com/Felipe-Assis/content-room/blob/8a04682cab5b1be8cdaf82271f74d9ac5f4ff85a/docs/CHECKLIST.md)

## Revisão, modelos e personas

| Frente | Modelo solicitado no levantamento | Revisão durante a execução |
| --- | --- | --- |
| Contrato e jornada do hub | GPT-6.3-Astra High | Sol High em autorização/isolamento, Sol Medium em lógica de UI. |
| Inventário Finance e lote das três salas | GPT-6.2-Sol Medium, execuções independentes | Agente de domínio financeiro antes da revisão técnica. Sol High distinto para dinheiro, schema, concorrência, migração, integração autenticada e isolamento. |
| Catálogo inicial Finance | GPT-6.3-Astra High | Coordenação preserva personas compartilhadas e valida casos observáveis. |
| Implementação de backend | GPT-6.2-Sol Medium para contrato fechado, High para risco alto | Revisor diferente do executor, no mesmo nível de risco. Terra para rodar suítes e capturar telas. |
| UI, pesquisa de jornada e revisão por persona | GPT-6.3-Astra High para composição quando Claude do catálogo global não estiver disponível. Sol Medium, uma execução por persona. | Coordenador verifica capturas reais e Sol Medium revisa lógica. Revisões sem captura registram hipótese documental. |

O orquestrador aceitou os modelos solicitados no levantamento. A interface não mostra confirmação separada do modelo efetivamente executado. Nenhum resultado deste plano altera o checklist de aceite. Os repositórios já têm suítes que devem ser repetidas quando os lotes forem implementados. Cada mudança tem um commit por repositório depois do respectivo teste e revisão. Usar X: para saídas temporárias, sem criar infraestrutura Docker quando as suítes locais bastarem.

| Persona para primeiro teste | Cenário e evidência |
| --- | --- |
| P01 Lia e P10 Ivo | Instalação individual e abertura do hub sem salas, exibição de leitura velha com data e distinção entre zero e desconhecido. Exercitar revogação e um perfil trocado. |
| P04 Rui | CSV de um mês com lançamentos repetidos e vínculo de parcela antes/depois da migração. Comparar faturas e saldos linha a linha, em base sintética. |
| W01 Yumi e P02 Caio | Alterar estreia japonesa em dois fusos, com áudio ainda pendente e horário silencioso. Controlar o relógio e conferir a experiência no Windows. |
| S01 Joana e S04 Marcelo | Duas Anas, duas contas, duas ações numa conversa e retorno tardio após mudar de contexto. Entregar duas vezes um evento fictício e transferir para atendimento humano. |
| C01 Dandara, C02 Vicente e C06 Mauro | Mover roteiro pelo teclado, rejeitar arquivo homônimo após restaurar e conferir aprovação anterior após editar o corte. |

**Primeiras entregas em paralelo.** H1 inicia com a colisão de porta e a verificação da identidade do produto. F1 congela uma pequena superfície de leitura e pares de exemplos de conciliação. Watch inicia W1. Social combina S1 com a prova de restauração de S2. Content inicia C1. Esse trabalho independe de credenciais externas e de acesso à base real. O piloto Finance começa assim que houver uma fixture de referência e fronteira de escrita definida.


## Execução local

Em 22/12, os três checklists de produto somam 154 de 185 requisitos completos. [Watch](../../../watch-room/docs/CHECKLIST.md) tem 58 de 58, [Social](../../../social-room/docs/CHECKLIST.md) tem 43 de 66 e [Content](../../../content-room/docs/CHECKLIST.md) tem 53 de 61. Os 31 parciais incluem conectores, operações em contas externas e homologação com provedores. Uma prova local com um simulador cobre apenas o comportamento do aplicativo.

### Verificações de 22/12

- [x] **Requisitos parciais.** Os 31 itens abertos de Social e Content foram relidos um a um. O que falta em cada um é homologação, autorização ou envio em um provedor externo.
- [x] **Guia das sete aplicações.** O [guia offline](../guia-rooms.html) reúne 35 exemplos com dados fictícios e as sete demonstrações. Foi percorrido sem rede em 390, 1366 e 320 px, com verificação automática de acessibilidade e de links.
- [x] **Instalador seletivo.** O build passa a oferecer o hub e as seis salas. Uma revisão independente encontrou uma atualização interrompida que perdia a seleção e um inspetor que aceitava um pacote adulterado. Os dois casos foram corrigidos e viraram teste com pacotes sintéticos. A instalação real continua em H3.

### Verificações de 21/12

- [x] **Reinício e revogação.** Nove processos reais em loopback, com bases sintéticas, testaram Watch, Social e Content. A rota do hub devolveu `closed` sem o produtor, `revoked` sem resumo após reiniciar na mesma base, revogar ou trocar por uma base vazia e `ok` após nova autorização. Na mesma base os totais foram preservados. No Content vazio o escopo autorizado devolveu zero publicações.
- [x] **Cópia financeira.** A [prova conjunta do Finance](../../../finance-room/docs/MIGRATION-REHEARSAL.md) abriu outra cópia sem acesso à origem nas variantes nova e atualizada da v53. Comprovantes de compras iguais foram conferidos pelo ID. As consultas conferiram data de compra, competência da fatura, moedas, origem da cotação e o histórico depois de uma nova avaliação. Nenhum dado de uso foi migrado.
- [x] **Guia das sete aplicações.** O [guia offline](../guia-rooms.html) reunia 33 exemplos com dados fictícios, propostas separadas por app e navegação por teclado. Inclui a escolha do canal de resposta no WhatsApp Business, a retomada de montagem em conflito, o vínculo de transferências e a leitura de arquivos de investimentos. As simulações com Ari, Rui e Bento levaram a ajustes na identificação de edições, cotações e permissões de canal.

### Linha de base de 14/12

Na primeira medição, 131 de 185 requisitos estavam verificados. A lista a seguir registra os resultados daquela rodada.

- [x] **Portas e identidade.** Social em 8795 e Finance em 8796. O hub oferece as portas de salas identificadas e preserva o contrato atual do Reading e Gaming. A bandeja de desenvolvimento reconheceu os sete produtos após compilar as quatro salas. O instalador Windows ainda tem atalhos próprios apenas para hub, Reading e Gaming.
- [x] **Leitura autorizada.** Watch, Social e Content passaram pela prévia, autorização, leitura e revogação com três servidores reais em loopback, cada um com base sintética. A interface diferencia zero, valor ausente e última leitura válida. A resposta de outro perfil elimina os dados exibidos.
- [x] **Atalhos por navegador.** Ocultar, reordenar e restaurar as salas novas persistem em Salas. Os atalhos também podem ser fixados em Hoje. O cartão do Finance abre a sala identificada sem consultar montantes. As preferências pertencem ao navegador.
- [x] **Primeiro piloto Finance.** A interface independente usa demonstração sintética. Os exemplos comparados incluem contas, saldo, lançamentos, estorno e o limite de valor inteiro. A carteira de demonstração reproduz 18 campos de três posições do TomorrowPath, incluindo reais, dólares com PTAX fictícia e posição sem cotação. Persistência e importadores ainda estão pendentes.
- [x] **Primeiro ensaio Finance.** A CLI usa uma base sintética para conferir repetição, rollback, estornos, moedas, IDs e totais por dia. Os testes não usam a base instalada do TomorrowPath.
- [x] **Fluxo mensal Finance.** A demonstração separa reais e dólares, usa o mês de fechamento no cartão e mostra estornos nas saídas líquidas. Quatro competências foram comparadas com o cálculo existente do TomorrowPath. O cenário de fluxo tem dados próprios, independentes dos exemplos de contas e de carteira.
- [x] **Content C1.** O percurso de pauta, roteiro, ensaio e revisão por versão avançou. A cópia restaurada manteve a identidade esperada da mídia no CR-903. O CR-905 ainda pede verificação de ampliação nas demais telas.
- [x] **Content C2.** A Agenda mostra a jornada, os vínculos e a avaliação de campanhas. A visão mensal mostra conflitos e entregas sem peça vinculada. Leituras acumuladas de 20 e 32 cliques resultam em 32. Uma confirmação perdida pode ser repetida com a mesma chave de decisão. O comparativo por variante exige dados de cada variante.
- [x] **Watch.** A atualização manual e periódica do TVmaze foi validada com mudanças de referência, omissão, falha e limite de consultas. O parser também leu 73 episódios de um título público de teste. Avisos do sistema funcionam com a sala aberta no navegador e autorização por perfil.
- [x] **Social.** A restauração pausa o assistente. Contas locais mostram os recursos disponíveis. As respostas salvas têm prévia de conta, destinatário e retorno, com confirmação antes de preencher o rascunho. As cópias v1 e v2 continuam restauráveis no esquema 3. O envio e os limites de mídia por canal continuam pendentes.
- [x] **Guia interativo.** O [guia das salas](../guia-rooms.html) tem cinco demonstrações com dados fictícios e funciona offline. Foi verificado em 1.440 e 320 px, com teclado e verificação automatizada de acessibilidade.
- [x] **Portátil Windows.** O build `797499a` empacotou Watch `22f7433`, Social `47ca795`, Content `79c6321` e Finance `f4151f3`. Os sete produtos abriram no executável gerado, renderizaram suas telas e liberaram as portas ao sair. Watch também abriu em uma instância própria ao lado da edição anterior do TomorrowPath, em perfis de teste. A inspeção do instalador confirmou os três pacotes originais. As quatro salas acrescentaram cerca de 242 MB.

A verificação do hub incluiu 205 testes de backend, 101 no navegador com 9 saltados por configuração de projeto, e 94 no lote de Hoje e Salas. A simulação de P10 Ivo usou capturas reais em 1440 e 390 px e ficou a cargo de Claude Sonnet 5.5 Medium, confirmado pelo Orca. Ela levou aos rótulos de abertura e sala fechada. O cenário simulado mede clareza visual e não substitui o teste de interação. Os checklists das salas são a fonte de cada requisito verificado.

### Medição de dependências no volume X

Um ensaio Windows com Node 22.21.1, npm 10.9.4 e pnpm 10.23.0 instalou duas cópias do manifesto do Watch. O npm usou o mesmo cache e cada árvore teve 149,60 MiB de tamanho lógico. O pnpm importou o lockfile e usou instalações separadas com hardlinks para o mesmo store. As árvores e o store juntos somaram 125,62 MiB de conteúdo único, identificado pelo dispositivo e pelo ID de arquivo. A segunda instalação levou cerca de 1,5 s no pnpm, contra 12,4 s no npm. Cada condição teve uma execução. O tempo de importação do lockfile ficou fora da comparação de instalação. As plataformas, a resolução de dependências e os caminhos de build ainda precisam de uma rodada equivalente antes de mudar os projetos.

Em uma segunda verificação, o Watch compilou a árvore atual e passou em 10 testes Vitest após importar o lockfile para o pnpm. O npm continua sendo o gerenciador oficial dos checkouts, da CI e do empacotamento.

O build do hub carregou de início 1.071.388 bytes de JavaScript após mover a abertura das telas financeiras para imports sob demanda, diante de 1.228.272 bytes no build correspondente anterior. Somando o gzip dos arquivos de início, 315.066 contra 348.451 bytes. A medição cobre a carga inicial do navegador.

O catálogo direto desta sessão ofereceu Sol 6.2 e Astra 6.3. O Orca registrou Claude Sonnet 5.5 Medium nas simulações de Ivo e Jana, Claude Opus 5.5 High na revisão da carteira e Claude Fable 5.2 High na revisão transversal, na análise do próximo recorte Finance e na validação do portátil. Até três agentes Fable trabalharam em paralelo com a coordenação. Os recibos do Orca registram o modelo e o esforço configurados no lançamento.

A revisão transversal de Claude Fable 5.2 High confirmou a decisão de manter os repositórios e lockfiles separados. Ela encontrou três cópias idênticas do servidor de resumo v2 em Watch, Social e Content. Os testes de contrato e a prova conjunta em loopback são a base para conter a divergência. Compartilhar um pacote exigiria outra versão em três lockfiles. O próximo avanço de produto inclui continuidade do resumo no hub, um Finance persistente com backup sintético e a avaliação das integrações que precisam de conta de teste.

No Finance, o brainstorming comparou manter só o manifesto JSON, abrir uma base sintética persistente em leitura ou portar escritas imediatamente. A leitura de uma base persistente permite provar backup e restauração sem duplicar regras de edição e fechamento. O próximo recorte deve indicar a origem na tela, reutilizar validação e reconciliação do ensaio e manter o arquivo do exercício separado dos dados instalados. Na simulação documental de Rui, duas compras de R$ 18 conservam IDs distintos, repetir o preparo mantém o arquivo, e um centavo alterado na cópia impede a restauração. A migração real precisa ainda de snapshot da origem, categorias, transferências, lotes, faturas, anexos e controle de escrita entre produtos.
