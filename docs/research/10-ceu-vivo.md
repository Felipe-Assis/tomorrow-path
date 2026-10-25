# 10 — Céu vivo (Hoje)

Pesquisa e protótipo da W1, iteração 3. Pedido do dono (§11 da decisão de direção): o horizonte do
Hoje muda com a hora, numa escala de cor do nascer ao pôr do sol, e com o clima.

## Resumo

- **Sol calculado no aparelho, sem API:** SunCalc 2.x (BSD-2, Meeus, ~15 s no nascer e no pôr). O
  protótipo usa uma conta própria (NOAA) que bate com a SunCalc em até 11 s.
- **Cor do céu pela altura do sol:** 8 paradas (noite, hora azul, aurora, hora dourada, dia e as da
  tarde), interpoladas em OKLab, em tokens `--ceu-*`. O céu não depende do tema Dia/Noite.
- **A linha do dia mora num chão escuro** com tinta escolhida por contraste: pior caso 5,6:1 (pede 3:1).
- **Clima: Open-Meteo** (sem chave, horário, nuvem, chuva, visibilidade; CC BY 4.0; 10 mil
  chamadas/dia). Reserva: MET Norway. CPTEC só é diário; INMET pede token e não respondeu.
- **Só a cidade sai**, pelo backend local, com cache de 60 min. Protótipo com hora, clima, cidade e
  tema; 26 capturas.

## Saídas

| Arquivo | O que é |
|---|---|
| `docs/design/ceu-vivo/hoje-ceu-vivo.html` | protótipo do Hoje com o céu calculado e o painel de controle |
| `docs/design/ceu-vivo/escala.html` | folha de referência: a escala ao longo do dia, por clima, com a tabela de contrastes medida ao vivo |
| `docs/design/ceu-vivo/ceu.js` | a conta do sol e da cor (sem dependências; roda no navegador e no Node) |
| `docs/design/ceu-vivo/ceu-tokens.css` | tokens propostos `--ceu-*`, `--colina-*`, `--clima-*` para entrar no `tokens.css` |
| `docs/design/ceu-vivo/*.png` | 23 capturas do Hoje (1440 e 390, Dia e Noite) e 3 da escala |

---

## 1. Nascer, pôr, crepúsculos e altura do sol, sem API

### 1.1 Opções

| Opção | Licença | Base | Precisão declarada | Situação |
|---|---|---|---|---|
| **SunCalc 2.1.1** (JS) | BSD-2-Clause | Meeus, *Astronomical Algorithms* | nascer/pôr ~15 s; posição do sol ~0,08° (era ~0,43° na 1.x) | 2.0.0 em 18/06/2026, 2.1.1 em 05/10/2026; ESM + tipos TS. **Verificado** (GitHub, releases, registro npm) |
| Planilhas e calculadora da NOAA | domínio público (governo dos EUA) | Meeus | nascer/pôr ~1 min entre ±72° de latitude; planilhas válidas de 1901 a 2099 | a própria página diz que não é mais mantida. **Verificado** |
| `astral` 3.2 (Python) | Apache-2.0 | não informado na página | não informado | último lançamento em 05/11/2022; calcula aurora, nascer, pôr, crepúsculo e elevação. **Verificado** (PyPI) |
| Conta própria (`ceu.js`) | do projeto | equações da NOAA | ver 1.3 | só para o protótipo |

**Decisão: SunCalc 2.x no frontend.** O céu é visual, muda a cada minuto e precisa funcionar sem
rede e no celular (PWA pela tailnet); a conta é barata e fica onde a tela está. O backend não
precisa dela. A `ceu.js` existe só para o protótipo não depender de pacote; no produto, troca-se a
parte do sol pela SunCalc e fica a parte de cor.

Cuidados da SunCalc 2.x (**verificado** nas notas da 2.0.0): ângulos em graus (não radianos),
azimute medido a partir do norte, `getPosition` devolve altura **aparente** (com refração), datas
são instantes UTC e eventos que não acontecem vêm como `null`. A 2.1.0 acrescentou o argumento
`utcOffset` em `getTimes`, que fixa o dia civil da cidade.

### 1.2 Fronteiras usadas (mesmas da SunCalc)

