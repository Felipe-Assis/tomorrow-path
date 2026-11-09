// Lembretes do Windows sem Electron, para testar com node --test.
// O backend decide o que está devido; aqui só se escolhe o que mostrar e para onde o clique leva.

// Só rotas do próprio app: o clique nunca abre outro endereço.
function appUrl(base, route) {
  if (typeof route !== "string" || !route.startsWith("/") || route.startsWith("//")) return null;
  try {
    const url = new URL(route, base);
    return url.origin === new URL(base).origin ? url.href : null;
  } catch {
    return null;
  }
}

// Mostra no máximo um aviso por lembrete por dia: `once` guarda no disco o que já saiu.
async function showDueReminders({ fetchDue, once, notify }) {
  const res = await fetchDue();
  if (!res || res.status !== 200) return;
  let body;
  try {
    body = JSON.parse(res.body);
  } catch {
    return;
  }
  for (const item of body.reminders ?? []) {
    if (typeof item.key !== "string" || typeof item.title !== "string") continue;
    if (once(`reminder|${item.key}`)) notify(item.title, item.text ?? "", item.route);
  }
}

module.exports = { appUrl, showDueReminders };
