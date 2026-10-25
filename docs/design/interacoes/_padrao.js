/* Padrão de interação (X1): dica (P-01), folha (P-02), aviso com desfazer (P-03), contagem (P-04),
   destaque cruzado (P-05) e setas no palco (6.8). Só o necessário para os protótipos; em produção
   cada bloco vira um componente com o mesmo nome. Parâmetros de URL para captura:
   ?theme=dark · ?touch=1 (força o modo de toque) · ?open=<id do dialog> · ?pin=<classe> */
(function () {
  "use strict";
  var root = document.documentElement;
  var q = new URLSearchParams(location.search);
  if (q.get("theme") === "dark") root.setAttribute("data-theme", "dark");
  var reduce = matchMedia("(prefers-reduced-motion: reduce)").matches;
  function touch() {
    return q.get("touch") === "1" || matchMedia("(hover: none)").matches || innerWidth < 720;
  }
  function ms(name, fallback) {
    var v = parseFloat(getComputedStyle(root).getPropertyValue(name));
    return isNaN(v) ? fallback : v;
  }

  /* ---- Tema (igual às telas) ---- */
  function initTheme() {
    var t = document.getElementById("theme-toggle");
    if (!t) return;
    var sync = function () { t.setAttribute("aria-pressed", String(root.getAttribute("data-theme") === "dark")); };
    sync();
    t.addEventListener("click", function () {
      var dark = root.getAttribute("data-theme") === "dark";
      if (dark) root.removeAttribute("data-theme"); else root.setAttribute("data-theme", "dark");
      try { var url = new URL(location.href); if (dark) url.searchParams.delete("theme"); else url.searchParams.set("theme", "dark"); history.replaceState(null, "", url); } catch (e) {}
      sync();
    });
  }

  /* ---- P-01 Dica ---- */
  var tip = document.createElement("div");
  tip.className = "tip";
  tip.id = "tip";
  tip.setAttribute("role", "tooltip");
  var tipBody = document.createElement("div");
  tipBody.className = "tip__body";
  tip.appendChild(tipBody);
  var current = null, openTimer = 0, closeTimer = 0;
  var FAST = ms("--motion-fast", 150);

  function tipContent(el) {
    var id = el.getAttribute("data-tip");
    var node = id && document.getElementById(id);
    return node ? node.innerHTML : (el.getAttribute("data-tip-text") || "");
  }
  function placeTip(el) {
    var r = el.getBoundingClientRect();
    tip.style.left = "0px"; tip.style.top = "0px";
    var w = tip.offsetWidth, h = tip.offsetHeight;
    var x = r.left + r.width / 2 - w / 2;
    x = Math.max(8, Math.min(x, innerWidth - w - 8));
    var y = r.top - h - 10, place = "top";
    if (y < 8) { y = r.bottom + 10; place = "bottom"; }
    /* Desvio: a dica não cobre o elemento apontado por data-tip-avoid (o rótulo do "agora"). */
    var avoid = el.getAttribute("data-tip-avoid");
    if (avoid) {
      var a = document.querySelector(avoid);
      if (a) {
        var ar = a.getBoundingClientRect();
        var overlaps = !(x + w < ar.left || x > ar.right || y + h < ar.top || y > ar.bottom);
        if (overlaps) x = Math.min(ar.right + 8, innerWidth - w - 8);
      }
    }
    tip.style.left = x + "px"; tip.style.top = y + "px";
    tip.setAttribute("data-place", place);
    var ax = r.left + r.width / 2 - x;
    tip.style.setProperty("--ax", Math.max(12, Math.min(w - 12, ax)) + "px");
  }
  function showTip(el) {
    clearTimeout(closeTimer);
    if (current === el && tip.classList.contains("is-open")) return;
    if (current) current.removeAttribute("aria-describedby");
    current = el;
    tipBody.innerHTML = tipContent(el);
    el.setAttribute("aria-describedby", "tip");
    tip.classList.add("is-open");
    placeTip(el);
  }
  function hideTip() {
    clearTimeout(openTimer);
    tip.classList.remove("is-open");
    if (current) current.removeAttribute("aria-describedby");
    current = null;
  }
  document.addEventListener("pointerover", function (e) {
    var el = e.target.closest("[data-tip],[data-tip-text]");
    if (!el || touch() || e.pointerType === "touch") return;
    clearTimeout(closeTimer); clearTimeout(openTimer);
    openTimer = setTimeout(function () { showTip(el); }, FAST);
  });
  document.addEventListener("pointerout", function (e) {
    var el = e.target.closest("[data-tip],[data-tip-text]");
    if (!el) return;
    clearTimeout(openTimer);
    if (e.relatedTarget && tip.contains(e.relatedTarget)) return;
    closeTimer = setTimeout(hideTip, FAST);
  });
  tip.addEventListener("pointerenter", function () { clearTimeout(closeTimer); });
  tip.addEventListener("pointerleave", function () { closeTimer = setTimeout(hideTip, FAST); });
  document.addEventListener("focusin", function (e) {
    var el = e.target.closest("[data-tip],[data-tip-text]");
    if (el) showTip(el); else if (!tip.contains(e.target)) hideTip();
  });
  document.addEventListener("focusout", function (e) {
    if (e.target.closest("[data-tip],[data-tip-text]")) closeTimer = setTimeout(hideTip, 0);
  });
  document.addEventListener("keydown", function (e) {
    if (e.key === "Escape" && tip.classList.contains("is-open")) { hideTip(); e.stopPropagation(); }
  });
  addEventListener("scroll", function () { if (current) placeTip(current); }, { passive: true });
  addEventListener("resize", function () { if (current) placeTip(current); });

  /* ---- P-02 Folha ---- */
  function openSheet(id, opener) {
    var d = document.getElementById(id);
    if (!d || d.open) return;
    d.__opener = opener || null;
    d.showModal();
    var t = d.querySelector(".sheet__title");
    if (t) { t.setAttribute("tabindex", "-1"); t.focus(); }
  }
  document.addEventListener("click", function (e) {
    var c = e.target.closest("[data-close]");
    if (c) { var dc = c.closest("dialog"); if (dc) dc.close(); return; }
    var s = e.target.closest("[data-sheet]");
    if (s) { e.preventDefault(); hideTip(); openSheet(s.getAttribute("data-sheet"), s); return; }
    var t = e.target.closest("[data-tip-sheet]");
    if (t && touch()) { e.preventDefault(); openSheet(t.getAttribute("data-tip-sheet"), t); return; }
    /* Clique no fundo fecha. */
    if (e.target.tagName === "DIALOG" && e.target.open) {
      var box = e.target.querySelector(".sheet");
      if (box) {
        var r = box.getBoundingClientRect();
        if (e.clientX < r.left || e.clientX > r.right || e.clientY < r.top || e.clientY > r.bottom) e.target.close();
      }
    }
  });
  /* Ao fechar, o foco volta a quem abriu (invariante 17). */
  document.addEventListener("close", function (e) {
    var d = e.target;
    if (d.tagName === "DIALOG" && d.__opener && document.contains(d.__opener)) d.__opener.focus();
  }, true);
  window.tpOpenSheet = openSheet;

  /* ---- 6.8 Setas no palco: [data-roving] com itens [data-roving-item]; data-roving-cols faz grade ---- */
  document.addEventListener("keydown", function (e) {
    var g = e.target.closest("[data-roving]");
    if (!g) return;
    var items = Array.prototype.slice.call(g.querySelectorAll("[data-roving-item]"));
    var i = items.indexOf(e.target);
    if (i < 0) return;
    var cols = parseInt(g.getAttribute("data-roving-cols") || "0", 10);
    var n = null;
    if (e.key === "ArrowRight") n = i + 1;
    else if (e.key === "ArrowLeft") n = i - 1;
    else if (e.key === "Home") n = cols ? i - (i % cols) : 0;
    else if (e.key === "End") n = cols ? Math.min(items.length - 1, i - (i % cols) + cols - 1) : items.length - 1;
    else if (cols && e.key === "ArrowDown") n = i + cols;
    else if (cols && e.key === "ArrowUp") n = i - cols;
    else return;
    if (n < 0 || n >= items.length) { e.preventDefault(); return; }
    e.preventDefault();
    items.forEach(function (it) { it.setAttribute("tabindex", "-1"); });
    items[n].setAttribute("tabindex", "0");
    items[n].focus();
  });

  /* ---- P-05 Destaque cruzado ---- */
  function initDim() {
    Array.prototype.forEach.call(document.querySelectorAll("[data-dim-group]"), function (group) {
      var pinned = null;
      function set(key) {
        Array.prototype.forEach.call(group.querySelectorAll("[data-dim-key]"), function (el) {
          el.setAttribute("data-dim", key ? (el.getAttribute("data-dim-key") === key ? "on" : "off") : "");
        });
        Array.prototype.forEach.call(group.querySelectorAll("[data-dim-for]"), function (el) {
          el.setAttribute("data-dim-state", key ? (el.getAttribute("data-dim-for") === key ? "on" : "off") : "");
        });
        var out = group.querySelector("[data-dim-out]");
        if (out) {
          var src = key && group.querySelector('[data-dim-for="' + key + '"]');
          out.textContent = src ? (src.getAttribute("data-dim-text") || "") : "";
        }
      }
      function keyOf(t) { return t.getAttribute("data-dim-for") || t.getAttribute("data-dim-key"); }
      group.addEventListener("pointerover", function (e) {
        var t = e.target.closest("[data-dim-for],[data-dim-key]");
        if (t) set(keyOf(t));
      });
      group.addEventListener("pointerout", function (e) {
        var t = e.target.closest("[data-dim-for],[data-dim-key]");
        if (t) set(pinned);
      });
      group.addEventListener("focusin", function (e) {
        var t = e.target.closest("[data-dim-for],[data-dim-key]");
        if (t) set(keyOf(t));
      });
      group.addEventListener("focusout", function () { set(pinned); });
      group.addEventListener("click", function (e) {
        var b = e.target.closest("button[data-dim-for]");
        if (!b) return;
        var key = b.getAttribute("data-dim-for");
        pinned = pinned === key ? null : key;
        Array.prototype.forEach.call(group.querySelectorAll("button[data-dim-for]"), function (x) {
          x.setAttribute("aria-pressed", String(x.getAttribute("data-dim-for") === pinned));
        });
        set(pinned || key);
      });
      group.addEventListener("keydown", function (e) {
        if (e.key === "Escape" && pinned) {
          pinned = null;
          Array.prototype.forEach.call(group.querySelectorAll("button[data-dim-for]"), function (x) { x.setAttribute("aria-pressed", "false"); });
          set(null);
        }
      });
      var pin = q.get("pin");
      if (pin) { var b = group.querySelector('button[data-dim-for="' + pin + '"]'); if (b) b.click(); }
    });
  }

  /* ---- P-04 Contagem: .count[data-to][data-unit=hm|pct|int][data-dur][data-delay] ---- */
  function fmt(v, unit) {
    if (unit === "hm") {
      var h = Math.floor(v / 60), m = Math.round(v % 60);
      if (m === 60) { h += 1; m = 0; }
      return h ? (h + " h" + (m ? " " + (m < 10 ? "0" : "") + m : "")) : (m + " min");
    }
    if (unit === "pct") return Math.round(v) + " %";
    return String(Math.round(v));
  }
  function countTo(el, to, dur) {
    var unit = el.getAttribute("data-unit") || "int";
    var from = parseFloat(el.getAttribute("data-from") || "0");
    var vis = el.querySelector("[aria-hidden]") || el;
    el.setAttribute("data-from", String(to));
    if (reduce || !dur) { vis.textContent = fmt(to, unit); return; }
    var t0 = performance.now();
    (function frame(t) {
      var p = Math.min(1, (t - t0) / dur);
      var e = 1 - Math.pow(1 - p, 3);
      vis.textContent = fmt(from + (to - from) * e, unit);
      if (p < 1) requestAnimationFrame(frame);
    })(t0);
  }
  window.tpCount = countTo;
  window.tpFmt = fmt;
  function initCount() {
    var REVEAL = ms("--motion-reveal", 600);
    Array.prototype.forEach.call(document.querySelectorAll(".count[data-to]"), function (el) {
      var delay = parseInt(el.getAttribute("data-delay") || "0", 10);
      var dur = el.hasAttribute("data-dur") ? parseInt(el.getAttribute("data-dur"), 10) : REVEAL;
      setTimeout(function () { countTo(el, parseFloat(el.getAttribute("data-to")), dur); }, delay);
    });
  }

  /* ---- P-03 Aviso com desfazer ---- */
  var toastEl = null, toastTimer = 0, lastUndo = null;
  function arm() {
    clearTimeout(toastTimer);
    toastTimer = setTimeout(function () { toastEl.classList.remove("is-open"); }, toastEl.__life);
  }
  function toast(html, undoLabel, onUndo, life) {
    if (!toastEl) {
      toastEl = document.createElement("div");
      toastEl.className = "toast";
      toastEl.setAttribute("role", "status");
      toastEl.innerHTML = '<span class="toast__text"></span><button type="button" class="toast__undo"></button>';
      document.body.appendChild(toastEl);
      toastEl.addEventListener("pointerenter", function () { clearTimeout(toastTimer); });
      toastEl.addEventListener("focusin", function () { clearTimeout(toastTimer); });
      toastEl.addEventListener("pointerleave", arm);
      toastEl.addEventListener("focusout", arm);
    }
    var btn = toastEl.querySelector(".toast__undo");
    toastEl.querySelector(".toast__text").innerHTML = html;
    btn.hidden = !undoLabel;
    btn.textContent = undoLabel || "";
    lastUndo = onUndo ? { label: undoLabel, fn: onUndo } : null;
    btn.onclick = function () { undo(); };
    toastEl.__life = life || (undoLabel ? ms("--toast-life", 8000) : 5000);
    toastEl.classList.add("is-open");
    arm();
    document.dispatchEvent(new CustomEvent("tp:undo-change", { detail: lastUndo }));
  }
  function undo() {
    if (!lastUndo) return;
    var u = lastUndo;
    lastUndo = null;
    document.dispatchEvent(new CustomEvent("tp:undo-change", { detail: null }));
    u.fn();
  }
  window.tpToast = toast;
  window.tpUndo = undo;
  window.tpHasUndo = function () { return !!lastUndo; };
  document.addEventListener("keydown", function (e) {
    if ((e.ctrlKey || e.metaKey) && e.key.toLowerCase() === "z" && lastUndo && !/input|textarea/i.test(e.target.tagName)) {
      e.preventDefault(); undo();
    }
  });

  document.addEventListener("DOMContentLoaded", function () {
    document.body.appendChild(tip);
    initTheme();
    initDim();
    initCount();
    var open = q.get("open");
    if (open) setTimeout(function () { openSheet(open, null); }, 50);
  });
})();