Lidas no código da SunCalc 2.1.1 (`index.js`, tabela `times`), **verificado**:

| Altura do sol | Manhã | Tarde | Nome no app |
|---|---|---|---|
| −18° | `nightEnd` | `night` | fim da noite / noite |
| −12° | `nauticalDawn` | `nauticalDusk` | — |
| −6° | `dawn` | `dusk` | começa a clarear / escurece |
| −0,833° | `sunrise` | `sunset` | sol nasce / sol se põe |
| −0,3° | `sunriseEnd` | `sunsetStart` | — |
| +6° | `goldenHourEnd` | `goldenHour` | fim da hora dourada / começa a hora dourada |

A hora azul não vem pronta; a própria documentação sugere `addTime` com algo entre −4° e −8°.
O app não precisa: a cor é contínua pela altura (seção 2).

### 1.3 Exemplo: São Paulo, sábado 24/10/2026

Cidade configurável em **Ajustes › Rituais** (guarda nome, latitude, longitude e fuso IANA). São
Paulo é só o exemplo: −23,5505; −46,6333; `America/Sao_Paulo` (UTC−3; o Brasil não tem horário de
verão desde o Decreto 9.772/2019, **verificado**; usar o fuso IANA cobre uma eventual volta).

| Evento | SunCalc 2.1.1 | `ceu.js` |
|---|---|---|
| Fim da noite (−18°) | 04:07:33 | 04:07 |
| Começa a clarear (−6°) | 05:02:51 | 05:02 |
| Sol nasce | 05:26:07 | 05:26 |
| Fim da hora dourada (+6°) | 05:56:33 | 05:56 |
| Sol mais alto (78,1°) | 11:50:43 | 11:50 |
| Começa a hora dourada | 17:45:10 | 17:45 |
| Sol se põe | 18:15:39 | 18:15 |
| Escurece (−6°) | 18:38:58 | 18:38 |
| Noite (−18°) | 19:34:24 | 19:34 |

Rodei as duas contas no Node para São Paulo, Porto Alegre, Manaus e Recife em 20/03, 21/06, 24/10
e 21/12/2026 (**verificado**, script no scratchpad da sessão): diferença máxima de **11 s** nos
eventos e de **0,015°** na altura quando o sol está acima de 2°. Perto e abaixo do horizonte a
diferença chega a 0,5°, porque os modelos de refração diferem; para pintar o céu isso não aparece.

### 1.4 Onde a cidade entra

- O usuário digita o nome; o app geocodifica **uma vez** (Open-Meteo Geocoding:
  `https://geocoding-api.open-meteo.com/v1/search?name=São Paulo&countryCode=BR&language=pt`, devolve
  latitude, longitude e fuso; **verificado** na documentação) ou usa uma lista local de municípios.
  Depois disso o céu não usa rede.
- Sem cidade configurada: São Paulo como padrão, com aviso em Ajustes.
- Nunca GPS: a posição exata não melhora o céu (1 grau de longitude muda o nascer em 4 min; dentro
  de uma cidade, segundos).

---

## 2. Escala de cor do céu

### 2.1 Fases e paradas

O céu é função da **altura do sol** e de **manhã ou tarde** (antes ou depois do meio-dia solar).
Cada fase é uma parada com cinco cores; entre duas paradas vizinhas a cor é interpolada em OKLab
(sem o cinza sujo do RGB no meio do caminho).

| Fase (nome mostrado) | Altura do sol | Parada | Alto · meio · horizonte | O que dá o tom |
|---|---|---|---|---|
| Noite | < −10° | −14° | `#0d1726` · `#15233a` · `#22354d` | azul-noite; colinas com véu de 64% |
| Hora azul | −10° a −4° | −7° | `#1a2c4f` · `#2e4a78` · `#5a7aa6` | ardósia; estrelas somem aos poucos |
| Aurora | −4° a −0,833° | −2° | `#34507e` · `#9d93ae` · `#f0b08c` | o pêssego da Aurora sobe do horizonte |
| Hora dourada | −0,833° a +6° | +3° | `#86aac6` · `#ecd7b8` · `#f5c08e` | véu `#e59a5c` (a Aurora da marca) nas colinas |
| Dia | > +6° | +14° | `#9cc4dc` · `#cfe3ea` · `#edf3ef` | o horizonte encosta na bruma (`--bruma-100`) |
| Hora dourada (tarde) | +6° a −0,833° | +3° | `#8ea6c0` · `#f1cfa2` · `#ec9f64` | mais laranja que a da manhã |
| Ocaso | −0,833° a −4° | −2° | `#3e4677` · `#b07c98` · `#e98d6a` | rosado, mais quente que a aurora |
| Hora azul (tarde) | −4° a −10° | −7° | `#19254d` · `#33407a` · `#6a6aa2` | mais violeta que a da manhã |

