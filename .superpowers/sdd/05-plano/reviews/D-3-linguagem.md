# Revisão de linguagem: docs do WP D-3

Branch revisada: `wp/D-3-docs` (worktree `tomorrow-path-wp/D-3-docs`, só leitura).
Base: `git diff main...HEAD` nos 9 arquivos de docs. Referência: `docs/brand/02-voz-e-tom.md` (§1 traços, §3 glossário, §4 microcopy, §6 regras de texto) e as regras de escrita do dono: pt-BR simples, frases curtas, sem jargão, sem marketing, sem frase genérica, nome das coisas como aparece na tela.

Escopo: só linguagem. Nenhum número, nome de arquivo, comando, decisão ou dado técnico foi alterado nas sugestões. Onde um trecho levanta dúvida de conteúdo, isso está marcado como "conferir", não como reescrita.

Linhas: `arquivo:linha` no worktree D-3, lado novo do diff.

## Achados prioritários

Estes quebram uma regra explícita do guia de voz ou criam ambiguidade real.

1. **`docs/plan/06-decisoes-pendentes.md:3`**: data em ISO na prosa ("2026-10-25", "2026-11-02"). O guia pede dd/mm/aaaa em tabela e "24 de outubro" no texto.
   - Trecho: `Atualizado em 2026-10-25 ... revisto em 2026-11-02 (WP D-3)`
   - Reescrita: `Atualizado em 25/10/2026 ... revisto em 02/11/2026 (WP D-3)`

2. **`docs/guia-do-usuario.md:48`** e **`CHANGELOG.md:10`**: "o banco" aparece como "banco de dados". Na mesma frase, "banco" também quer dizer banco de verdade. Quem lê entende errado.
   - Trecho (guia): `o banco ainda não tem conta, lançamento, tarefa, hábito nem meta`
   - Reescrita (guia): `o app ainda não tem conta, lançamento, tarefa, hábito nem meta`
   - Trecho (CHANGELOG): `O app abre nela quando o banco está vazio.`
   - Reescrita (CHANGELOG): `O app abre nela quando ainda não há dados.`

3. **`docs/guia-do-usuario.md:20`**: "Ela" depois de "IA" fica ambíguo, e "ler arquivo sem leitor" é jargão.
   - Trecho: `Ela só vai propor como ler o arquivo, nunca os números.`
   - Reescrita: `A IA só vai propor como ler o arquivo, nunca os números.`
   - Mesmo jargão em `README.md:45`, `CHANGELOG.md:28-29` e `guia-do-usuario.md:20` ("IA para ler arquivo sem leitor"). Sugestão: "IA para ler arquivo de formato desconhecido".

4. **`docs/guia-do-usuario.md:152` x `:180`**: não é de linguagem, é contradição. Na linha 152 o app "aceita `.xls`"; na 180 ".xls antigo não é lido: salve como .xlsx". Conferir qual é o certo antes de publicar. Não reescrevi.

5. **`README.md:46`**: título em inglês, sem tradução.
   - Trecho: `**Local-first:** SQLite no PC, segredos no cofre do Windows, nada de nuvem obrigatória.`
   - Reescrita: `**Dados no PC:** banco SQLite no próprio PC, segredos no cofre do Windows, nada de nuvem obrigatória.`

6. **`docs/README.md:68`**: três termos internos numa frase só.
   - Trecho: `77 pacotes de trabalho (MVP, V1 e "Depois") mais os 17 da rodada de 02/11, DAG em ondas, papéis Claude × Codex, Fase −1`
   - Reescrita: `77 pacotes de trabalho (MVP, V1 e "Depois") e os 17 da rodada de 02/11. Mostra a ordem de execução, quem faz o quê (Claude ou Codex) e a Fase −1.`

