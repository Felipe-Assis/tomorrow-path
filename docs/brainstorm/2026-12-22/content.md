# Content Room: estúdio visual

**Posição:** fazer primeiro **Artes**. A hipótese funcionou no protótipo: a imagem fica no fundo e o app desenha título, marca e áreas seguras por cima. Corrigir uma palavra não custa nada e o conjunto sai pronto mesmo sem IA.

## O que já existe e onde se esconde

| Recurso | Onde está | O que falta |
|---|---|---|
| Estudo visual (1 imagem por trecho) | `frontend/src/VisualStudy.tsx`, `app/assistant_visual.py`. É o último botão da peça: a 1.929 px do topo em 1366 e a 3.140 px em 390 | A imagem some ao fechar. Não há título, marca nem conjunto |
| Títulos e miniaturas | `Variants.tsx`, dentro de Pacote do YouTube, numa seção fechada | Guarda só o **nome** do arquivo. A imagem precisa ser escolhida de novo a cada abertura |
| Quadro e guias de corte e texto | `Storyboard.tsx`, fechado em cada plano | Também guarda só o nome. Não tem 4:5 |
| Carrossel | `Storyboard.tsx`, fechado no fim da peça | Exporta `.txt`, não imagem |
| Tom, oferta e chamada | `campaigns` (`app/domain_campaigns.py`) | Não chegam à peça |
| Social Room | `transfer.ts`, contrato `room-draft/1` | Só título e texto, sem anexos |

**O buraco principal é de guarda.** Nenhuma imagem fica na sala e não existe kit de marca.

## Ideias divergentes

1. **Artes:** cinco formatos prontos a partir da peça, em três direções.
2. **Quadro certo:** a sala acha os quadros nítidos do vídeo para virar capa.
3. **Parede da campanha:** as artes penduradas por canal. Moldura vazia mostra o que falta.
4. **Teste do relance:** a capa aparece por um segundo e some. "O que você leu?"
5. **Capa primeiro:** começar pela miniatura e pelo título. O roteiro nasce para cumprir a promessa.
6. **Roteiro desenhado:** uma só imagem em grade vira o rascunho de até nove planos.
7. **Série com cara de série:** travar a composição e trocar só número, título e foto.
8. **Frase que vira cartão:** marcar uma fala do roteiro e receber o cartão de citação.
9. **Story que se mexe:** animar as camadas e gravar em WebM com o que `recordCut.ts` já faz.
10. **Marca a partir do logo:** tirar as cores do arquivo, sem IA.
11. **Já fiz essa capa?** avisar quando título e cores repetem uma peça antiga.
12. **Mapa de temas:** grafo de peças ligadas por assunto.

## As três escolhidas

### 1. Artes (G, em três entregas)
- **Problema:** com o vídeo pronto, a pessoa abre outro programa e refaz a mesma arte cinco vezes.
- **Em uma frase:** abre Artes, escolhe entre três conjuntos prontos, ajusta o título e baixa tudo.
- **Entrada:** primeiro botão da peça, a 1 clique. Depois, uma faixa com as artes no próprio editor. O Estudo visual vira a opção Gerar.
- **Dados que já existem:** título, texto público, falas, cartões, chamada da campanha, variantes. **Novos:** kit de marca, receita das camadas (JSON) e arquivos de imagem.
- **Sem IA:** completo, com quadro do vídeo, foto do PC ou padrão nas cores da marca. Título sai do que vem depois dos dois-pontos ou da primeira fala. Contraste e tamanho da letra no celular são contas locais.
- **Com IA:** só o fundo. Duas imagens (deitada e em pé) cobrem os cinco formatos por **cerca de US$ 0,06** em qualidade média (2 × 0,028 mais o texto, tabela do relatório `openai/` de 22/12/2026). Legenda e títulos curtos podem usar o assistente de texto atual.
- **Vazio e volume:** só com título já há três conjuntos. Com 8 peças, nada muda. Com 2.000, a arte só é desenhada ao abrir.
- **Risco:** migração do banco e crescimento da cópia de segurança. O PNG original da IA pode ter até 8 MB; fotos entram reduzidas. Mostrar o espaço usado e deixar apagar.
- **Não fazer:** editor livre com camadas soltas, texto desenhado pela IA, rosto de pessoa real, marca alheia, publicar.

