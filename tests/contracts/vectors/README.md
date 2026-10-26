# Vetores do contrato de sala v1

Casos de teste do schema `docs/contracts/hub-summary-v1.schema.json` (WP 3.4, 26/10/2026).
Cada arquivo tem a forma `{descricao, fonte, produtor, hub, payload}`:

- `produtor`: o que o schema estrito diz (`additionalProperties: false`). É assim que cada sala
  testa a própria resposta de `GET /api/hub/summary` (04 §3.8).
- `hub`: o que o TomorrowPath diz depois de ignorar campos que não conhece (04 §3.2, §3.5:
  Pydantic com `extra="ignore"`). Campo extra é rejeitado por quem produz e ignorado pelo hub.
- `payload`: a resposta, derivada dos exemplos `docs/contracts/examples/{reading,gaming}.json`
  com uma única alteração por caso. Valores fictícios, do apêndice do brief.

Os dois casos válidos de referência são os próprios exemplos, não repetidos aqui. O caso
`big_65k` de 04 §3.8 é gerado no teste (`tests/contracts/test_hub_summary_v1.py`) para não guardar
65 KiB no repositório. Os casos de transporte (`endpoint_404`, `redirect_302`, `html_200`) são do
cliente do hub (WP 3.5), não do corpo.

Para rodar: `python tests/contracts/test_hub_summary_v1.py` ou `pytest tests/contracts -q`
(precisa de `jsonschema`, Draft 2020-12).

| Vetor | Produtor | Hub | O que testa | Fonte |
|---|---|---|---|---|
| `version_2` | rejeitado | rejeitado | schema_version 2: o hub só aceita {1} e mostra 'sala com versão incompatível'. | 04 §3.2, §3.6, §3.7; aceite do WP 3.4 |
| `measure_without_quality` | rejeitado | rejeitado | Medida do ano sem `quality`: toda medida diz se é measured, estimated ou unknown. | 04 §3.2 (measure.required); 02; ADR-07; aceite do WP 3.4 |
| `root_notes` | rejeitado | aceito | Notas pessoais na raiz: fora do contrato. A sala não pode mandar; o hub ignora. | 04 §3.1 (fora do contrato), §3.2; aceite do WP 3.4 |
| `item_disk_path` | rejeitado | aceito | Caminho de disco num item: fora do contrato. `path` é relativo à sala, nunca ao disco. | 04 §3.1 (fora do contrato), §3.2; aceite do WP 3.4 |
| `item_price_paid` | rejeitado | aceito | Preço pago num jogo: fora do contrato. O gasto real vem do cartão, não da sala. | 04 §3.1 (fora do contrato); 02 'Quem é dono de quê'; ADR-07; aceite do WP 3.4 |
| `item_cover` | rejeitado | aceito | Capa num item: fora da v1 (exige proxy de arquivo no hub). Fica para uma v2, se fizer falta. | 04 §3.2 (decisões), §6 item 7; aceite do WP 3.4 |
| `reading_without_reader` | rejeitado | rejeitado | Reading Room sem leitor: o número precisa dizer de quem é. | 04 §3.2 (allOf room/reader) |
| `gaming_with_reader` | rejeitado | rejeitado | Gaming Room com leitor: a sala de jogos não tem leitor; `reader` é null. | 04 §3.2 (allOf room/reader) |
| `unknown_with_zero` | rejeitado | rejeitado | Medida `unknown` com valor 0: zero só aparece quando foi apurado. Desconhecido é null. | 04 §3.2 (measure.allOf); 02; ADR-07 |
| `measured_without_value` | rejeitado | rejeitado | Medida `measured` sem valor: quem mediu tem o número. | 04 §3.2 (measure.allOf) |
| `path_absolute` | rejeitado | rejeitado | `path` absoluto com esquema: o hub monta o link com o host da allowlist; a sala não escolhe o destino. | 04 §3.2 (now_item.path, decisões) |
| `path_double_slash` | rejeitado | rejeitado | `path` começando com `//`: viraria URL com outro host. | 04 §3.2 (now_item.path, decisões) |
| `fraction_62` | rejeitado | rejeitado | Fração 62 em vez de 0,62: fração fica entre 0 e 1. | 04 §3.2 (measure.allOf unit fraction, decisões) |
| `minutes_fractional` | rejeitado | rejeitado | Minutos fracionados: minutos, páginas e contagens são inteiros. | 04 §3.2 (measure.allOf count/minutes/pages) |
| `generated_at_offset` | rejeitado | rejeitado | `generated_at` com offset em vez de Z: sempre UTC, para comparar com o `fetched_at` do hub. | 04 §3.2 ($defs.utc_datetime, decisões); 02 |
| `extra_field` | rejeitado | aceito | Campo opcional novo na raiz: a sala só manda depois que o schema publicado o tiver; o hub ignora. | 04 §3.2 (additionalProperties), §3.7, §3.8 (`extra_field.json`) |
| `now_9_items` | rejeitado | rejeitado | `now` com 9 itens: o máximo é 8; o excedente vai em `now_total` ('e mais 3'). | 04 §3.2 (now.maxItems, decisões) |
| `unknown_key` | aceito | aceito | Chave de medida fora da lista fechada: o schema aceita a forma; o hub ignora a medida que não conhece. | 04 §3.2 (chaves de medida), §3.8 (`unknown_key.json`) |
| `reading_empty` | aceito | aceito | Reading Room vazio: listas vazias, zeros apurados e `unknown` onde a sala não mede. | 04 §3.8 (sala vazia, leitor sem livros) |
| `gaming_empty` | aceito | aceito | Gaming Room sem sessões no ano: zero continua `measured` só se o tracker cobria o ano. | 04 §3.4 (medidas do ano), §3.8 (ano sem sessões) |