Os nomes vêm das fronteiras astronômicas; as cores, das paradas. Assim o rótulo "Hora dourada"
aparece exatamente quando a SunCalc diz, e a cor muda sem degrau.

A faixa do dia inteiro, nos quatro climas, está em `docs/design/ceu-vivo/escala.png` (Dia) e
`escala-noite.png` (Noite).

### 2.2 Tokens propostos

Em `docs/design/ceu-vivo/ceu-tokens.css`, pronto para entrar na camada 3 do `tokens.css`:

- `--ceu-parada-{noite,hora-azul,aurora,dourada,dia}`: o ângulo de cada parada.
- `--ceu-<fase>-{alto,meio,baixo,veu,veu-p,brilho,brilho-p}` para as oito fases.
- `--colina-{longe,meio,perto}` e `--caminho`: as tintas da ilustração v2, antes do véu da hora.
- `--clima-{nublado,chuva,neblina}-{dessatura,escurece}` e `--nevoa`.
- `--chao-tinta-clara` (`--bruma-50`) e `--chao-tinta-escura` (`--floresta-900`): as duas tintas
  candidatas para a linha do dia.
- `--ceu-tema-escurece`: 0 no Dia, 0,1 na Noite.

**O céu não depende do tema da interface.** Às 21:00 o céu é noite no tema Dia, e ao meio-dia é dia
no tema Noite. A única concessão: no tema Noite a janela escurece 10% (luminância OKLab), para um
céu de meio-dia não ofuscar uma interface escura. A fase não muda.

### 2.3 Contraste

O que precisa de contraste dentro do céu, e o que foi medido (`escala.html` mede ao vivo; o pior
caso abaixo saiu de um script com a mesma `ceu.js`, a cada 5 min das 05:00 às 23:00, em SP, Porto
Alegre, Manaus e Recife, em 21/06, 24/10 e 21/12):

| Elemento | Sobre | Regra | Pior caso medido |
|---|---|---|---|
| Linha do dia, tique do "agora", borda dos blocos | chão (colina perto + véu + clima) | 3:1 | **5,60:1** (Dia, neblina, Manaus 17:35) |
| Linha sobre o trecho "já passou" (chão + 12% da tinta) | idem | 3:1 | **4,33:1** (Dia, neblina) |
| Rótulos "nasce 05:26" e "põe 18:16" | chão | 4,5:1 | 5,60:1; o script esconde o texto se cair abaixo de 4,5 |
| Rótulo "agora 08:40" | placa `--surface` | 4,5:1 | 6,81:1 (Dia, `--aurora-text`) e 8,67:1 (Noite) |
| Nome dentro do bloco | bloco (superfície 90% + chão) | 4,5:1 | 9,5:1 (Dia) e 12,8:1 (Noite), medido nas oito paradas |
| Sol, lua, estrelas, arco do sol, nuvens, chuva | céu | nenhuma | decorativos: a posição do "agora" é dada pela linha no chão e pelo texto |

Como chegar nisso: a linha nunca fica sobre o céu. Ela mora no **chão**, a colina mais próxima,
que é sempre escura (verde-floresta tingido). A tinta é escolhida a cada atualização pela maior
razão de contraste entre `--chao-tinta-clara` e `--chao-tinta-escura`; na prática é sempre a clara,
que lembra o caminho de terra das ilustrações.

**Daltonismo e "nunca só por cor":** o céu não carrega dado. A fase está escrita no `aria-label`
do horizonte, no detalhe "Céu de hoje" (horários de nascer, pôr, horas douradas) e o clima no chip
da manchete, com ícone e texto ("Chuva · 18°").

