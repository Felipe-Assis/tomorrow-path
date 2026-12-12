// Avisos do Windows (fase 5): evento começando e fatura vencendo hoje, lidos de /api/rituals/today,
// e os lembretes de encerrar o dia, revisar a semana e fechar o mês, de /api/reminders/due.
const { Notification } = require("electron");
const fs = require("node:fs");
const path = require("node:path");
const { get, PORTS } = require("./backend");
const { localDay, localTime } = require("./capture-core");
const { markNotification, showDueReminders } = require("./reminders-core");

const POLL_MS = 60_000;
const EVENT_LEAD_MS = 10 * 60_000;

function startNotifier({ stateFile, onClick }) {
  // O que já foi avisado fica no disco, para reabrir o app não repetir o aviso do dia.
  let state = { day: "", sent: [] };
  try {
    const saved = JSON.parse(fs.readFileSync(stateFile, "utf8"));
    if (Array.isArray(saved?.sent) && saved.sent.every((key) => typeof key === "string")) state = saved;
  } catch {
    // Primeira execução.
  }

  function once(key, now) {
    if (!markNotification(state, key, now)) return false;
    try {
      fs.mkdirSync(path.dirname(stateFile), { recursive: true });
      fs.writeFileSync(stateFile, JSON.stringify(state));
    } catch {
      // Sem gravar, no pior caso o aviso se repete depois de reabrir.
    }
    return true;
  }

  function notify(title, body, route) {
    const toast = new Notification({ title, body, silent: false });
    toast.on("click", () => onClick(route));
    toast.show();
  }

  async function poll() {
    await Promise.all([pollToday(), showDueReminders({ fetchDue: () => get(PORTS.pc, "/api/reminders/due", 4000), once, notify })]);
  }

  async function pollToday() {
    const res = await get(PORTS.pc, "/api/rituals/today", 4000);
    if (!res || res.status !== 200) return;
    let today;
    try {
      today = JSON.parse(res.body);
    } catch {
      return;
    }
    // A janela do aviso e a lista de enviados precisam concordar na virada do dia.
    const now = new Date();
    for (const event of today.events ?? []) {
      if (event.all_day || event.transparent) continue;
      const delta = Date.parse(event.start) - now.getTime();
      if (Number.isNaN(delta) || delta < 0 || delta > EVENT_LEAD_MS) continue;
      if (once(`event|${event.start}|${event.title}`, now)) {
        const hour = localTime(new Date(event.start));
        notify(event.title, `Começa às ${hour}.`);
      }
    }
    for (const invoice of today.invoices ?? []) {
      const open = ["em_aberto", "parcial", "desconhecido"].includes(invoice.payment_status);
      if (invoice.due_on !== localDay(now) || !open) continue;
      if (once(`invoice|${invoice.id}`, now)) {
        notify("Fatura vence hoje", `${invoice.account_name} vence hoje.`);
      }
    }
  }

  const timer = setInterval(() => void poll(), POLL_MS);
  const first = setTimeout(() => void poll(), 5000);
  return () => { clearTimeout(first); clearInterval(timer); };
}

module.exports = { startNotifier };