7. **`docs/README.md:99`**: "no meio do caminho" é trocadilho com a marca. O guia proíbe "caminho" fora da marca (§3, "Geral"). "worker" também é termo de ferramenta.
   - Trecho: `briefs de cada worker e as mudanças pedidas pelo dono no meio do caminho.`
   - Reescrita: `instruções de cada agente e as mudanças pedidas pelo dono durante a execução.`

8. **`docs/plan/05-plano-de-implementacao.md:11`**: mesmo problema, "caminho" em sentido figurado.
   - Trecho: `e ajustar os documentos no caminho.`
   - Reescrita: `e ajustar os documentos ao longo da execução.`

9. **`docs/guia-do-usuario.md:465`** (e `README.md`, `docs/guia-do-usuario.md:465` em outras frases): "por qualquer caminho" usado como "por qualquer jeito". Mesma regra do item 7.
   - Trecho: `Anotar por qualquer caminho atualiza o Hoje, o Encerramento, a Semana e o "Cabe / não cabe" na hora.`
   - Reescrita: `Anotar de qualquer jeito atualiza o Hoje, o Encerramento, a Semana e o "Cabe / não cabe" na hora.`

10. **`docs/guia-do-usuario.md:459-462`**: "Se a resposta se perder" é jargão de rede. Ocorre também em `CHANGELOG.md:23`.
    - Trecho: `Se a resposta se perder, repetir o mesmo texto não duplica.`
    - Reescrita: `Se a confirmação não chegar, enviar o mesmo texto de novo não duplica.`
    - CHANGELOG:23: `sem duplicar tarefa quando a resposta se perde.` → `sem duplicar tarefa quando a confirmação não chega.`

## Achados de voz e clareza

11. **`README.md:20-21`**: "fechamento com foto que não muda" é metáfora sem função.
    - Trecho: `O Mês tem calendário, importação e fechamento com foto que não muda.`
    - Reescrita: `O Mês tem calendário, importação e fechamento. Quando o mês é fechado, o app guarda uma cópia que não muda.` (conferir se a cópia é a "foto" da tela de fechamento; se sim, usar o nome que a tela dá.)

12. **`README.md:30`**: "sem sequência que zera" é quase o termo proibido "streak". O glossário pede "força" e nunca contador que zera.
    - Trecho: `hábitos sem sequência que zera`
    - Reescrita: `hábitos com força, sem contador que zera`
    - Mesmo ajuste na linha equivalente do `docs/guia-do-usuario.md` se houver (busca por "sequência" não achou outra ocorrência nova).

13. **`README.md:38-39`**: "fila offline" é inglês técnico.
    - Trecho: `e fila offline.`
    - Reescrita: `e fila para quando o PC não responde.`

14. **`README.md:48-52`**: frase de 6 linhas com lista dentro.
    - Reescrita sugerida: `Ainda não existem os leitores prontos por banco, o widget do Windows e o bot de mensagem. Também faltam passos seus para ligar o que já está pronto: as chaves da OKX, do Tiingo e do Last.fm, o projeto do Google, o Tailscale, o Gadgetbridge com o Syncthing, o login do Claude da automação e a tarefa no Agendador. Veja "Passos que dependem de você" no guia.`
    - Também: "passos seus" aqui e "passos que só você pode fazer" no guia. Escolher um.

15. **`README.md:20`**: "com plano, encerramento e volta" é lista sem verbo.
    - Reescrita: `O Hoje mostra quanto do dia sobra e tem plano, encerramento e volta (quando você fica dias sem abrir o app).`

16. **`docs/guia-do-usuario.md:7-10`**: a frase de abertura é uma lista de 6 blocos entre parênteses.
    - Reescrita: `Este guia explica o primeiro uso (Começar), o dinheiro, o tempo, o celular, o Ano, as metas, as áreas da vida, as salas e a ligação com o Claude. Os passos que só você pode fazer estão em "Passos que dependem de você".`
    - Dentro de Dinheiro, a lista (importar, carga histórica, fatura, transferências, fechar o mês, investimentos) pode ficar no lugar do "dinheiro" se o guia quiser detalhar.