---

## 3. Clima

Pedido explícito do dono: existe site ou API gratuita de onde puxar o clima? **Sim: Open-Meteo.**

### 3.1 Comparação (acesso em 24/10/2026)

| Serviço | Chave | Limites grátis | Termos e licença | Cobertura no Brasil | Nuvem | Chuva | Neblina / visibilidade | Temp. | Granularidade | Status |
|---|---|---|---|---|---|---|---|---|---|---|
| **Open-Meteo** | não (só no comercial) | 600/min, 5.000/h, 10.000/dia, 300.000/mês, por IP | só uso **não comercial** no grátis (uso pessoal e automação doméstica entram); dados CC BY 4.0, atribuição com link | global por modelos (ECMWF IFS, GFS, ICON...) com `best_match`; não há modelo brasileiro na lista | % total e por camada (baixa, média, alta) | mm, chuva, pancadas, probabilidade | código WMO 45/48 e `visibility` (m) | sim | horária e 15 min, 16 dias | **verificado** (docs, termos, licença e requisição real) |
| **MET Norway** (Locationforecast 2.0) | não; exige `User-Agent` com app e contato | até 20 req/s por aplicação; respeitar `Expires` e `If-Modified-Since`; coordenadas com no máximo 4 casas | CC BY 4.0 com atribuição | global (requisição real para SP: 200, 38 KB, `Expires` de 30 min) | `cloud_area_fraction` | mm/1 h e /6 h | `symbol_code` (ex.: `fog`) | sim | horária | **verificado** (termos e requisição real) |
| **CPTEC/INPE** (XML direto) | não | não informado | sem uso comercial e sem republicação sem autorização; citar "CPTEC/INPE" (aviso citado em pacote de terceiros, **não li a página oficial**) | só Brasil, por código de cidade (SP = 244) | não | só condição do dia (sigla, ex. `c` = chuva) | não | mín./máx. | **diária**, 4 a 7 dias | requisição real: `https://servicos.cptec.inpe.br/XML/cidade/244/previsao.xml` respondeu (ISO-8859-1). **Verificado** |
| **BrasilAPI** (proxy do CPTEC) | não | não informado | os do CPTEC | Brasil | não | condição do dia | não | mín./máx. | diária, 1 a 6 dias | `/api/cptec/v1/clima/previsao/244/1` respondeu; `/clima/capital` deu HTTP 500 na hora do teste. **Verificado** |
| **INMET** | token (pedido por cadastro; INMET.jl foi refeito em set/2024 para a "nova API" com token, **inferido**) | não informado | não li | estações automáticas e convencionais do Brasil | não | observado | não | observado | horária, **observação, não previsão** | `apitempo.inmet.gov.br` e `portal.inmet.gov.br` recusaram a conexão a partir desta máquina (erro 56). **Não verificado** |
| **OpenWeatherMap** | sim (cadastro) | 60/min, 1.000.000/mês (Current + 5 dias/3 h) | ODbL citada para planos pagos; grátis não detalhado | global | % | mm | `visibility` | sim | 3 h no grátis | **verificado** (página de preços) |
| **WeatherAPI.com** | sim (cadastro) | 100 mil/mês, previsão de 3 dias | uso comercial permitido; link de volta "apreciado" | global | % | mm | visibilidade | sim | horária | **verificado** (página de preços) |

**Recomendação: Open-Meteo**, com MET Norway como reserva se um dia a Open-Meteo falhar ou mudar
os termos. Motivos: não pede chave nem cadastro, tem tudo de que a camada visual precisa na mesma
resposta (nuvem por camada, chuva, visibilidade, código WMO, `is_day`), dados horários para mostrar
o clima de qualquer hora do dia sem nova chamada, e a licença é simples (CC BY 4.0). O uso do
TomorrowPath (app pessoal, sem anúncio, sem assinatura) cabe no "não comercial" dos termos; se o app
virar produto, o plano pago resolve com a mesma API (só muda o domínio `customer-` e a chave).

