const sala = document.body.dataset.sala, chave = "apresentacao-" + sala;
let votos = {}; try { votos = JSON.parse(localStorage.getItem(chave)) || {}; } catch {}
const guardar = () => { try { localStorage.setItem(chave, JSON.stringify(votos)); } catch {} };
const cenas = [...document.querySelectorAll(".cena")], placar = document.querySelector(".placar span");
const contar = () => { const n = Object.values(votos).filter(v => v.voto).length; placar.textContent = n ? `${n} de ${cenas.length} avaliadas` : "Avalie enquanto olha"; };

for (const cena of cenas) {
  const nota = cena.querySelector(".nota"), texto = nota.querySelector("textarea"), botoes = [...cena.querySelectorAll("[data-voto]")];
  const pintar = () => { const v = votos[cena.id] || {}; botoes.forEach(b => b.setAttribute("aria-pressed", String(b.dataset.voto === v.voto))); nota.hidden = !v.voto; };
  texto.value = votos[cena.id]?.nota || "";
  botoes.forEach(b => b.addEventListener("click", () => { const v = votos[cena.id] || {}; votos[cena.id] = { ...v, voto: v.voto === b.dataset.voto ? "" : b.dataset.voto }; guardar(); pintar(); contar(); }));
  texto.addEventListener("input", () => { votos[cena.id] = { ...votos[cena.id], nota: texto.value }; guardar(); });
  pintar();
}
contar();

document.querySelectorAll("div.passos").forEach(p => { const b = [...p.querySelectorAll("ol button")], f = [...p.querySelectorAll("figure")];
  b.forEach((x, i) => x.addEventListener("click", () => { b.forEach((y, k) => y.setAttribute("aria-pressed", String(k === i))); f.forEach((y, k) => { y.hidden = k !== i; }); })); });
document.querySelectorAll("div.compara").forEach(c => c.querySelector("input").addEventListener("input", e => c.style.setProperty("--corte", e.target.value + "%")));

const lupa = document.querySelector(".lupa"), grande = lupa.querySelector("img");
document.querySelectorAll(".abrir").forEach(b => b.addEventListener("click", () => { const i = b.querySelector("img"); grande.src = i.src; grande.alt = i.alt; lupa.showModal(); }));
lupa.addEventListener("click", () => lupa.close());

document.getElementById("copiar").addEventListener("click", async e => {
  const linhas = cenas.filter(c => votos[c.id]?.voto).map(c => { const v = votos[c.id]; return `- ${c.dataset.nome}: ${v.voto}${v.nota?.trim() ? ". " + v.nota.trim() : ""}`; });
  if (!linhas.length) { placar.textContent = "Marque uma funcionalidade primeiro"; return; }
  const texto = `Avaliação do ${document.body.dataset.nome}\n${linhas.join("\n")}`;
  try { await navigator.clipboard.writeText(texto); } catch { const t = document.createElement("textarea"); t.value = texto; document.body.append(t); t.select(); document.execCommand("copy"); t.remove(); }
  e.target.textContent = "Copiada"; setTimeout(() => { e.target.textContent = "Copiar avaliação"; }, 1800);
});
