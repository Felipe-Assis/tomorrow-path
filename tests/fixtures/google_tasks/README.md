# Google Tasks — dados sintéticos

Escritos à mão em 29/10/2026 pela documentação pública, sem conta Google ou rede em teste.
IDs, títulos, notas e datas são fictícios.

- `tasks_open.json`: tarefa aberta com prazo civil; a nota extra permite conferir que só os campos usados são importados.
- Referências: https://developers.google.com/workspace/tasks/reference/rest/v1/tasks/list,
  https://developers.google.com/workspace/tasks/reference/rest/v1/tasklists/list e
  https://developers.google.com/workspace/tasks/reference/rest/v1/tasks.

Os demais cenários são variações pequenas montadas nos handlers de `httpx.MockTransport`.