17. **`docs/guia-do-usuario.md:43-44`**: "conferências ficam abertas" é formal demais para o leitor.
    - Trecho: `Até lá, algumas conferências ficam abertas: a primeira leitura real da OKX, ...`
    - Reescrita: `Até lá, faltam estas conferências com dados reais: a primeira leitura da OKX, ...`

18. **`docs/guia-do-usuario.md:53`**: "o gesto seguinte" é jargão de design.
    - Trecho: `Cada um mostra "Feito" ou "Ainda não" (ícone e texto) e o gesto seguinte.`
    - Reescrita: `Cada um mostra "Feito" ou "Ainda não" (ícone e texto) e a ação seguinte.`

19. **`docs/guia-do-usuario.md:64`**: "você leva" é ambíguo (quem leva?).
    - Trecho: `Em Começar › Carregar a planilha você leva tarefas, hábitos e metas de uma vez.`
    - Reescrita: `Em Começar › Carregar a planilha, você traz tarefas, hábitos e metas de uma vez.`

20. **`docs/guia-do-usuario.md:154-156`**: "arquivo de layout desconhecido por palpite" é difícil de ler.
    - Trecho: `O app nunca grava um arquivo de layout desconhecido por palpite.`
    - Reescrita: `O app nunca grava um arquivo cujo formato ele não reconhece, só por palpite.`

21. **`docs/guia-do-usuario.md:172-173`**: "Quem lê de verdade é o servidor" é vago.
    - Trecho: `Quem lê de verdade é o servidor; essa conversão é só para você conferir.`
    - Reescrita: `A leitura do arquivo é feita pelo app; esta prévia serve só para você conferir.`

22. **`docs/guia-do-usuario.md:199-201`**: "sobreposição" e "deduplicação" são jargão.
    - Trecho: `a tela mostra a sobreposição por mês ... ficam fora da prévia, da deduplicação e do total`
    - Reescrita: `a tela mostra quais meses já estão no app ... ficam fora da prévia, da checagem de repetidos e do total`

23. **`docs/guia-do-usuario.md:218-219`**: "mantém o botão" é confuso.
    - Trecho: `Se há diferença, o app recusa, diz quanto é e mantém o botão.`
    - Reescrita: `Se há diferença, o app não concilia e diz quanto é.`

24. **`docs/guia-do-usuario.md:225-226`**: "folha do lançamento" é termo de desenho (folha = modal). Conferir o nome que a tela usa; se não houver nome, "no detalhe do lançamento".
    - Trecho: `Em Dinheiro › Lançamentos, na folha do lançamento, ...`
    - Reescrita: `Em Dinheiro › Lançamentos, no detalhe do lançamento, ...`

25. **`docs/guia-do-usuario.md:228`**: "tira conciliar e editar" está telegráfico.
    - Trecho: `a tela diz "<Mês> está fechado" e tira conciliar e editar.`
    - Reescrita: `a tela diz "<Mês> está fechado" e não deixa conciliar nem editar.`

26. **`docs/guia-do-usuario.md:234`**: "sem o seu toque" é retórica; o resto do guia diz "sem a sua confirmação".
    - Trecho: `Nada vira transferência sem o seu toque.`
    - Reescrita: `Nada vira transferência sem a sua confirmação.`

27. **`docs/guia-do-usuario.md:240-242`**: "candidata", "pares" e "pontas" são jargão.
    - Trecho: `Com uma candidata, o botão confirma o pagamento dela. ...` / `Com 2 ou mais pares do mesmo valor, entre contas suas e com até 1 dia entre as pontas`
    - Reescrita: `Com uma fatura que bate, o botão confirma o pagamento dela. ...` / `Com 2 ou mais transferências do mesmo valor, entre contas suas e com até 1 dia entre a saída e a entrada`

28. **`docs/guia-do-usuario.md:247`**: "a lista é relida" → "a lista é atualizada".

