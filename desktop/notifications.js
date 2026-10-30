// Avisos do Windows (fase 5): evento começando e fatura vencendo hoje, lidos de /api/rituals/today.
const { Notification } = require("electron");
const fs = require("node:fs");
const path = require("node:path");
const { get, PORTS } = require("./backend");

const POLL_MS = 60_000;
const EVENT_LEAD_MS = 10 * 60_000;

function localDay(date = new Date()) {
  const pad = (n) => String(n).padStart(2, "0");
  return `${date.getFullYear()}-${pad(date.getMonth() + 1)}-${pad(date.getDate())}`;
}

function startNotifier({ stateFile, onClick }) {
  // O que já foi avisado fica no disco, para reabrir o app não repetir o aviso do dia.
  let state = { day: "", sent: [] };
  try {
    state = JSON.parse(fs.readFileSync(stateFile, "utf8"));
  } catch {
    // Primeira execução.
  }

  function once(key) {
    const today = localDay();
    if (state.day !== today) state = { day: today, sent: [] };
    if (state.sent.includes(key)) return false;
    state.sent.push(key);
    try {
      fs.mkdirSync(path.dirname(stateFile), { recursive: true });
      fs.writeFileSync(stateFile, JSON.stringify(state));
    } catch {
      // Sem gravar, no pior caso o aviso se repete depois de reabrir.
    }
    return true;
  }

  function notify(title, body) {
    const toast = new Notification({ title, body, silent: false });
    toast.on("click", onClick);
    toast.show();
  }

  async function poll() {
    const res = await get(PORTS.pc, "/api/rituals/today", 4000);
    if (!res || res.status !== 200) return;
    let today;
    try {
      today = JSON.parse(res.body);
    } catch {
      return;
    }
    const now = Date.now();
    for (const event of today.events ?? []) {
      if (event.all_day || event.transparent) continue;
      const delta = Date.parse(event.start) - now;
      if (Number.isNaN(delta) || delta < 0 || delta > EVENT_LEAD_MS) continue;
      if (once(`event|${event.start}|${event.title}`)) {
        const hour = new Date(event.start).toLocaleTimeString("pt-BR", { hour: "2-digit", minute: "2-digit" });
        notify(event.title, `Começa às ${hour}.`);
      }
    }
    for (const invoice of today.invoices ?? []) {
      const open = ["em_aberto", "parcial", "desconhecido"].includes(invoice.payment_status);
      if (invoice.due_on !== localDay() || !open) continue;
      if (once(`invoice|${invoice.id}`)) {
        notify("Fatura vence hoje", `${invoice.account_name} vence hoje.`);
      }
    }
  }

  const timer = setInterval(() => void poll(), POLL_MS);
  setTimeout(() => void poll(), 5000);
  return () => clearInterval(timer);
}

module.exports = { startNotifier, localDay };
