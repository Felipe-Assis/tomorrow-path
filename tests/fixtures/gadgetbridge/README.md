# Gadgetbridge sintético

Criado em 28/10/2026. Nada aqui vem de um arquivo real: as noites, os aparelhos e as durações
são inventados.

- `schema.sql`: tabelas `DEVICE`, `XIAOMI_SLEEP_TIME_SAMPLE`, `XIAOMI_SLEEP_STAGE_SAMPLE` e `XIAOMI_DAILY_SUMMARY_SAMPLE`, com as
  colunas das entidades `XiaomiSleepTimeSample` e `XiaomiSleepStageSample` do Gadgetbridge
  **0.95.1** (`GBDaoGenerator.java` da tag 0.95.1). Chave primária `(TIMESTAMP, DEVICE_ID)`,
  tempos em milissegundos. As durações são lidas como minutos (hipótese, não conferida em
  arquivo real).
- `noites.json`: as sessões, com horário local de São Paulo, e o que a leitura deve devolver.
  O aparelho 1 tem três sessões de noite e um cochilo de 1 h (fica fora). O aparelho 2 tem uma
  sessão, para o caso de mais de um aparelho.
- `tests/gadgetbridge_db.py` monta o SQLite a partir destes dois arquivos.
- `XIAOMI_DAILY_SUMMARY_SAMPLE` (X-3, 28/10/2026) traz só as colunas que a leitura usa: `TIMESTAMP`
  (hipótese, não conferida em arquivo real: meia-noite local do dia, em milissegundos), `DEVICE_ID`,
  `USER_ID`, `TIMEZONE`, `STEPS` e `HR_RESTING`. A tabela real tem mais colunas; a leitura pede
  só estas. Em `noites.json`, `metricas` tem um dia sem passos nem frequência (zero = sem medida),
  um dia de frequência zerada e o dia 26/10, que é "hoje" nos testes e fica de fora.