CPTEC e BrasilAPI ficam de fora como fonte do céu: só têm previsão **diária**, sem nuvem nem
visibilidade. Poderiam aparecer num resumo de "amanhã chove" no Hoje, mas a Open-Meteo também dá
isso. INMET é observação de estação, não previsão, e pede token.

### 3.2 Exemplos reais de requisição e resposta

**Open-Meteo** (requisição feita em 24/10/2026, 20:15 em SP):

```http
GET https://api.open-meteo.com/v1/forecast?latitude=-23.55&longitude=-46.63&current=temperature_2m,weather_code,cloud_cover,precipitation,visibility&timezone=America%2FSao_Paulo
```

```json
{"latitude":-23.514938,"longitude":-46.610504,"utc_offset_seconds":-10800,
 "timezone":"America/Sao_Paulo","elevation":737.0,
 "current":{"time":"2026-10-24T20:15","interval":900,"temperature_2m":22.2,
  "weather_code":55,"cloud_cover":100,"precipitation":0.30,"visibility":3460.00}}
```

Leitura: garoa densa (WMO 55), céu 100% coberto, 22 °C, 3,5 km de visibilidade. A grade do modelo
moveu o ponto para −23,51; −46,61: a precisão da coordenada enviada não importa.

Para o app, uma chamada por hora com o dia inteiro:

```http
GET https://api.open-meteo.com/v1/forecast?latitude=-23.55&longitude=-46.63
    &current=temperature_2m,weather_code,cloud_cover,precipitation,visibility,is_day
    &hourly=weather_code,cloud_cover,cloud_cover_low,precipitation,precipitation_probability,visibility,temperature_2m
    &forecast_days=2&timezone=America%2FSao_Paulo
```

**MET Norway** (mesmo momento; primeiro item da série, resumido):

```http
GET https://api.met.no/weatherapi/locationforecast/2.0/compact?lat=-23.55&lon=-46.63
User-Agent: TomorrowPath/0.1 (contato do dono)
```

```json
{"time":"2026-10-24T23:00:00Z","data":{"instant":{"details":{"air_temperature":22.5,
 "cloud_area_fraction":100.0,"relative_humidity":84.6}},
 "next_1_hours":{"summary":{"symbol_code":"rain"},"details":{"precipitation_amount":0.9}}}}
```

**CPTEC via BrasilAPI** (mesmo momento):

```http
GET https://brasilapi.com.br/api/cptec/v1/clima/previsao/244/1
```

```json
{"cidade":"São Paulo","estado":"SP","atualizado_em":"2026-10-24",
 "clima":[{"data":"2026-10-25","condicao":"c","condicao_desc":"Chuva","min":18,"max":25,"indice_uv":0}]}
```

### 3.3 Privacidade e cache

- **Só a cidade sai**: latitude e longitude do centro da cidade, arredondadas a 2 casas (~1 km).
  Nada de GPS, nada de identificador do usuário.
- **Quem chama é o backend local** (FastAPI no PC), não o navegador: um IP só, um cache só para o
  PC e o celular, e nenhuma requisição externa saindo do celular.
- A Open-Meteo diz que não usa cookies; IPs e coordenadas podem ficar no log do servidor e são
  apagados em **90 dias**, sem repasse a terceiros (**verificado** nos termos). Isso vai para
  Ajustes › Privacidade em uma frase.
- **Cache**: guardar a última resposta (JSON cru + hora da busca) numa tabela `clima_cache` do
  SQLite. Buscar a cada **60 min** (24 chamadas/dia, longe do limite de 10.000) e quando o app abre
  se o cache tiver mais de 60 min. A série horária responde "como está às 15:30" sem nova chamada.
- **Sem rede**: usa o cache se tiver menos de 6 h; senão, **céu só com a hora** e o chip de clima
  some. Nenhum erro na tela: o céu já é a resposta.
