/* Comportamento de referência do ui-kit (K3, iteração 3): barra lateral, dica, folha, aviso com
   desfazer, contagem, destaque cruzado, setas no palco e céu vivo. Vem do padrão da X1
   (docs/design/interacoes/_padrao.js) e do protótipo da W1 (docs/design/ceu-vivo/). Em produção
   cada parte vira o componente (ou hook) do bloco com o mesmo nome; o contrato está no MASTER
   §5.1 (barra lateral), §5.3 (interação) e §5.4 (céu vivo).

   Sem dependência. O céu vivo precisa de ceu.js carregado antes deste arquivo. O tema (Dia, Noite
   ou Automático) mora aqui desde a K4: o <head> de cada tela aplica a escolha antes do CSS e este
   arquivo cuida do botão "Noite", do grupo de Ajustes e dos links entre telas (MASTER §5.1). */
(function () {
  "use strict";
  var root = document.documentElement;
  var reduce = matchMedia("(prefers-reduced-motion: reduce)");
  var q = new URLSearchParams(location.search);

  function ms(name, fallback) {
    var v = parseFloat(getComputedStyle(root).getPropertyValue(name));
    return isNaN(v) ? fallback : v;
  }
  /* localStorage pode faltar (aba privada, file://, política): a escolha só não fica lembrada. */
  function load(key) {
    try { return localStorage.getItem(key); } catch (e) { return null; }
  }
  function save(key, value) {
    try { localStorage.setItem(key, value); } catch (e) { /* sem memória, sem erro */ }
  }
  function isField(el) {
    return !!el && (/^(input|textarea|select)$/i.test(el.tagName) || el.isContentEditable);
  }
  function each(sel, fn, scope) {
    Array.prototype.forEach.call((scope || document).querySelectorAll(sel), fn);
  }
  function touch() {
    return q.get("touch") === "1" || matchMedia("(hover: none)").matches || innerWidth < 720;
  }

  /* ==== Barra lateral: completa, trilho ou oculta; esquerda ou direita ==================== */
  /* Estado em :root[data-nav] e :root[data-nav-side], lido no <head> antes do CSS (sem piscar).
     A escolha é um teto: de 720 a 1023 px "completa" aparece como trilho; abaixo de 720 vale a
     barra inferior e a escolha não muda nada. Atalho "[" fora de campo de texto, sem
     modificador; pode ser desligado (WCAG 2.1.4) em Ajustes › Aparência. */
  var NAV_KEY = "tp.nav", SIDE_KEY = "tp.navSide", KEYS_KEY = "tp.keys";
  var NAV_STATES = ["full", "rail", "hidden"];
  var NAV_TEXT = { full: "Recolher", rail: "Ocultar" };

  function navPref() {
    var v = root.getAttribute("data-nav");
    return NAV_STATES.indexOf(v) >= 0 ? v : "full";
  }
  function navEffective() {
    var p = navPref();
    return p === "full" && innerWidth < 1024 ? "rail" : p;
  }
  function navSync() {
    var eff = navEffective();
    each("[data-nav-toggle]", function (b) {
      b.setAttribute("aria-expanded", String(eff === "full"));
      var label = b.querySelector("[data-nav-toggle-text]");
      if (label) label.textContent = NAV_TEXT[eff] || NAV_TEXT.full;
    });
    each("[data-nav-reveal]", function (b) { b.setAttribute("aria-expanded", "false"); });
    each("[data-nav-set]", function (b) {
      b.setAttribute("aria-pressed", String(b.getAttribute("data-nav-set") === navPref()));
    });
    each("[data-nav-side-set]", function (b) {
      b.setAttribute("aria-pressed", String(b.getAttribute("data-nav-side-set") === (root.getAttribute("data-nav-side") || "left")));
    });
    each("[data-keys-toggle]", function (b) {
      b.setAttribute("aria-pressed", String(root.getAttribute("data-keys") !== "off"));
    });
    each("[data-nav-out]", function (o) {
      var names = { full: "Barra completa", rail: "Barra em trilho", hidden: "Barra oculta" };
      var side = root.getAttribute("data-nav-side") === "right" ? "à direita" : "à esquerda";
      o.textContent = innerWidth < 720 ? "Até 719 px a navegação é a barra inferior." :
        names[eff] + ", " + side + (eff !== navPref() ? " (completa só a partir de 1024 px)" : "") + ".";
    });
  }
  /* O foco nunca se perde: se a barra some com o foco dentro dela, ele vai para o botão "Menu";
     se o "Menu" some, vai para o botão da própria barra. */
  function navSet(state, opts) {
    var nav = document.querySelector(".app-nav");
    var active = document.activeElement;
    var hadFocusInNav = nav && nav.contains(active);
    var hadFocusOnReveal = active && active.hasAttribute && active.hasAttribute("data-nav-reveal");
    root.setAttribute("data-nav", state);
    if (!opts || opts.remember !== false) save(NAV_KEY, state);
    navSync();
    if (state === "hidden" && hadFocusInNav) {
      var r = document.querySelector("[data-nav-reveal]");
      if (r) r.focus();
    } else if (state !== "hidden" && hadFocusOnReveal) {
      var t = document.querySelector("[data-nav-toggle]");
      if (t) t.focus();
    }
  }
  function navNext() {
    var allowed = innerWidth >= 1024 ? NAV_STATES : ["rail", "hidden"];
    var i = allowed.indexOf(navEffective());
    navSet(allowed[(i + 1) % allowed.length]);
  }
  function navSide(side) {
    if (side === "right") root.setAttribute("data-nav-side", "right"); else root.removeAttribute("data-nav-side");
    save(SIDE_KEY, side === "right" ? "right" : "left");
    navSync();
  }
  document.addEventListener("click", function (e) {
    var t = e.target.closest("[data-nav-toggle]");
    if (t) { navNext(); return; }
    var r = e.target.closest("[data-nav-reveal]");
    if (r) { navSet("full"); return; }
    var s = e.target.closest("[data-nav-set]");
    if (s) { navSet(s.getAttribute("data-nav-set")); return; }
    var d = e.target.closest("[data-nav-side-set]");
    if (d) { navSide(d.getAttribute("data-nav-side-set")); return; }
    var k = e.target.closest("[data-keys-toggle]");
    if (k) {
      var off = root.getAttribute("data-keys") !== "off";
      if (off) root.setAttribute("data-keys", "off"); else root.removeAttribute("data-keys");
      save(KEYS_KEY, off ? "off" : "on");
      navSync();
    }
  });
  document.addEventListener("keydown", function (e) {
    if (e.key !== "[" || e.ctrlKey || e.metaKey || e.altKey || e.repeat) return;
    if (root.getAttribute("data-keys") === "off" || isField(e.target) || innerWidth < 720) return;
    if (document.querySelector("dialog[open]")) return;
    e.preventDefault();
    navNext();
  });
  /* Atalhos 1 a 4: Hoje, Semana, Mês e Ano (decisão 9). Mesmas condições do "[", menos a largura:
     teclado físico no celular também vale. O destino é o link com aria-keyshortcuts na barra
     lateral (ou, numa tela sem a marca, o enésimo link do primeiro grupo); seguir o link leva o
     ?theme= que themeLinks já escreveu. Na própria tela, não faz nada. */
  document.addEventListener("keydown", function (e) {
    if (!/^[1-4]$/.test(e.key) || e.ctrlKey || e.metaKey || e.altKey || e.repeat) return;
    if (root.getAttribute("data-keys") === "off" || isField(e.target)) return;
    if (document.querySelector("dialog[open]")) return;
    var a = document.querySelector('.app-nav a[aria-keyshortcuts="' + e.key + '"]');
    if (!a) {
      var first = document.querySelector(".app-nav .app-nav__list");
      a = first && first.querySelectorAll("a.app-nav__link")[+e.key - 1];
    }
    if (!a || !a.getAttribute("href") || a.getAttribute("aria-current") === "page") return;
    e.preventDefault();
    location.href = a.href;
  });
  addEventListener("resize", navSync);

  /* ==== Tema: Dia, Noite ou Automático =================================================== */
  /* Sem data-theme o tema segue o sistema (bloco "Automático" do tokens.css); "light" e "dark" são
     escolha. O botão "Noite" ([data-theme-toggle]) troca entre as duas escolhas a partir do que
     está na tela; Ajustes › Aparência usa [data-theme-set="light|dark|auto"]. A escolha fica em
     tp.theme; ?theme= (captura) vence e não é guardado. Os links para outras telas levam a
     escolha no ?theme=, para funcionar também sem localStorage. */
  var THEME_KEY = "tp.theme";
  var darkMq = matchMedia("(prefers-color-scheme: dark)");
  function themePref() {
    var v = root.getAttribute("data-theme");
    return v === "dark" || v === "light" ? v : "auto";
  }
  function themeDark() {
    var p = themePref();
    return p === "dark" || (p === "auto" && darkMq.matches);
  }
  function themeLinks() {
    var pref = themePref();
    each('a[href*=".html"]', function (a) {
      var h = a.getAttribute("href");
      if (/^[a-z]+:/i.test(h) || h.charAt(0) === "#") return;
      var u = new URL(h, location.href);
      if (pref === "auto") u.searchParams.delete("theme"); else u.searchParams.set("theme", pref);
      var rest = u.search + u.hash, file = h.split(/[?#]/)[0];
      a.setAttribute("href", file + rest);
    });
  }
  function themeSync() {
    each("[data-theme-toggle]", function (b) { b.setAttribute("aria-pressed", String(themeDark())); });
    each("[data-theme-set]", function (b) { b.setAttribute("aria-pressed", String(b.getAttribute("data-theme-set") === themePref())); });
    themeLinks();
  }
  function themeSet(pref) {
    if (pref === "dark" || pref === "light") root.setAttribute("data-theme", pref); else root.removeAttribute("data-theme");
    save(THEME_KEY, pref === "dark" || pref === "light" ? pref : "auto");
    try {
      var url = new URL(location.href);
      url.searchParams.delete("theme");
      history.replaceState(null, "", url);
    } catch (e) { /* sem history, a URL só não muda */ }
    themeSync();
  }
  document.addEventListener("click", function (e) {
    var t = e.target.closest("[data-theme-toggle]");
    if (t) { themeSet(themeDark() ? "light" : "dark"); return; }
    var s = e.target.closest("[data-theme-set]");
    if (s) themeSet(s.getAttribute("data-theme-set"));
  });
  /* No Automático, o Windows trocou de tema: o botão e o céu acompanham. */
  darkMq.addEventListener("change", function () {
    themeSync();
    each(".live-sky", function (el) { skyUpdate(el); });
  });

  /* ==== Dica (.tip): hover + foco; no toque vira folha ===================================== */
  var tip = document.createElement("div");
  tip.className = "tip";
  tip.id = "tp-tip";
  tip.setAttribute("role", "tooltip");
  var tipBody = document.createElement("div");
  tip.appendChild(tipBody);
  var current = null, openTimer = 0, closeTimer = 0;

  function tipContent(el) {
    var id = el.getAttribute("data-tip");
    var node = id && document.getElementById(id);
    return node ? node.innerHTML : (el.getAttribute("data-tip-text") || "");
  }
  function placeTip(el) {
    var r = el.getBoundingClientRect();
    tip.style.left = "0px";
    tip.style.top = "0px";
    var w = tip.offsetWidth, h = tip.offsetHeight;
    var x = Math.max(8, Math.min(r.left + r.width / 2 - w / 2, innerWidth - w - 8));
    var y = r.top - h - 10, place = "top";
    if (y < 8) { y = r.bottom + 10; place = "bottom"; }
    /* A dica não cobre o elemento de data-tip-avoid (o rótulo do "agora", a linha do dia). */
    var avoid = el.getAttribute("data-tip-avoid");
    var a = avoid && document.querySelector(avoid);
    if (a) {
      var ar = a.getBoundingClientRect();
      if (!(x + w < ar.left || x > ar.right || y + h < ar.top || y > ar.bottom)) x = Math.min(ar.right + 8, innerWidth - w - 8);
    }
    tip.style.left = x + "px";
    tip.style.top = y + "px";
    tip.setAttribute("data-place", place);
    tip.style.setProperty("--tip-x", Math.max(12, Math.min(w - 12, r.left + r.width / 2 - x)) + "px");
  }
  function showTip(el) {
    clearTimeout(closeTimer);
    if (current === el && tip.classList.contains("is-open")) return;
    if (current) current.removeAttribute("aria-describedby");
    current = el;
    tipBody.innerHTML = tipContent(el);
    el.setAttribute("aria-describedby", tip.id);
    tip.classList.add("is-open");
    placeTip(el);
  }
  function hideTip() {
    clearTimeout(openTimer);
    tip.classList.remove("is-open");
    if (current) current.removeAttribute("aria-describedby");
    current = null;
  }
  var TIP_SEL = "[data-tip],[data-tip-text]";
  document.addEventListener("pointerover", function (e) {
    var el = e.target.closest(TIP_SEL);
    if (!el || touch() || e.pointerType === "touch") return;
    clearTimeout(closeTimer);
    clearTimeout(openTimer);
    openTimer = setTimeout(function () { showTip(el); }, ms("--motion-fast", 150));
  });
  document.addEventListener("pointerout", function (e) {
    var el = e.target.closest(TIP_SEL);
    if (!el) return;
    clearTimeout(openTimer);
    if (e.relatedTarget && (tip.contains(e.relatedTarget) || el.contains(e.relatedTarget))) return;
    closeTimer = setTimeout(hideTip, ms("--motion-fast", 150));
  });
  tip.addEventListener("pointerenter", function () { clearTimeout(closeTimer); });
  tip.addEventListener("pointerleave", function () { closeTimer = setTimeout(hideTip, ms("--motion-fast", 150)); });
  /* Foco pelo teclado abre a dica. Não basta ler :focus-visible no focusin: quando as setas movem
     o foco por script ([data-roving]), o Chromium ainda não marcou a pseudo-classe e a dica
     fechava (H1a §8.1). Vale a última entrada: tecla ou ponteiro. */
  var viaKeyboard = false;
  document.addEventListener("keydown", function (e) { if (!e.ctrlKey && !e.metaKey && !e.altKey) viaKeyboard = true; }, true);
  document.addEventListener("pointerdown", function () { viaKeyboard = false; }, true);
  document.addEventListener("focusin", function (e) {
    var el = e.target.closest && e.target.closest(TIP_SEL);
    if (el && (viaKeyboard || el.matches(":focus-visible"))) showTip(el);
    /* Clique no gatilho cuja dica o hover abriu: a dica fica (H1a §7.7). */
    else if (!tip.contains(e.target) && !(el && el === current)) hideTip();
  });
  document.addEventListener("focusout", function (e) {
    if (e.target.closest && e.target.closest(TIP_SEL)) closeTimer = setTimeout(hideTip, 0);
  });
  addEventListener("scroll", function () { if (current) placeTip(current); }, { passive: true });
  addEventListener("resize", function () { if (current) placeTip(current); });

  /* ==== Folha de detalhe (<dialog class="sheet-dialog">) ================================== */
  /* Folha genérica (<dialog data-sheet-fill>): uma só para muitos gatilhos (H1a §8.4, H1d). Antes de
     abrir, recebe a dica do gatilho: .tip__title vira o título, .tip__ctx o contexto (com o chip da
     classe quando o gatilho tem data-cat e data-cat-label, ou "Classe" na dica), o <dl> os números
     e o data-sheet-action do gatilho o texto do botão [data-sheet-primary] (escondido sem ele).
     Depois dispara tp:sheet-open no <dialog>, com o gatilho em detail.opener, para a tela
     completar o que é dela. */
  function fillSheet(d, opener) {
    var tpl = opener && document.getElementById(opener.getAttribute("data-tip") || "");
    var c = tpl && tpl.content;
    var title = d.querySelector(".sheet__title"), ctx = d.querySelector(".sheet__ctx"), nums = d.querySelector(".sheet__nums");
    var act = d.querySelector("[data-sheet-primary]");
    var tt = c && c.querySelector(".tip__title"), tc = c && c.querySelector(".tip__ctx"), dl = c && c.querySelector("dl");
    if (title) {
      title.replaceChildren();
      if (tt) Array.prototype.forEach.call(tt.childNodes, function (n) { title.appendChild(n.cloneNode(true)); });
      else if (opener) title.textContent = opener.getAttribute("aria-label") || opener.textContent.trim();
    }
    if (ctx) {
      ctx.replaceChildren();
      var cat = opener && opener.getAttribute("data-cat");
      if (cat) {
        var label = opener.getAttribute("data-cat-label");
        if (!label && dl) Array.prototype.forEach.call(dl.querySelectorAll("dt"), function (dt) {
          if (dt.textContent.trim() === "Classe" && dt.nextElementSibling) label = dt.nextElementSibling.textContent.trim();
        });
        if (label) {
          var chip = document.createElement("span"), ic = opener.querySelector(".icon");
          chip.className = "cat-chip";
          chip.setAttribute("data-cat", cat);
          if (ic) chip.appendChild(ic.cloneNode(true));
          chip.appendChild(document.createTextNode(label));
          ctx.appendChild(chip);
        }
      }
      if (tc) { var sp = document.createElement("span"); sp.textContent = tc.textContent; ctx.appendChild(sp); }
      ctx.hidden = !ctx.childNodes.length;
    }
    if (nums) {
      nums.replaceChildren();
      if (dl) Array.prototype.forEach.call(dl.children, function (n) { nums.appendChild(n.cloneNode(true)); });
      nums.hidden = !nums.childNodes.length;
    }
    if (act) {
      var a = opener && opener.getAttribute("data-sheet-action");
      act.hidden = !a;
      act.textContent = a || "";
    }
  }
  function openSheet(id, opener) {
    var d = document.getElementById(id);
    if (!d || d.open) return;
    hideTip();
    if (d.hasAttribute("data-sheet-fill")) fillSheet(d, opener);
    d.dispatchEvent(new CustomEvent("tp:sheet-open", { detail: { opener: opener || null } }));
    d.__opener = opener || null;
    d.showModal();
    var t = d.querySelector(".sheet__title");
    if (t) { t.setAttribute("tabindex", "-1"); t.focus(); }
  }
  document.addEventListener("click", function (e) {
    var c = e.target.closest("[data-close]");
    if (c) { var dc = c.closest("dialog"); if (dc) dc.close(); return; }
    var s = e.target.closest("[data-sheet]");
    if (s) { e.preventDefault(); openSheet(s.getAttribute("data-sheet"), s); return; }
    var t = e.target.closest("[data-tip-sheet]");
    /* O selo de clima abre a folha também no clique do ponteiro: é um botão com rótulo, e o clique
       que só mostrava a dica parecia quebrado (crítica T2 v4, §7). */
    if (t && (touch() || e.detail === 0 || t.hasAttribute("data-sheet-always") || t.classList.contains("weather-chip"))) {
      e.preventDefault();
      openSheet(t.getAttribute("data-tip-sheet"), t);
      return;
    }
    /* No toque, o gatilho sem folha mostra a dica (revisão B6, 09-b I6): sem isso, tocar num
       ícone com dica não dava nada. A ação do próprio gatilho continua; link segue o link. */
    var only = e.target.closest(TIP_SEL);
    if (only && (touch() || e.pointerType === "touch") && !only.closest("a[href]")) {
      if (current === only) hideTip(); else showTip(only);
    }
    /* Clique no fundo (fora da caixa) fecha. */
    if (e.target.tagName === "DIALOG" && e.target.open) {
      var box = e.target.querySelector(".sheet");
      if (box) {
        var r = box.getBoundingClientRect();
        if (e.clientX < r.left || e.clientX > r.right || e.clientY < r.top || e.clientY > r.bottom) e.target.close();
      }
    }
  });
  /* Ao fechar, o foco volta para quem abriu (invariante 17). */
  document.addEventListener("close", function (e) {
    var d = e.target;
    if (d.tagName === "DIALOG" && d.__opener && document.contains(d.__opener)) d.__opener.focus();
  }, true);

  /* Esc fecha dica, depois destaque fixo; a folha fecha sozinha (<dialog>). */
  document.addEventListener("keydown", function (e) {
    if (e.key === "Escape" && tip.classList.contains("is-open")) { hideTip(); e.stopPropagation(); }
  }, true);

  /* ==== Setas no palco: [data-roving] com itens [data-roving-item]; data-roving-cols faz grade ==== */
  document.addEventListener("keydown", function (e) {
    var g = e.target.closest && e.target.closest("[data-roving]");
    if (!g) return;
    var items = Array.prototype.slice.call(g.querySelectorAll("[data-roving-item]"));
    var cols = parseInt(g.getAttribute("data-roving-cols") || "0", 10), n = null;
    /* Na linha do dia as setas seguem a hora (--s dos blocos, --t das pontas), não o DOM: a prévia
       do encaixe acrescenta blocos no meio (revisão B6 I2). O DOM também vai na ordem do tempo. */
    var hour = function (el) { return parseFloat(el.style.getPropertyValue("--s") || el.style.getPropertyValue("--t")); };
    if (!cols && items.every(function (it) { return !isNaN(hour(it)); })) items.sort(function (a, b) { return hour(a) - hour(b); });
    var i = items.indexOf(e.target);
    if (i < 0) return;
    if (e.key === "ArrowRight") n = i + 1;
    else if (e.key === "ArrowLeft") n = i - 1;
    else if (e.key === "Home") n = cols ? i - (i % cols) : 0;
    else if (e.key === "End") n = cols ? Math.min(items.length - 1, i - (i % cols) + cols - 1) : items.length - 1;
    else if (cols && e.key === "ArrowDown") n = i + cols;
    else if (cols && e.key === "ArrowUp") n = i - cols;
    else return;
    e.preventDefault();
    if (n < 0 || n >= items.length) return;
    items.forEach(function (it) { it.setAttribute("tabindex", "-1"); });
    items[n].setAttribute("tabindex", "0");
    items[n].focus();
  });

  /* ==== Destaque cruzado ([data-dim-group]) ============================================= */
  function initDim(group) {
    var pinned = null;
    function set(key) {
      each("[data-dim-key]", function (el) {
        el.setAttribute("data-dim", key ? (el.getAttribute("data-dim-key") === key ? "on" : "off") : "");
      }, group);
      each("[data-dim-for]", function (el) {
        el.setAttribute("data-dim-state", key ? (el.getAttribute("data-dim-for") === key ? "on" : "off") : "");
      }, group);
      var out = group.querySelector("[data-dim-out]");
      if (out) {
        var src = key && group.querySelector('[data-dim-for="' + key + '"]');
        out.textContent = src ? (src.getAttribute("data-dim-text") || "") : "";
      }
    }
    function keyOf(t) { return t.getAttribute("data-dim-for") || t.getAttribute("data-dim-key"); }
    function pin(key) {
      pinned = key;
      each("button[data-dim-for]", function (x) {
        x.setAttribute("aria-pressed", String(x.getAttribute("data-dim-for") === pinned));
      }, group);
      set(pinned);
    }
    group.addEventListener("pointerover", function (e) {
      var t = e.target.closest("[data-dim-for],[data-dim-key]");
      if (t) set(keyOf(t));
    });
    group.addEventListener("pointerout", function (e) {
      if (e.target.closest("[data-dim-for],[data-dim-key]")) set(pinned);
    });
    group.addEventListener("focusin", function (e) {
      var t = e.target.closest("[data-dim-for],[data-dim-key]");
      if (t) set(keyOf(t));
    });
    group.addEventListener("focusout", function () { set(pinned); });
    group.addEventListener("click", function (e) {
      var b = e.target.closest("button[data-dim-for]");
      if (b) pin(pinned === b.getAttribute("data-dim-for") ? null : b.getAttribute("data-dim-for"));
    });
    group.addEventListener("keydown", function (e) {
      if (e.key === "Escape" && pinned) pin(null);
    });
    var p = q.get("pin");
    if (p && group.querySelector('button[data-dim-for="' + p + '"]')) pin(p);
  }

  /* ==== Contagem (.count[data-to]): visual; o valor final está no DOM desde o início ======== */
  function fmt(v, unit) {
    if (unit === "hm") {
      var h = Math.floor(v / 60), m = Math.round(v % 60);
      if (m === 60) { h += 1; m = 0; }
      return h ? h + " h" + (m ? " " + (m < 10 ? "0" : "") + m : "") : m + " min";
    }
    if (unit === "pct") return Math.round(v) + " %";
    return String(Math.round(v));
  }
  function countTo(el, to, dur) {
    var unit = el.getAttribute("data-unit") || "int";
    var from = parseFloat(el.getAttribute("data-from") || "0");
    var vis = el.querySelector("[aria-hidden]") || el;
    var sr = el.querySelector(".visually-hidden");
    el.setAttribute("data-from", String(to));
    if (sr) sr.textContent = fmt(to, unit);
    if (reduce.matches || !dur) { vis.textContent = fmt(to, unit); return; }
    var t0 = performance.now();
    (function frame(t) {
      var p = Math.min(1, (t - t0) / dur);
      vis.textContent = fmt(from + (to - from) * (1 - Math.pow(1 - p, 3)), unit);
      if (p < 1) requestAnimationFrame(frame);
    })(t0);
  }

  /* ==== Aviso com desfazer (.toast) ======================================================= */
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
      /* Pausa enquanto o ponteiro ou o foco estão no aviso. */
      toastEl.addEventListener("pointerenter", function () { clearTimeout(toastTimer); });
      toastEl.addEventListener("focusin", function () { clearTimeout(toastTimer); });
      toastEl.addEventListener("pointerleave", arm);
      toastEl.addEventListener("focusout", arm);
      toastEl.querySelector(".toast__undo").addEventListener("click", undo);
    }
    var btn = toastEl.querySelector(".toast__undo");
    toastEl.querySelector(".toast__text").innerHTML = html;
    btn.hidden = !undoLabel;
    btn.textContent = undoLabel || "";
    lastUndo = onUndo ? { label: undoLabel, fn: onUndo } : null;
    toastEl.__life = life || (undoLabel ? ms("--toast-life", 8000) : 5000);
    toastPlace();
    toastEl.classList.add("is-open");
    arm();
    document.dispatchEvent(new CustomEvent("tp:undo-change", { detail: lastUndo }));
  }
  /* O aviso entra no DOM logo depois de quem está com o foco (revisão B6 M6, como o Mês já fazia):
     o próximo Tab chega ao "Desfazer". Só dentro do <main> e quando nenhum ancestral vira
     referência do position: fixed (transform, filter, contain, container-type); senão, fim do <body>. */
  function toastPlace() {
    var a = document.activeElement, ok = a && a !== document.body && a.closest("main") && !a.closest("dialog");
    for (var p = ok ? a.parentElement : null; ok && p && p !== document.body; p = p.parentElement) {
      var c = getComputedStyle(p);
      if (c.transform !== "none" || c.filter !== "none" || c.perspective !== "none" || /layout|paint|strict|content/.test(c.contain) ||
        (c.containerType && c.containerType !== "normal") || /transform|filter|perspective/.test(c.willChange)) ok = false;
    }
    if (ok) { if (a.nextElementSibling !== toastEl) a.insertAdjacentElement("afterend", toastEl); }
    else if (toastEl.parentElement !== document.body) document.body.appendChild(toastEl);
  }
  /* O desfazer sobrevive ao aviso: fica no Ctrl+Z (e no menu do ritual) até a próxima ação. */
  function undo() {
    if (!lastUndo) return;
    var u = lastUndo;
    lastUndo = null;
    document.dispatchEvent(new CustomEvent("tp:undo-change", { detail: null }));
    u.fn();
  }
  document.addEventListener("keydown", function (e) {
    if ((e.ctrlKey || e.metaKey) && !e.shiftKey && e.key.toLowerCase() === "z" && lastUndo && !isField(e.target)) {
      e.preventDefault();
      undo();
    }
  });

  /* ==== Céu vivo (.live-sky) ============================================================== */
  /* Atributos: data-lat, data-lng, data-utc-offset (minutos), data-date (AAAA-MM-DD),
     data-time (HH:MM; sem ele, o relógio), data-clima (limpo|nublado|chuva|neblina),
     data-city (nome para o leitor). A escala do dia vem de --h0 e --hours no próprio bloco. */
  var HORIZON_Y = 54, TOP_Y = 9; /* % da altura do céu: linha das colinas e teto do sol */
  var CLIMA_FALA = { limpo: "céu limpo", nublado: "nublado", chuva: "chuva", neblina: "neblina" };
  function pad(n) { return String(n).padStart(2, "0"); }
  function hhmm(min) { min = Math.round(min); return pad(Math.floor(min / 60) % 24) + ":" + pad(min % 60); }
  function token(n) { return getComputedStyle(root).getPropertyValue("--" + n).trim(); }

  function skyDay(el) {
    var lat = parseFloat(el.dataset.lat), lng = parseFloat(el.dataset.lng), off = parseFloat(el.dataset.utcOffset || "0");
    var key = [el.dataset.date, lat, lng, off].join("|");
    if (el.__day && el.__day.key === key) return el.__day;
    var mid = Ceu.localMidnight(el.dataset.date, off), t = Ceu.times(el.dataset.date, lat, lng);
    var cs = getComputedStyle(el), h0 = parseFloat(cs.getPropertyValue("--h0")) || 5, hours = parseFloat(cs.getPropertyValue("--hours")) || 18;
    var noonAlt = Ceu.altitude(t.meioDia, lat, lng), pts = [];
    for (var m = h0 * 60; m <= (h0 + hours) * 60; m += 10) {
      var a = Ceu.altitude(mid + m * 60000, lat, lng);
      if (a > -1) pts.push(((m / 60 - h0) / hours * 1000).toFixed(1) + "," + (sunY(a, noonAlt) * 10).toFixed(1));
    }
    var local = function (x) { return x === null ? null : (x - mid) / 60000; };
    el.__day = { key: key, lat: lat, lng: lng, mid: mid, t: t, noonAlt: noonAlt, h0: h0, hours: hours, local: local, arc: pts.join(" ") };
    var arc = el.querySelector(".live-sky__arc polyline");
    if (arc) arc.setAttribute("points", el.__day.arc);
    return el.__day;
  }
  function sunY(alt, noonAlt) { return HORIZON_Y - alt / noonAlt * (HORIZON_Y - TOP_Y); }

  function skyNowMin(el) {
    if (el.__min != null) return el.__min;
    var t = el.dataset.time;
    if (t) { var p = t.split(":"); return +p[0] * 60 + +p[1]; }
    var off = parseFloat(el.dataset.utcOffset || "0"), now = new Date();
    return ((now.getUTCHours() * 60 + now.getUTCMinutes() + off) % 1440 + 1440) % 1440;
  }
  function skyUpdate(el) {
    if (typeof Ceu === "undefined") return;
    var d = skyDay(el), min = skyNowMin(el), clima = el.dataset.clima || "limpo";
    var at = d.mid + min * 60000, alt = Ceu.altitude(at, d.lat, d.lng), morning = at < d.t.meioDia;
    var s = Ceu.sky(alt, morning, function (n) { return token(n); }, clima, parseFloat(token("ceu-tema-escurece")) || 0);
    var veiled = clima === "limpo" ? 1 : clima === "neblina" ? 0.5 : clima === "nublado" ? 0.45 : 0.25;
    var mo = Ceu.moon(at, d.lat, d.lng);
    var night = Math.max(0, Math.min(1, (-alt - 4) / 8));
    var moonUp = mo.altitude > 0 ? 1 : 0;
    var v = {
      "--at": (min / 60).toFixed(4),
      "--sky-top": s.alto, "--sky-mid": s.meio, "--sky-low": s.baixo, "--sky-glow": s.brilho, "--sky-glow-p": s.brilhoP.toFixed(3),
      "--hill-far": s["colina-longe"], "--hill-mid": s["colina-meio"], "--hill-near": s["colina-perto"], "--sky-path": s.caminho, "--sky-ink": s.tinta,
      "--sun-color": Ceu.mix(token("ceu-sol-baixo"), token("ceu-sol-alto"), Math.max(0, Math.min(1, alt / 35))),
      "--sun-y": sunY(Math.max(alt, -6), d.noonAlt).toFixed(2) + "%",
      "--glow-y": Math.min(sunY(alt, d.noonAlt), HORIZON_Y).toFixed(2) + "%",
      "--sun-op": (alt > -1 ? veiled : 0).toFixed(2),
      "--moon-y": sunY(Math.max(mo.altitude, 0), 90).toFixed(2) + "%",
      "--moon-op": (moonUp * Math.max(night, 0.35 * (alt < 6 ? 1 : 0)) * (clima === "limpo" ? 1 : 0.35)).toFixed(2),
      "--moon-lit": String((mo.waxing ? 1 : -1) * (d.lat < 0 ? 1 : -1) * mo.fraction),
      "--stars-op": (night * (clima === "limpo" ? 0.9 : clima === "neblina" ? 0.2 : 0)).toFixed(2),
      "--cloud": clima === "chuva" ? Ceu.mix(s.meio, token("ceu-nuvem-chuva"), 0.35) : Ceu.mix(s.meio, token("ceu-nuvem-clara"), 0.45),
      "--fog": Ceu.mix(token("nevoa"), s.veu, s.veuP * 0.9),
      "--rain": Ceu.mix(s.baixo, token("ceu-nuvem-clara"), 0.5)
    };
    for (var k in v) el.style.setProperty(k, v[k]);
    el.setAttribute("data-phase", s.nome);
    el.__ink = s.tintaContraste;

    var label = el.querySelector(".live-sky__now-label");
    if (label) {
      label.textContent = "agora " + hhmm(min);
      /* Vira para a esquerda da linha perto do fim da escala ou quando não cabe à direita (H1a §8.2). */
      label.classList.remove("live-sky__now-label--end");
      var lr = label.getBoundingClientRect(), fr = el.getBoundingClientRect();
      label.classList.toggle("live-sky__now-label--end", min / 60 > d.h0 + d.hours - 2.5 || lr.right > fr.right - 8);
    }
    /* Nascer e pôr: o rótulo só aparece quando a tinta passa 4,5:1 no chão (texto pequeno). */
    [[".live-sky__tick--rise", d.local(d.t.nascer), "nasce "], [".live-sky__tick--set", d.local(d.t.por), "põe "]].forEach(function (x) {
      var tk = el.querySelector(x[0]);
      if (!tk) return;
      var inside = x[1] !== null && x[1] / 60 > d.h0 && x[1] / 60 < d.h0 + d.hours;
      tk.hidden = !inside;
      if (!inside) return;
      tk.style.setProperty("--t", (x[1] / 60).toFixed(4));
      tk.querySelector("span").textContent = s.tintaContraste >= 4.5 ? x[2] + hhmm(x[1]) : "";
    });
    /* Pontas de sono (.live-sky__end): quando o rótulo do sol encosta na ponta, o do sol fica só
       com o tique e o ícone; a hora dele está no nome do céu e em "Céu de hoje" (H1a §7.1). */
    [[".live-sky__tick--rise", ".live-sky__end--wake"], [".live-sky__tick--set", ".live-sky__end--bed"]].forEach(function (pair) {
      var tk = el.querySelector(pair[0]), end = el.querySelector(pair[1]), txt = tk && tk.querySelector("span");
      if (!tk || !end || !txt || tk.hidden || !txt.textContent) return;
      var a = tk.getBoundingClientRect(), b = end.getBoundingClientRect();
      if (a.right + 6 > b.left && b.right + 6 > a.left) txt.textContent = "";
    });
    var where = alt >= 0 ? Math.round(alt) + "° acima do horizonte" : Math.round(-alt) + "° abaixo do horizonte";
    var scene = el.querySelector(".live-sky__scene");
    if (scene) {
      scene.setAttribute("aria-label", "Céu às " + hhmm(min) + (el.dataset.city ? " em " + el.dataset.city : "") + ": " +
        s.nome.toLowerCase() + ", sol " + where + ", " + (CLIMA_FALA[clima] || clima) +
        (moonUp ? ", lua " + Math.round(mo.fraction * 100) + "% iluminada" : "") +
        ". Sol nasce " + hhmm(d.local(d.t.nascer)) + " e se põe " + hhmm(d.local(d.t.por)) + ".");
    }
    skyLabels(el);
    el.dispatchEvent(new CustomEvent("tp:sky", { detail: { nome: s.nome, morning: morning, alt: alt, ink: s.tintaContraste, moon: mo, min: min, t: d.t, local: d.local } }));
  }
  /* Nomes de fora dos blocos (ui-kit.css, F3a): da esquerda para a direita. Quando um nome encosta
     no anterior, o anterior é cortado com reticências até caber (se sobrarem 56 px); senão, o de
     depois fica escondido. O que passa da borda direita alinha pelo fim do bloco ou é cortado, e o
     que cruza a linha do "agora" para antes dela quando sobram 48 px. */
  function skyLabels(el) {
    var day = el.querySelector(".live-sky__day"), last = -Infinity, prev = null, GAP = 6;
    if (!day) return;
    var edge = day.getBoundingClientRect().right, now = day.querySelector(".live-sky__now");
    var nowX = now ? now.getBoundingClientRect().left : -Infinity;
    Array.prototype.map.call(day.querySelectorAll(".live-sky__block > span"), function (sp) {
      sp.removeAttribute("data-label-off");
      sp.style.removeProperty("left");
      sp.style.removeProperty("right");
      sp.style.removeProperty("max-width");
      return sp;
    }).filter(function (sp) {
      return sp.offsetParent && getComputedStyle(sp).position === "absolute";
    }).map(function (sp) {
      return { sp: sp, r: sp.getBoundingClientRect() };
    }).sort(function (a, b) { return a.r.left - b.r.left; }).forEach(function (x) {
      var sp = x.sp, r = x.r;
      if (r.left < last + GAP) {
        var room = r.left - GAP - prev.left;
        if (room < 56) { sp.setAttribute("data-label-off", ""); return; }
        prev.sp.style.maxWidth = room + "px";
        last = prev.left + room;
      }
      if (r.right > edge) {
        sp.style.left = "auto";
        sp.style.right = "0";
        r = sp.getBoundingClientRect();
        if (r.left < last + GAP) {
          sp.style.removeProperty("left");
          sp.style.removeProperty("right");
          sp.style.maxWidth = Math.max(0, edge - x.r.left) + "px";
          r = sp.getBoundingClientRect();
        }
      }
      if (r.left < nowX && r.right > nowX - GAP && nowX - GAP - r.left >= 48) {
        sp.style.maxWidth = (nowX - GAP - r.left) + "px";
        r = sp.getBoundingClientRect();
      }
      last = r.right;
      prev = { sp: sp, left: r.left };
    });
  }
  function initSky(el) {
    var stars = el.querySelector(".live-sky__stars");
    if (stars && !stars.childNodes.length) {
      /* Posições fixas (semente), só no alto do céu. */
      var seed = 7, out = "";
      var rnd = function () { seed = (seed * 16807) % 2147483647; return seed / 2147483647; };
      for (var i = 0; i < 46; i++) out += '<circle cx="' + (rnd() * 1440).toFixed(0) + '" cy="' + (8 + rnd() * 140).toFixed(0) + '" r="' + (0.8 + rnd() * 1.1).toFixed(1) + '"/>';
      stars.innerHTML = out;
    }
    skyUpdate(el);
    /* Blocos que aparecem ou mudam (prévia do encaixe, tarefa encaixada): refaz os nomes de fora. */
    var queued = false;
    new MutationObserver(function (recs) {
      /* As mudanças que o próprio skyLabels faz nos nomes não contam. */
      if (queued || recs.every(function (m) { return m.target.matches && m.target.matches(".live-sky__block > span"); })) return;
      queued = true;
      requestAnimationFrame(function () { queued = false; skyLabels(el); });
    }).observe(el.closest(".stage") || el, { attributes: true, subtree: true, childList: true, attributeFilter: ["class", "style", "hidden"] });
    /* Sem hora fixa, o céu segue o relógio: um recálculo por minuto (não é animação). */
    if (!el.dataset.time) setInterval(function () { skyUpdate(el); }, 60000);
  }

  /* ==== API e início ====================================================================== */
  window.tp = {
    nav: { set: navSet, next: navNext, side: navSide, sync: navSync },
    theme: { set: themeSet, pref: themePref, dark: themeDark, sync: themeSync },
    openSheet: openSheet, toast: toast, undo: undo, hasUndo: function () { return !!lastUndo; },
    count: countTo, fmt: fmt,
    sky: {
      update: skyUpdate,
      set: function (el, opts) {
        if (opts.min != null) el.__min = opts.min;
        if (opts.clima) el.dataset.clima = opts.clima;
        skyUpdate(el);
      }
    }
  };
  function init() {
    document.body.appendChild(tip);
    navSync();
    themeSync();
    each("[data-dim-group]", initDim);
    var reveal = ms("--motion-reveal", 600);
    each(".count[data-to]", function (el) {
      var delay = parseInt(el.getAttribute("data-delay") || "0", 10);
      var dur = el.hasAttribute("data-dur") ? parseInt(el.getAttribute("data-dur"), 10) : reveal;
      setTimeout(function () { countTo(el, parseFloat(el.getAttribute("data-to")), dur); }, delay);
    });
    /* Contagem adiada (.count[data-count-to]): número fora do primeiro quadro conta quando 40% dele
       entra na vista, uma vez (H1d: Ano e Prateleira). O grupo de um bloco conta junto. */
    var later = document.querySelectorAll(".count[data-count-to]");
    function startLater(el) {
      var to = parseFloat(el.getAttribute("data-count-to"));
      el.removeAttribute("data-count-to");
      el.setAttribute("data-to", String(to));
      countTo(el, to, reveal);
    }
    if ("IntersectionObserver" in window) {
      var io = new IntersectionObserver(function (entries) {
        entries.forEach(function (en) { if (en.isIntersecting) { io.unobserve(en.target); startLater(en.target); } });
      }, { threshold: 0.4 });
      Array.prototype.forEach.call(later, function (el) { io.observe(el); });
    } else Array.prototype.forEach.call(later, startLater);
    /* Decisão 15: até 719 px o próximo passo vem logo depois da manchete. Muda no DOM, e não com
       order, para o Tab e o leitor de tela seguirem a vista; a partir de 720 px volta para depois do
       palco. Uma tela que precise do contrário marca .next-step[data-next-stay]; um próximo passo
       dentro de outro bloco (o Encerramento) sobe só se marcado com [data-next-first]. */
    var head = document.querySelector(".page > .headline");
    var next = document.querySelector(".page > .next-step, .page .next-step[data-next-first]");
    if (head && next && !next.hasAttribute("data-next-stay")) {
      var home = document.createComment(" lugar do próximo passo a partir de 720 px ");
      next.parentNode.insertBefore(home, next);
      var narrow = matchMedia("(max-width: 719px)");
      var placeNext = function () {
        if (narrow.matches) head.parentNode.insertBefore(next, head.nextSibling);
        else home.parentNode.insertBefore(next, home.nextSibling);
      };
      placeNext();
      narrow.addEventListener("change", placeNext);
    }
    each(".live-sky", initSky);
    /* A largura muda o que cabe (rótulo do "agora", rótulos de nascer e pôr): recalcula. */
    addEventListener("resize", function () { each(".live-sky", skyUpdate); });
    /* O céu depende do tema (--ceu-tema-escurece): recalcula quando o tema troca. */
    new MutationObserver(function () { each(".live-sky", skyUpdate); }).observe(root, { attributes: true, attributeFilter: ["data-theme"] });
    var open = q.get("open");
    if (open) setTimeout(function () { openSheet(open, null); }, 50);
  }
  if (document.readyState === "loading") document.addEventListener("DOMContentLoaded", init); else init();
})();