| Entrega | Conteúdo | Esforço |
|---|---|---|
| 1a | Direções, cinco formatos, fonte arquivo e padrão, baixar conjunto. Kit e receita salvos | M, com migração (revisão High) |
| 1b | Quadro do vídeo, versões A e B ligadas a `Variants`, prévia no celular | M |
| 1c | Fundo por IA guardado e reutilizado, custo antes do envio | M |

### 2. Quadro certo (M)
- **Problema:** a melhor imagem costuma já estar gravada, mas achar o quadro exige pausar o vídeo dezenas de vezes.
- **Em uma frase:** abre o vídeo e escolhe entre seis quadros nítidos e diferentes.
- **Entrada:** botão Vídeo em Artes e, em Montagem, "Usar como miniatura".
- **Dados:** nome, hash, duração e cortes já estão em `media_revisions`. O arquivo não fica na sala e precisa ser aberto de novo; o quadro escolhido passa a ficar.
- **Sem IA:** nitidez, luz e diferença entre quadros, calculadas no navegador. **Com IA:** não usar. O quadro pode mostrar pessoas e não deve sair do PC.
- **Vazio e volume:** sem vídeo, o botão fica inativo e explica. Vídeo longo é lido por amostra, com cancelar.
- **Risco:** formatos que o navegador não abre e lentidão ao saltar no tempo. **Não fazer:** prometer "o quadro que rende mais cliques".

### 3. Parede da campanha (M, depois da 1)
- **Problema:** Jana descobre tarde que falta o story e que as artes não parecem da mesma campanha.
- **Em uma frase:** olha a parede, clica na moldura vazia e cria a arte que falta.
- **Entrada:** Agenda, em botão próprio ao lado de Campanhas e entregas.
- **Dados:** `deliveries`, canal e `missingDeliveries` já existem. As artes vêm da ideia 1.
- **Sem IA:** completo. **Com IA:** nada.
- **Vazio e volume:** sem campanha, mostra as peças recentes. Com 2.000, uma campanha por vez. Tem lista equivalente por canal, com o motivo da falta.
- **Risco:** confundir arte pronta com publicação. **Não fazer:** nota de "consistência" nem painel de números.

## Descartadas ou adiadas
- **Mapa de temas:** não leva a uma decisão melhor que a busca atual. Com 300 peças vira novelo.
- **Já fiz essa capa?** só faz sentido depois de haver artes guardadas.
- **Roteiro desenhado:** a grade mistura cenas e a pessoa pagaria para refazer. Testar antes de prometer.
- **Capa primeiro e série:** boas, mas são modos de usar Artes.
- **Relance, citação, story animado e cores do logo:** não resolvem o conjunto. Relance é a primeira da fila depois da 1b.

## Decisões técnicas a levar para a implementação
- **Canvas, não SVG,** como `recordCut.ts` já faz para o vídeo. Sem biblioteca nova. A mesma função desenha a prévia e o PNG. No protótipo, três conjuntos levaram 18 ms e nove PNGs, 0,23 s, com ilustrações simples em Chromium sem janela.
- **Tempo do envio:** hoje a conexão desiste em 25 s (`app/assistant_audio.py:129`) e a consulta pode ter sido cobrada. Corrigir antes da 1c.
- **Origem da imagem:** o PNG composto no canvas não leva o registro C2PA. Guardar o original intacto e escrever "Fundo gerado com IA" na legenda.
- **Social Room:** manter `room-draft/1` com texto e baixar as artes à parte. Anexos pedem outro contrato, conferido nas duas salas.
- **Áreas seguras:** as medidas do story e da miniatura no protótipo são referência minha. Conferir na documentação das redes antes de publicar a função.

**Para Felipe decidir:** um kit de marca para a sala toda (minha recomendação para começar) ou um por campanha.