29. **`docs/guia-do-usuario.md:354-355`**: "API simulada" é termo técnico; o leitor não sabe o que é.
    - Trecho: `foram testadas com uma API simulada.`
    - Reescrita: `foram testadas num ambiente simulado, sem a sua conta.`

30. **`docs/guia-do-usuario.md:412-413`**: "Desligar blocos de tempo para a escrita" é confuso.
    - Trecho: `Desligar blocos de tempo para a escrita.`
    - Reescrita: `Desligar blocos de tempo tira a permissão de escrita.`

31. **`docs/guia-do-usuario.md:457`**: "Se uma falhar" e "Repetir não duplica".
    - Reescrita: `Se alguma falhar, o envio para, diz quantas entraram e deixa na lista só as que faltam. Enviar de novo não duplica.`

32. **`docs/guia-do-usuario.md:516-521`** e **`docs/dev/celular.md:93`**: "Tarefa só se acrescenta" é estranho.
    - Guia: `Tarefa do celular só entra como nova.`
    - celular.md: `Tarefa do celular só entra como nova; nunca troca a do PC.`

33. **`docs/dev/celular.md:94`**: "ressuscite" é metáfora.
    - Trecho: `um registro de exclusão impede que um envio atrasado ressuscite a marca.`
    - Reescrita: `um registro de exclusão impede que um envio atrasado desfaça a exclusão.`

34. **`docs/guia-do-usuario.md:592-594`**: "cobertura" e "atrasado" (o brand pede "parou de atualizar em ...").
    - Trecho: `Se o Google estiver desligado ou atrasado, a tela diz que a cobertura está incompleta.`
    - Reescrita: `Se o Google estiver desligado ou sem atualizar, a tela diz que a conta pode estar incompleta.`

35. **`docs/guia-do-usuario.md:672`**: "A camada Agenda" usa termo de documento de desenho (§6.3 do guia de voz).
    - Trecho: `A camada Agenda ainda não tem dado`
    - Reescrita: `Na parte Agenda do Ano ainda não há dado` (conferir o nome que a tela usa.)

36. **`CHANGELOG.md:9-10`, `:11`, `:15-16`, `:21-22`, `:24`, `:25`**: a lista de novidades está cheia de substantivo empilhado e termos internos.
    - `:11` "Carga de rotina por planilha" → `Rotina por planilha: modelo .xlsx com tarefas, hábitos e metas, prévia linha a linha e opção de desfazer.` (sentence case: "tarefas, hábitos e metas" em minúscula, como no guia.)
    - `:15-16` "Carga histórica: correspondência de categorias, data de corte, aviso de linhas antes da abertura da conta e lote que entra já revisado quando tem categoria." → `Carga histórica: categorias da planilha ligadas às suas, data de corte e aviso de linhas anteriores à abertura da conta. O lote entra revisado quando a linha tem categoria.`
    - `:21-22` "Captura de tarefa coerente: uma só inserção para todas as entradas" → `Captura de tarefa unificada: todas as entradas são gravadas do mesmo jeito; título de até 500 caracteres; ...`
    - `:24` "(título mascarado)" → `(sem mostrar o título do evento)`
    - `:25` "a fila não perde item em silêncio" → `nenhum item da fila some sem aviso`

37. **`docs/plan/03-arquitetura.md:13`**: frase de ~50 palavras com três ideias.
    - Trecho: `Este documento nasceu como proposta (24/10/2026) e foi atualizado em 02/11/2026 (WP D-3) com o que existe: onde uma linha diz "Ainda não existe", vale o texto da própria linha; o resto descreve o desenho, que o código seguiu com os ajustes registrados em 06-decisoes-pendentes.md e nos ADRs.`
    - Reescrita: `Este documento nasceu como proposta em 24/10/2026. Em 02/11/2026 (WP D-3) ele ganhou o que já existe. Onde uma linha diz "Ainda não existe", vale essa linha. O resto descreve o desenho; o código seguiu com os ajustes de 06-decisoes-pendentes.md e dos ADRs.`

