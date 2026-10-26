/* Escolhas lembradas, aplicadas no <head> antes do CSS para não piscar o Dia ao recarregar a Noite
   (MASTER invariante 6). Arquivo local, não script inline, por causa da CSP (script-src 'self').
   Mesmas regras do src/app/theme.ts: Noite só por escolha; atalho de uma tecla ligado por padrão. */
(function () {
  var root = document.documentElement;
  try {
    if (localStorage.getItem("tp.theme") === "dark") root.setAttribute("data-theme", "dark");
    var nav = localStorage.getItem("tp.nav");
    if (["full", "rail", "hidden"].includes(nav)) root.setAttribute("data-nav", nav);
    if (localStorage.getItem("tp.navSide") === "right") root.setAttribute("data-nav-side", "right");
    if (localStorage.getItem("tp.keys") === "off") root.setAttribute("data-keys", "off");
  } catch {
    // Sem armazenamento vale o padrão do index.html.
  }
})();
