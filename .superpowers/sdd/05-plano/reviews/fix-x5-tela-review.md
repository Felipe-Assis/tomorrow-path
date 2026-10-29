# Revisão de código — fix-x5-tela

**Veredito: não aprovado.** Há um achado alto e um médio. Revisão do commit `6d2a1ee`, pelo diff `git diff main...HEAD`, sem considerar merges; código e testes não foram editados.

## Achados

### Alto — os nomes das regiões continuam duplicados para cartões do mesmo banco

Local: `frontend/src/views/Mes/Fechamento/index.tsx:80–86`.

O nome usa `account.institution ?? account.name`, sem distinguir a conta ou a fatura. Duas contas de cartão chamadas, por exemplo, “Nubank pessoal” e “Nubank conjunto”, ambas com `institution: "Nubank"`, produzem duas regiões “Rascunho do Claude: fatura do Nubank”. Isso vale tanto para o `h2` dos rascunhos prontos quanto para o `aria-label` dos avisos. Os IDs dos títulos são distintos, mas os nomes acessíveis são iguais; portanto, o problema A2 de `landmark-unique` permanece nesse cenário. Se também tiverem o mesmo vencimento, os rótulos dos avisos não distinguem as duas faturas, comprometendo A1.

Esse cadastro é permitido: `app/migrations/pending/money.sql:5` não exige instituição nem nome exclusivos; a unicidade de fatura é somente `(account_id, competence_month)`. `app/services/money/accounts.py:47` também não impede cartões diferentes da mesma instituição.

Correção sugerida: distinguir colisões com o nome do cartão e a identificação da fatura, garantindo nomes únicos também quando os nomes cadastrados coincidem. Acrescentar ao e2e duas contas da mesma instituição, com axe na página inteira e verificação dos nomes. Hoje o teste usa Nubank e Inter, evitando a colisão por construção.

### Médio — o preparo centralizado pode terminar no servidor e continuar preso na tela por seis minutos

Locais: `frontend/src/views/Semana/Rascunho.tsx:24–45` e `frontend/src/views/Mes/Fechamento/index.tsx:89–94`.

Cenário: mês pronto, fatura pendente, usuário aciona o único “Preparar agora”. A invalidação inicial consulta a fatura antes de a geração acabar e recebe `pending: true, busy: false`. Se a execução começar e terminar entre consultas de três segundos, nenhuma consulta observa `busy: true`. A partir daí somente a consulta do mês tem polling, pois `preparing` é estado local de cada instância; as consultas da fatura não têm intervalo enquanto `busy` é falso.

O mês continua pronto, mas `others.length` fica positivo com a pendência antiga do cache. A primeira condição de conclusão exige `!others.length`; a segunda exige ter observado `busy`. Nenhuma é satisfeita. A invalidação que atualizaria a fatura está dentro dessa própria condição de conclusão. Sem um refetch incidental, a tela fica em “Preparando a revisão…” até o timeout e mostra erro apesar da fatura já preparada. O timeout também não invalida as faturas.

Isso é uma falha deduzida do fluxo de consultas, não uma reprodução adicional em navegador. O próprio relatório de implementação registra a limitação, mas a centralização introduz esse caminho para o caso normal “mês pronto + só fatura pendente”. O lock de `busy` é transitório (`app/services/reviews/inbox.py:288`), portanto não existe garantia de que o polling o observe.

Correção sugerida: enquanto o preparo global estiver ativo, atualizar também as revisões das faturas e decidir a conclusão com os estados atuais, sem depender exclusivamente de observar o lock. Testar o preparo completo com mês pronto ou usado e fatura que passa de pendente a pronta sem retornar `busy: true`.

## Conferência da crítica original

| Item | Resultado |
| --- | --- |
| A1 — identificação nos avisos e um só preparo | Rótulo aparece no aviso e após descartar; há um único botão nos cenários cobertos. Restam os casos acima de identificação e conclusão do preparo. |
| A2 — nomes acessíveis únicos | Parcial: distingue mês, Nubank e Inter, mas falha com cartões da mesma instituição. |
| M1 — hierarquia do rótulo | Resolvido no código: o nome entra no título do rascunho pronto; o aviso tem rótulo próprio com peso médio. |
| M2 — comentário antes do fato e excesso de peso | Resolvido no código: linha da fatura precede seu rascunho; espaçamento, padding e título são menores; a linha não é repetida no apoio. |
| M3 — cobertura de estados e temas | Ampliada com mês e duas faturas, Dia/Noite, desktop/celular, axe completo, descarte e foco. Parcial para a aceitação final: faltam colisões de nomes e a conclusão do preparo centralizado. |

## Regressão mensal e semanal e validação

- `npm run build`: passou; apenas aviso de tamanho do bundle.
- `TOMORROW_PATH_E2E_PORT=8805 npx playwright test e2e/mes.spec.ts e2e/reviews.spec.ts`: **56 passed (59.6s)**, desktop e celular, com build atual.
- Os testes mantêm uso por toque, descarte e foco, edição mensal persistida, bloqueio durante salvamento, uso semanal e preservação de texto longo. Não encontrei regressão nesses fluxos exercitados.
- O teste de preparo novo em `mes.spec.ts:285` só confirma um POST e termina em `prepared === 1`; seus mocks nunca passam a fatura pendente para pronta. Ele não comprova atualização das faturas nem saída do estado de preparo. O teste de polling em `reviews.spec.ts:177` é semanal, sem `others`, e retorna `busy: true`, portanto não cobre o achado médio.
- Não executei outros e2e nem o gate completo. Os dois achados acima vêm de inspeção do código e das restrições do modelo; os 56 testes existentes passam sem exercitá-los.
- Worktree permaneceu sem alterações rastreadas. O teardown removeu o diretório temporário `tmp/e2e-*`; nenhum Docker foi usado. Apenas este relatório foi escrito fora da worktree revisada.

Para aprovação, resolver os dois achados e acrescentar cobertura que falhe nos cenários descritos.