38. **`docs/plan/01-product-brief.md:124-127`**: "Ainda não:" é fragmento.
    - Reescrita: `Ainda não existem os perfis prontos por banco (F-12) nem o PDF da fatura (F-13); eles esperam os arquivos do passo T-1.`

39. **`docs/plan/01-product-brief.md:138`** (F-03): jargão denso ("PWA", "loopback", "tailnet", "identidade do Serve validada").
    - Trecho: `PWA instalável servida por Tailscale Serve (HTTPS na tailnet, app continua preso ao loopback), com identidade do Serve validada`
    - Reescrita: `App instalável no celular, servido pelo Tailscale (HTTPS só na sua rede privada; no PC, o app continua acessível só pelo próprio computador), com a identidade do Tailscale conferida`
    - Os detalhes técnicos podem ficar em `docs/dev/celular.md`, que já os tem.

40. **`docs/plan/01-product-brief.md:147`** (F-21): "uma só inserção" é termo de banco de dados.
    - Trecho: `Hoje há uma só inserção para todas as entradas`
    - Reescrita: `Hoje todas as entradas usam a mesma gravação`

41. **`docs/plan/06-decisoes-pendentes.md:127`**: "Arquivo de layout desconhecido" → `Arquivo com formato desconhecido nunca é gravado por palpite.`

42. **`docs/plan/06-decisoes-pendentes.md:132`**: "cache" é termo técnico; o glossário pede "última consulta" ou "agenda guardada".
    - Trecho: `o Cabe usa o cache da agenda com a mesma capacidade do Hoje.`
    - Reescrita: `o Cabe usa a agenda guardada, com a mesma conta de tempo livre do Hoje.`

43. **`docs/dev/celular.md:3`**: "checagem de identidade e rotas do Serve" é denso.
    - Reescrita: `O WP 1.11 trouxe o manifesto, os ícones, o service worker e a conferência de identidade e de rotas do Tailscale Serve.`
    - Jargão técnico aceitável em doc de desenvolvedor; a mudança é só de clareza.

## Achados menores (opcionais)

- **`docs/guia-do-usuario.md:18-22`**: a tabela "O que ainda não existe" usa códigos internos ("WP 1.4", "ADR-13", "passo P-T", "T-1") que o dono conhece, mas o leitor do guia não. Se o guia for só para o uso, troque por "veja o plano" ou remova o código. Se o guia também é para o dono, pode ficar.
- **Nomes de passo do plano**: o guia usa "passo T-1", "P-T", "passo P-G"; o plano usa os mesmos. Consistente, sem ação.
- **Uso de "dono" em terceira pessoa** no `README.md` e no `docs/README.md`: a regra não proíbe, mas o guia de voz pede "você" com moderação. Pode ficar.

## Não encontrei problema em

- Títulos e rótulos entre aspas com o texto exato da tela (`"Para conferir"`, `"Confirmar as N de alta confiança"`, `"A tarefa fica guardada neste celular e vai para o PC quando a conexão voltar."`). Batem com o §2 e §4 do guia de voz.
- Sinal "−" (U+2212) e valores em reais: não há casos fora do padrão nas linhas novas.
- Frase de marca: nenhuma ocorrência de "Trace your path." fora dos lugares permitidos (a ocorrência em `06-decisoes-pendentes.md:15` é de decisão, não de tela).
- Pontuação: nenhum ponto de exclamação nem emoji nas linhas novas.

## Como ler a lista

- Os itens 1 a 10 são os que eu corrigiria antes de publicar.
- Os itens 11 a 43 são melhorias de clareza ou de regra do guia; a ordem é por importância.
- O item 4 não é de linguagem: é uma contradição de fato, e pede conferência com o código antes de mudar.
- Nenhum arquivo do worktree D-3 foi alterado.
