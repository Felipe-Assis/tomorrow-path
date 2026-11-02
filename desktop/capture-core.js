// Regras da captura rápida sem Electron, para testar com node --test.
const { randomUUID } = require("node:crypto");

// Mesmo limite de app/services/time/tasks.py.
const TITLE_MAX = 500;
const TIME_ZONE = "America/Sao_Paulo";

// O app inteiro conta o dia em Brasília, não no fuso do Windows.
function localDay(date = new Date()) {
  return new Intl.DateTimeFormat("en-CA", {
    timeZone: TIME_ZONE,
    year: "numeric",
    month: "2-digit",
    day: "2-digit",
  }).format(date);
}

function validateTitle(title) {
  if (typeof title !== "string" || !title.trim()) return { ok: false, message: "Escreva um título." };
  if (title.trim().length > TITLE_MAX) {
    return { ok: false, message: `O título passa de ${TITLE_MAX} caracteres.` };
  }
  return { ok: true, title: title.trim() };
}

// O client_id só muda depois de um sucesso: reenviar após falha de rede não cria tarefa duplicada.
function createCapture({ newId = randomUUID, now = () => new Date() } = {}) {
  let clientId = newId();
  let sending = false;
  return {
    begin(title) {
      if (sending) return { ok: false, busy: true, message: "Enviando…" };
      const checked = validateTitle(title);
      if (!checked.ok) return checked;
      sending = true;
      return { ok: true, request: { client_id: clientId, title: checked.title, planned_on: localDay(now()) } };
    },
    succeed() {
      sending = false;
      clientId = newId();
    },
    fail() {
      sending = false;
    },
  };
}

module.exports = { TITLE_MAX, TIME_ZONE, localDay, validateTitle, createCapture };
