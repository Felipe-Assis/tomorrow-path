# Brief I1 — Iconografia do TomorrowPath

Leia antes: `docs/orquestracao/contexto-comum.md`, `docs/brand/01-decisao-de-direcao.md`,
`docs/brand/03-identidade-visual.md` (seção de iconografia e regras de traço; o arquivo está sendo
atualizado por outro worker para o nome TomorrowPath), `design-system/tomorrow-path/tokens.css`,
`ui-kit.html` (grade de ícones atual) e `docs/brand/02-voz-e-tom.md` (glossário: os nomes dos
conceitos).

## Saídas (só estes caminhos)

- `assets/icons/` com um SVG por ícone (`nome-em-minusculas.svg`, `viewBox="0 0 24 24"`,
  `fill="none"`, `stroke="currentColor"`, sem cor fixa, sem `<style>`)
- `assets/icons/catalogo.html`: página autocontida mostrando todos os ícones em 16, 20, 24 e 32 px,
  nos temas Dia e Noite (usando `../../design-system/tomorrow-path/tokens.css` por caminho
  relativo), com o nome e o uso de cada um
- `assets/icons/catalogo.png` (captura do catálogo)
- `docs/brand/07-iconografia.md`: regras (grade, traço, cantos, terminações, área óptica),
  quando usar Lucide e quando usar um ícone próprio, a lista com o significado de cada ícone, e
  ícones que **não** devem existir (ex.: cifrão verde)

## O que desenhar

Um conjunto próprio, coerente com o símbolo e com o traço da Lucide (24 px, traço 2 px, pontas e
juntas arredondadas), para os conceitos que a Lucide não cobre bem ou que são da marca:

- rituais: Hoje (sol baixo no horizonte), Semana, Mês (folha do mês), Ano (almanaque),
  Encerramento do dia;
- áreas: Dinheiro, Tempo, Metas (caminho com marco), Salas (porta em arco);
- dinheiro: fatura, parcela, transferência entre contas, estorno, compra internacional (moeda),
  importar arquivo, regra de categoria, limite;
- tempo e metas: capacidade/folga, hábito, força do hábito, pausar, desistir sem culpa, marco,
  ritmo, "ver se cabe";
- salas: sala aberta, sala fechada, Reading Room (livro), Gaming Room (controle);
- estados: importado, revisado, fechado, sem conexão com o PC, guardado no celular.

Pelo menos 32 ícones. Teste legibilidade a 16 px; ajuste à mão o que embolar.

## Restrições

Só as saídas acima; sem commits; sem fontes ou CSS remotos no catálogo. Temporários numa pasta
`assets/icons/tmp/` apagada no fim (se a política bloquear, pergunte ao coordenador pelo `ask`).

## Aceite observável

32+ SVGs válidos; catálogo abre servido por HTTP sem erro e sem requisição externa; captura; o
documento de regras.
