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

function localTime(date) {
  return date.toLocaleTimeString("pt-BR", { timeZone: TIME_ZONE, hour: "2-digit", minute: "2-digit" });
}

function validateTitle(title) {
  if (typeof title !== "string" || !title.trim()) return { ok: false, message: "Escreva um título." };
  if (title.trim().length > TITLE_MAX) {
    return { ok: false, message: `O título passa de ${TITLE_MAX} caracteres.` };
  }
  return { ok: true, title: title.trim() };
}

// Uma instância por janela de captura. O pedido que ficou sem resposta definitiva é guardado inteiro:
// repetir o mesmo texto reenvia exatamente ele (mesmo client_id, mesmo dia), então o servidor devolve a
// tarefa já gravada em vez de criar outra. Texto diferente é um pedido novo, com outro client_id.
function createCapture({ newId = randomUUID, now = () => new Date() } = {}) {
  let clientId = newId();
  let sending = false;
  let unsure = null; // { request, uncertain }: último pedido que falhou
  let current = null;
  let earlier = []; // títulos de pedidos anteriores que podem ter sido gravados
  return {
    begin(title) {
      if (sending) return { ok: false, busy: true, message: "Enviando…" };
      const checked = validateTitle(title);
      if (!checked.ok) return checked;
      if (unsure && unsure.request.title === checked.title) {
        current = unsure.request;
      } else {
        if (unsure) {
          if (unsure.uncertain) earlier.push(unsure.request.title);
          clientId = newId();
        }
        current = { client_id: clientId, title: checked.title, planned_on: localDay(now()) };
      }
      unsure = null;
      sending = true;
      return { ok: true, request: current, earlier: [...earlier] };
    },
    succeed() {
      const maybeSaved = earlier;
      sending = false;
      unsure = null;
      earlier = [];
      clientId = newId();
      return { earlier: maybeSaved };
    },
    // uncertain: o servidor pode ter gravado (sem resposta ou erro 5xx).
    fail({ uncertain = true } = {}) {
      sending = false;
      unsure = { request: current, uncertain };
    },
  };
}

// Compara a origem já interpretada; startsWith aceitaria http://127.0.0.1:8792@outro-host.
function isAppPage(url, appUrl) {
  try {
    const parsed = new URL(url);
    return parsed.protocol === "http:" && !parsed.username && !parsed.password && parsed.origin === appUrl;
  } catch {
    return false;
  }
}

const SHORT_TITLE = 40;
const UNSURE_HINT = "A tarefa pode ter sido guardada. Enter tenta de novo; se mudar o texto, será uma tarefa nova.";

function shortTitle(title) {
  return title.length > SHORT_TITLE ? `${title.slice(0, SHORT_TITLE)}…` : title;
}

function savedMessage(earlier) {
  if (earlier.length === 0) return { message: "Tarefa guardada.", closeInMs: 1000 };
  const who = earlier.length === 1 ? `A tentativa anterior (“${shortTitle(earlier[0])}”) também pode` : "As tentativas anteriores também podem";
  const end = earlier.length === 1 ? "ter sido guardada" : "ter sido guardadas";
  // Mais tempo na tela: a pessoa precisa ler o aviso antes de a janela fechar.
  return { message: `Tarefa guardada. ${who} ${end}.`, closeInMs: 4000 };
}

// Gerencia a janela de captura e liga cada POST à janela (e ao pedido) que o iniciou.
// Só a janela atual pode enviar; a resposta de um POST antigo atualiza apenas a instância dele.
// createWindow(handlers) devolve a janela e chama handlers.onBlur ao perder o foco.
function createCaptureHost({ createWindow, post, onSaved, newId, now }) {
  let instance = null; // { win, capture }

  const isCurrent = (sender) =>
    instance !== null && !instance.win.isDestroyed() && instance.win.webContents === sender;

  return {
    open() {
      if (instance && !instance.win.isDestroyed()) {
        // Janela escondida ao perder o foco: volta com o rascunho e o mesmo pedido.
        instance.win.show();
        instance.win.focus();
        return;
      }
      const capture = createCapture({ newId, now });
      const created = { win: null, capture };
      created.win = createWindow({
        onBlur: () => {
          if (!created.win.isDestroyed()) created.win.hide();
        },
      });
      instance = created;
    },

    close(sender) {
      if (isCurrent(sender)) instance.win.close();
    },

    async send(sender, title) {
      if (!isCurrent(sender)) return { ok: false, message: "A janela de captura foi fechada." };
      const { capture } = instance; // preso à janela que iniciou o POST
      const started = capture.begin(title);
      if (!started.ok) return { ok: false, message: started.message };
      let status;
      try {
        status = await post(started.request);
      } catch {
        capture.fail({ uncertain: true });
        return { ok: false, message: `O app não respondeu. ${UNSURE_HINT}` };
      }
      if (status >= 200 && status < 300) {
        const { earlier } = capture.succeed();
        onSaved();
        return { ok: true, ...savedMessage(earlier) };
      }
      const uncertain = status >= 500;
      capture.fail({ uncertain });
      const refused = `O app recusou (${status}).`;
      return { ok: false, message: uncertain ? `${refused} ${UNSURE_HINT}` : refused };
    },
  };
}

module.exports = { TITLE_MAX, TIME_ZONE, localDay, localTime, validateTitle, createCapture, createCaptureHost, isAppPage };