- **Integração opcional e desligável** em Ajustes › Integrações › Clima ("Mostrar o tempo no céu do
  Hoje"), com a atribuição: "Dados do tempo: Open-Meteo.com (CC BY 4.0)". A mesma linha vai no
  detalhe "Céu de hoje".

### 3.4 Do dado à camada visual

| Dado (Open-Meteo) | Estado do céu | Camada | Chip |
|---|---|---|---|
| WMO 0, 1 | limpo | nada | "Céu limpo · 24°" |
| WMO 2 ou `cloud_cover` 30–70% | nublado leve | 2 nuvens, dessatura pela metade | "Parcialmente nublado" |
| WMO 3 ou `cloud_cover` > 70% | nublado | 4 nuvens, dessatura 55%, sol a 45% | "Nublado" |
| WMO 45, 48, ou `visibility` < 1.000 m | neblina | 2 faixas de névoa sobre as colinas, clareia | "Neblina" |
| WMO 51–57 (garoa), 61–67, 80–82 | chuva | teto de nuvem, nuvens escuras, traços finos a 40% | "Garoa" ou "Chuva" |
| WMO 95–99 | chuva | igual à chuva (sem raio piscando) | "Trovoada" |
| WMO 71–77, 85–86 (neve) | nublado | igual ao nublado | o nome do código |

O protótipo mostra os quatro estados pedidos (limpo, nublado, chuva, neblina); "nublado leve" e
"trovoada" são proposta para o produto.

Regras para não poluir:

1. O clima só **tira** cor e luz do céu (OKLab: dessatura e escurece); nunca acrescenta cor nova.
2. Nuvens e névoa são recortes planos, no estilo das ilustrações v2; no máximo quatro nuvens.
3. Chuva: poucos traços finos (4 por bloco de 72 × 48), 40% de opacidade, só sobre céu e colinas; o
   chão com a linha do dia fica limpo.
4. Movimento (nuvem deriva em 90 s, chuva cai devagar) só com `prefers-reduced-motion:
   no-preference`, e pausado com a aba oculta.
5. O clima de agora mora no chip da manchete; a camada visual só confirma.

---

## 4. Arquitetura da imagem

O PNG do céu sai. A janela do Hoje vira camadas, de trás para a frente:

```
┌ .hero (janela, cantos 12 px) ─────────────────────────────────────────┐
│ 1 ar        CSS: linear-gradient(alto, meio, baixo) + halo radial do sol│
│ 2 estrelas  SVG, opacidade pela altura do sol (só céu limpo)            │
│ 3 astro     arco pontilhado do sol no dia (SVG) · sol (div) · lua       │
│ 4 paisagem  SVG 1440×360 "xMidYMax slice": nuvens, colina longe,        │
│             névoa, colina do meio, caminho, colina perto, chuva          │
│ 5 chão      div na cor da colina perto, altura = linha + bloco + folga  │
│ 6 linha     horizonte do dia: blocos, "agora", nascer/pôr, já passou    │
└────────────────────────────────────────────────────────────────────────┘
```

- **Quem pinta**: um script calcula, a cada minuto, a altura do sol, a fase, as cores (paradas +
  véu + clima + tema) e a tinta do chão, e escreve só custom properties no `.hero` (`--ceu-alto`,
  `--c-perto`, `--tinta`, `--sol-y`...). O CSS desenha. Sem canvas, sem imagem.
- **O astro é o "agora"**: na horizontal o sol fica na hora atual da linha (a mesma escala de
  05 a 23); na vertical, na altura real do sol, de 0° (atrás das colinas) até a altura máxima do dia
  (topo da janela). O arco pontilhado é o caminho do sol no dia inteiro; o sol desliza por ele.
  Abaixo do horizonte o sol se esconde atrás das colinas, sozinho.
- **O tique do "agora" fica no chão** (contraste garantido); um fio tracejado liga o tique ao sol.
- **A lua é simplificada** no protótipo (posição fixa, crescente). No produto: `getMoonPosition` e
  `getMoonIllumination` da mesma SunCalc dão altura e fase reais.
- **Responsivo**: a paisagem em SVG com `viewBox` 1440×360 e `xMidYMax slice`. Enquanto a janela
  for mais estreita que 4:1 (sempre, de 390 a 1920), a escala vertical segue a altura da janela,
  então as alturas em % (horizonte em 54%, chão por baixo) batem com o HTML; nas larguras pequenas o
  corte mostra o centro, onde está o caminho.
- **Desempenho**: uma conta por minuto (microssegundos) e uma troca de variáveis CSS. A animação de
  nuvem e chuva usa só `transform`.

### 4.1 Convivência com as ilustrações v2

- As v2 do Hoje (`hoje-ceu-{manha,tarde,noite}-*.png`) **deixam de ser usadas no Hoje** e viram
  referência de estilo: as tintas das colinas (`--colina-*`) e o creme do caminho (`--caminho`)
  foram tiradas delas, e o recorte plano das nuvens segue o mesmo traço.
- As outras v2 (Semana, Mês, Ano por estação, Metas, fechamento, estados vazios) continuam PNG. O
  Ano por estação pode, no futuro, usar o mesmo motor (a paisagem com a cor da estação), mas não é
  pedido agora.
- O arco da janela das v2 (forma de meia-lua) não foi levado ao Hoje: a janela continua retangular
  com cantos de 12 px, como na tela atual. Se o dono quiser o arco, é uma `clip-path` no `.hero`.

---

## 5. Protótipo e capturas

Abrir servido por HTTP (por exemplo `python -m http.server` na raiz do repositório):
`docs/design/ceu-vivo/hoje-ceu-vivo.html`. O painel no canto (ou no fim da página, abaixo de
1024 px) tem: hora de 05:00 a 23:00 em passos de 5 min, "Passar o dia" (18 h em 12 s), cidade, clima
e a leitura da fase, da altura do sol e do contraste da linha no momento. O tema troca pelo botão
Noite da barra lateral.

Parâmetros para capturar: `?h=18:25&clima=chuva&cidade=poa&theme=dark&painel=0&detalhe=1`.

| Momento | Fase | 1440 Dia | 1440 Noite | 390 |
|---|---|---|---|---|
| 05:00 | hora azul (sol a −6°) | `…-1440-0500-limpo.png` | | |
| 05:20 | aurora | `…-1440-0520-limpo.png` | | |
| 05:45 | hora dourada, sol nascendo | `…-1440-0545-limpo.png` | | `…-390-0545-limpo.png` |
| 06:30 | hora dourada, neblina | `…-1440-0630-neblina.png` | | `…-390-0630-neblina.png` |
| 08:40 | dia | `…-1440-0840-limpo.png` e `-painel.png` | `…-1440-0840-limpo-noite.png` | `…-390-0840-limpo.png` |
| 12:00 | dia, nublado | `…-1440-1200-nublado.png` | | `…-390-1200-nublado-noite.png` |
| 15:30 | dia, chuva | `…-1440-1530-chuva.png` | `…-1440-1530-chuva-noite.png` | `…-390-1530-chuva.png` |
| 17:50 | hora dourada da tarde | `…-1440-1750-limpo.png` | | |
| 18:25 | ocaso | `…-1440-1825-limpo.png` | `…-1440-1825-limpo-noite.png` | |
| 18:50 | hora azul da tarde | `…-1440-1850-limpo.png` | | `…-390-1850-limpo.png` |
| 21:00 | noite | `…-1440-2100-limpo.png` | `…-1440-2100-limpo-noite.png` | `…-390-2100-limpo-noite.png` |

(`…` = `docs/design/ceu-vivo/hoje-ceu-vivo`.) Todas capturadas com Playwright e movimento reduzido;
nenhum erro de console e nenhuma requisição externa.

### 5.1 Crítica do próprio resultado

Iteração registrada: a primeira versão tinha a coluna principal estreita (faltava `width: 100%`), o
rótulo "nasce" cortado na borda da janela, blocos brancos demais sobre o chão e uma chuva em traços
regulares que parecia hachura. Corrigido: largura cheia, rótulo do nascer cresce para a direita e o
do pôr para a esquerda, blocos com 10% do chão misturado, chuva com padrão irregular a 40%.

O que funciona:
- A hora se lê sem relógio: a cor do céu, a altura do sol no arco e o "já passou" no chão contam a
  mesma coisa.
- A linha do dia ficou mais firme que na v2: antes ela disputava com a ilustração; agora mora num
  chão escuro e liso.
- Noite da interface com céu de dia, e o contrário, ficam coerentes.

O que ainda falha ou fica em aberto:
- **O chão escuro pesa** no tema Dia: a faixa verde-floresta embaixo é a área mais escura da tela.
  Alternativa a testar: chão na cor da colina do meio com tinta escura (a escolha automática da
  tinta já suporta).
- **Rótulos dos blocos curtos** continuam escondidos (Caminhada, Almoço): é o assunto da X1
  (detalhe no hover, foco e toque).
- **Lua fixa**: trocar pela posição e fase reais da SunCalc.
- **O "já passou" clareia o chão** (tinta a 12%) e reduz a linha para 4,3:1 no pior caso: passa,
  mas é a menor margem da tela.
- A hachura "fora da janela pessoal" sobre o chão é pouco visível à noite; vale reavaliar junto com
  a meta de sono (R9), que define as pontas da linha.

---

## 6. Decisões propostas ao coordenador

| Tema | Proposta |
|---|---|
| Biblioteca do sol | SunCalc 2.x no frontend (BSD-2); sem conta no backend |
| Cidade | Ajustes › Rituais: nome, lat/lng do centro, fuso IANA; geocodificação uma vez; padrão São Paulo |
| Escala | 8 paradas pela altura do sol, OKLab, tokens `--ceu-*` (arquivo pronto) |
| Tema | céu independente do tema; Noite escurece a janela 10% |
| Linha do dia | mora no chão; tinta automática por contraste (≥3:1; rótulos ≥4,5:1) |
| Clima | Open-Meteo, opcional, pelo backend, cache de 60 min no SQLite, só a cidade, atribuição CC BY; reserva MET Norway |
| Ilustrações v2 do Hoje | saem da tela; ficam como referência de cor e traço |
| Fase | o céu pela hora é barato e funciona sem rede: pode entrar no MVP do Hoje. O clima entra junto com Ajustes › Integrações |

## Fontes

Todas acessadas em 24/10/2026.

- SunCalc, repositório e README: https://github.com/mourner/suncalc
- SunCalc, notas de versão (2.0.0 a 2.1.1): https://github.com/mourner/suncalc/releases
- SunCalc no registro npm (versões e datas): https://registry.npmjs.org/suncalc
- SunCalc 2.1.1, código lido (`index.js`, tabela `times`, licença): https://registry.npmjs.org/suncalc/-/suncalc-2.1.1.tgz
- Comentário do autor da SunCalc sobre a 2.0 e Meeus: https://hn.svelte.dev/item/49333824
- NOAA, detalhes da calculadora solar (precisão e validade): https://gml.noaa.gov/grad/solcalc/calcdetails.html
- astral (Python): https://pypi.org/project/astral/
- Decreto 9.772/2019 (fim do horário de verão): https://planalto.gov.br/ccivil_03/_ato2019-2022/2019/decreto/d9772.htm e https://www2.camara.leg.br/legin/fed/decret/2019/decreto-9772-25-abril-2019-788024-norma-pe.html
- Open-Meteo, documentação da API de previsão: https://open-meteo.com/en/docs
- Open-Meteo, termos (limites, uso não comercial, privacidade): https://open-meteo.com/en/terms
- Open-Meteo, licença e atribuição: https://open-meteo.com/en/licence
- Open-Meteo, geocodificação: https://open-meteo.com/en/docs/geocoding-api
- MET Norway, termos de uso: https://api.met.no/doc/TermsOfService
- MET Norway, requisição real: https://api.met.no/weatherapi/locationforecast/2.0/compact?lat=-23.55&lon=-46.63
- CPTEC/INPE, XML de previsão (requisição real): https://servicos.cptec.inpe.br/XML/cidade/244/previsao.xml
- Aviso de uso do CPTEC/INPE, citado em pacote de terceiros: https://pkg.go.dev/github.com/murilobsd/cptec
- BrasilAPI, endpoints do CPTEC (requisição real): https://brasilapi.com.br/api/cptec/v1/cidade/sao%20paulo e https://brasilapi.com.br/api/cptec/v1/clima/previsao/244/1
- INMET.jl, anúncio da nova API com token: https://discourse.julialang.org/t/ann-inmet-jl/65990
- INMET, tentativa de acesso sem sucesso: https://apitempo.inmet.gov.br/ e https://portal.inmet.gov.br/
- OpenWeatherMap, preços: https://openweathermap.org/price
- WeatherAPI.com, preços: https://www.weatherapi.com/pricing.aspx
