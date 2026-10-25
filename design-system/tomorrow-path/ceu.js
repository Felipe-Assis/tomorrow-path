/* Céu vivo: altura do sol, posição e fase da lua e cor do céu, sem API e sem dependência.
   Promovido ao kit pela K3 a partir de docs/design/ceu-vivo/ceu.js (W1); os tokens estão em
   tokens.css (bloco "Céu vivo") e o bloco visual é o .live-sky do ui-kit.css.
   Sol: equações da planilha da NOAA (baseadas em Meeus, "Astronomical Algorithms"); erro de
   cerca de 1 min no nascer e no pôr entre as latitudes ±72°, o que basta para pintar um céu.
   No produto, a recomendação é a biblioteca SunCalc 2.x (BSD-2, também Meeus); este arquivo
   existe só para o protótipo não depender de nada. Detalhes em docs/research/10-ceu-vivo.md.
   Funciona no navegador (window.Ceu) e no Node (require) para medir contrastes. */
(function (root) {
  "use strict";
  var RAD = Math.PI / 180;

  /* ---------- Sol (NOAA) ---------- */
  function solar(ms) {
    var T = (ms / 86400000 + 2440587.5 - 2451545) / 36525;
    var L0 = (280.46646 + T * (36000.76983 + T * 0.0003032)) % 360;
    var M = (357.52911 + T * (35999.05029 - 0.0001537 * T)) * RAD;
    var e = 0.016708634 - T * (0.000042037 + 0.0000001267 * T);
    var C = Math.sin(M) * (1.914602 - T * (0.004817 + 0.000014 * T)) + Math.sin(2 * M) * (0.019993 - 0.000101 * T) + Math.sin(3 * M) * 0.000289;
    var omega = (125.04 - 1934.136 * T) * RAD;
    var lambda = (L0 + C - 0.00569 - 0.00478 * Math.sin(omega)) * RAD;
    var eps0 = 23 + (26 + (21.448 - T * (46.815 + T * (0.00059 - T * 0.001813))) / 60) / 60;
    var eps = (eps0 + 0.00256 * Math.cos(omega)) * RAD;
    var y = Math.pow(Math.tan(eps / 2), 2), L = L0 * RAD;
    return {
      decl: Math.asin(Math.sin(eps) * Math.sin(lambda)),
      /* equação do tempo, em minutos */
      eqTime: 4 / RAD * (y * Math.sin(2 * L) - 2 * e * Math.sin(M) + 4 * e * y * Math.sin(M) * Math.cos(2 * L) - 0.5 * y * y * Math.sin(4 * L) - 1.25 * e * e * Math.sin(2 * M))
    };
  }

  /* Refração atmosférica aproximada da NOAA, em graus, a partir da altura geométrica. */
  function refraction(h) {
    if (h > 85) return 0;
    var t = Math.tan(h * RAD), r;
    if (h > 5) r = 58.1 / t - 0.07 / Math.pow(t, 3) + 0.000086 / Math.pow(t, 5);
    else if (h > -0.575) r = 1735 + h * (-518.2 + h * (103.4 + h * (-12.79 + h * 0.711)));
    else r = -20.774 / t;
    return r / 3600;
  }

  /* Altura aparente do sol em graus (0 = horizonte, negativa abaixo dele). */
  function altitude(ms, lat, lng) {
    var s = solar(ms);
    var utcMin = ((ms / 60000) % 1440 + 1440) % 1440;
    var ha = ((utcMin + s.eqTime + 4 * lng) / 4 - 180) * RAD;
    var la = lat * RAD;
    var cosZ = Math.sin(la) * Math.sin(s.decl) + Math.cos(la) * Math.cos(s.decl) * Math.cos(ha);
    var h = 90 - Math.acos(Math.max(-1, Math.min(1, cosZ))) / RAD;
    return h + refraction(h);
  }

  /* Meia-noite local (ms UTC) de uma data "AAAA-MM-DD" num fuso fixo (minutos a leste de UTC). */
  function localMidnight(isoDate, utcOffsetMin) {
    var p = isoDate.split("-").map(Number);
    return Date.UTC(p[0], p[1] - 1, p[2]) - utcOffsetMin * 60000;
  }

  /* Instantes em que o sol cruza `angle` graus de manhã e à tarde, e o meio-dia solar.
     Duas iterações bastam para ficar dentro de segundos do valor da NOAA. */
  function crossing(utcDay, lat, lng, angle) {
    var la = lat * RAD, noon = utcDay + 12 * 3600000, rise = noon, set = noon;
    for (var i = 0; i < 2; i++) {
      noon = utcDay + (720 - 4 * lng - solar(noon).eqTime) * 60000;
      var f = function (t) {
        var s = solar(t);
        var c = (Math.sin(angle * RAD) - Math.sin(la) * Math.sin(s.decl)) / (Math.cos(la) * Math.cos(s.decl));
        return c < -1 || c > 1 ? null : Math.acos(c) / RAD * 4 * 60000;
      };
      var dr = f(rise), ds = f(set);
      rise = dr === null ? null : noon - dr;
      set = ds === null ? null : noon + ds;
      if (rise === null) break;
    }
    return { rise: rise, set: set, noon: noon };
  }

  /* As mesmas fronteiras da SunCalc (graus). */
  var EVENTS = [
    [-18, "fimDaNoite", "noite"],
    [-12, "auroraNautica", "crepusculoNautico"],
    [-6, "aurora", "crepusculo"],
    [-0.833, "nascer", "por"],
    [6, "fimDaHoraDourada", "horaDourada"]
  ];
  /* Devolve instantes (ms UTC); quem exibe converte para o fuso da cidade. */
  function times(isoDate, lat, lng) {
    var utcDay = localMidnight(isoDate, 0), out = {};
    EVENTS.forEach(function (ev) {
      var c = crossing(utcDay, lat, lng, ev[0]);
      out[ev[1]] = c.rise; out[ev[2]] = c.set; out.meioDia = c.noon;
    });
    return out;
  }


  /* ---------- Lua (baixa precisão, Meeus cap. 47 resumido; a mesma aproximação da SunCalc) ----------
     Erro de cerca de 1° na posição: basta para pôr a lua no céu certo e com a fase certa. */
  function moon(ms, lat, lng) {
    var d = ms / 86400000 - 10957.5; /* dias desde J2000,0 */
    var L = (218.316 + 13.176396 * d) * RAD, M = (134.963 + 13.064993 * d) * RAD, F = (93.272 + 13.22935 * d) * RAD;
    var l = L + 6.289 * RAD * Math.sin(M), b = 5.128 * RAD * Math.sin(F), e = 23.4397 * RAD;
    var ra = Math.atan2(Math.sin(l) * Math.cos(e) - Math.tan(b) * Math.sin(e), Math.cos(l));
    var dec = Math.asin(Math.sin(b) * Math.cos(e) + Math.cos(b) * Math.sin(e) * Math.sin(l));
    var lst = (280.16 + 360.9856235 * d) * RAD + lng * RAD; /* tempo sideral local */
    var H = lst - ra, la = lat * RAD;
    var alt = Math.asin(Math.sin(la) * Math.sin(dec) + Math.cos(la) * Math.cos(dec) * Math.cos(H)) / RAD;
    /* Fase: elongação entre sol e lua pela longitude eclíptica. */
    var Ms = (357.5291 + 0.98560028 * d) * RAD;
    var lsun = Ms + (1.9148 * Math.sin(Ms) + 0.02 * Math.sin(2 * Ms) + 0.0003 * Math.sin(3 * Ms)) * RAD + 102.9372 * RAD + Math.PI;
    var elong = Math.acos(Math.cos(b) * Math.cos(l - lsun));
    var fraction = (1 - Math.cos(elong)) / 2;
    var waxing = Math.sin(l - lsun) > 0;
    return { altitude: alt, fraction: fraction, waxing: waxing };
  }

  /* ---------- Cor (OKLab) ---------- */
  function hexToRgb(hex) {
    hex = hex.trim().replace("#", "");
    if (hex.length === 3) hex = hex.replace(/./g, "$&$&");
    var n = parseInt(hex, 16);
    return [(n >> 16) & 255, (n >> 8) & 255, n & 255];
  }
  function lin(c) { c /= 255; return c <= 0.04045 ? c / 12.92 : Math.pow((c + 0.055) / 1.055, 2.4); }
  function unlin(c) { c = c <= 0.0031308 ? 12.92 * c : 1.055 * Math.pow(c, 1 / 2.4) - 0.055; return Math.round(Math.max(0, Math.min(1, c)) * 255); }
  function toOklab(hex) {
    var c = hexToRgb(hex).map(lin);
    var l = Math.cbrt(0.4122214708 * c[0] + 0.5363325363 * c[1] + 0.0514459929 * c[2]);
    var m = Math.cbrt(0.2119034982 * c[0] + 0.6806995451 * c[1] + 0.1073969566 * c[2]);
    var s = Math.cbrt(0.0883024619 * c[0] + 0.2817188376 * c[1] + 0.6299787005 * c[2]);
    return [0.2104542553 * l + 0.793617785 * m - 0.0040720468 * s, 1.9779984951 * l - 2.428592205 * m + 0.4505937099 * s, 0.0259040371 * l + 0.7827717662 * m - 0.808675766 * s];
  }
  function fromOklab(o) {
    var l = Math.pow(o[0] + 0.3963377774 * o[1] + 0.2158037573 * o[2], 3);
    var m = Math.pow(o[0] - 0.1055613458 * o[1] - 0.0638541728 * o[2], 3);
    var s = Math.pow(o[0] - 0.0894841775 * o[1] - 1.291485548 * o[2], 3);
    var rgb = [4.0767416621 * l - 3.3077115913 * m + 0.2309699292 * s, -1.2684380046 * l + 2.6097574011 * m - 0.3413193965 * s, -0.0041960863 * l - 0.7034186147 * m + 1.707614701 * s];
    return "#" + rgb.map(function (v) { return unlin(v).toString(16).padStart(2, "0"); }).join("");
  }
  function mix(a, b, t) {
    var A = toOklab(a), B = toOklab(b);
    return fromOklab([A[0] + (B[0] - A[0]) * t, A[1] + (B[1] - A[1]) * t, A[2] + (B[2] - A[2]) * t]);
  }
  /* Tira cor (d) e luz (k) em OKLab: o "tempo fechado". */
  function weather(hex, d, k) {
    var o = toOklab(hex);
    return fromOklab([Math.max(0, Math.min(1, o[0] * (1 - k))), o[1] * (1 - d), o[2] * (1 - d)]);
  }
  function luminance(hex) {
    var c = hexToRgb(hex).map(lin);
    return 0.2126 * c[0] + 0.7152 * c[1] + 0.0722 * c[2];
  }
  function contrast(a, b) {
    var x = luminance(a), y = luminance(b);
    return (Math.max(x, y) + 0.05) / (Math.min(x, y) + 0.05);
  }

  /* ---------- Fases ---------- */
  var MORNING = ["noite", "hora-azul", "aurora", "dourada", "dia"];
  var EVENING = ["noite", "hora-azul-tarde", "ocaso", "dourada-tarde", "dia"];
  var STOP_OF = { "noite": "noite", "hora-azul": "hora-azul", "hora-azul-tarde": "hora-azul", "aurora": "aurora", "ocaso": "aurora", "dourada": "dourada", "dourada-tarde": "dourada", "dia": "dia" };
  var PARTS = ["alto", "meio", "baixo", "veu", "brilho"];
  var NUMS = ["veu-p", "brilho-p"];

  /* Nome da fase para o leitor, pelas fronteiras astronômicas (não pelas paradas de cor). */
  function phaseName(alt, morning) {
    if (alt < -10) return "Noite";
    if (alt < -4) return "Hora azul";
    if (alt < -0.833) return morning ? "Aurora" : "Ocaso";
    if (alt < 6) return "Hora dourada";
    return "Dia";
  }

  /* token(nome) devolve o valor cru de --nome. Lê ceu-tokens.css (no navegador, pelo CSS). */
  function sky(alt, morning, token, clima, themeDim) {
    var order = morning ? MORNING : EVENING;
    var at = order.map(function (p) { return parseFloat(token("ceu-parada-" + STOP_OF[p])); });
    var i = 0;
    while (i < order.length - 2 && alt > at[i + 1]) i++;
    var t = Math.max(0, Math.min(1, (alt - at[i]) / (at[i + 1] - at[i])));
    var a = order[i], b = order[i + 1], out = { t: t, de: a, para: b };
    PARTS.forEach(function (k) { out[k] = mix(token("ceu-" + a + "-" + k), token("ceu-" + b + "-" + k), t); });
    NUMS.forEach(function (k) {
      var x = parseFloat(token("ceu-" + a + "-" + k)), y = parseFloat(token("ceu-" + b + "-" + k));
      out[k.replace("-p", "P")] = x + (y - x) * t;
    });
    var d = 0, k = 0;
    if (clima && clima !== "limpo") { d = parseFloat(token("clima-" + clima + "-dessatura")); k = parseFloat(token("clima-" + clima + "-escurece")); }
    k += themeDim || 0;
    ["alto", "meio", "baixo"].forEach(function (p) { out[p] = weather(out[p], d, k); });
    /* Colinas e caminho: tinta da paisagem + véu da hora + o mesmo tempo fechado. */
    /* O chão (colina perto) clareia com o sol alto: claro de dia, escuro no crepúsculo e à noite. */
    var de = parseFloat(token("ceu-chao-claro-de")), ate = parseFloat(token("ceu-chao-claro-ate"));
    var claro = isNaN(de) || isNaN(ate) ? 0 : Math.max(0, Math.min(1, (alt - de) / (ate - de)));
    var perto = claro > 0 ? mix(token("colina-perto"), token("colina-perto-dia"), claro) : token("colina-perto");
    ["colina-longe", "colina-meio", "colina-perto", "caminho"].forEach(function (p) {
      out[p] = weather(mix(p === "colina-perto" ? perto : token(p), out.veu, out.veuP), d * 0.6, k);
    });
    if (clima === "neblina") out["colina-longe"] = mix(out["colina-longe"], token("nevoa"), 0.55);
    out.brilhoP *= clima === "limpo" || !clima ? 1 : clima === "neblina" ? 0.5 : 0.15;
    /* Tinta da linha do dia: a de maior contraste com o chão. No meio da passagem do escuro para o
       claro nenhuma das duas dá o piso; aí o chão se afasta da tinta, em passos, até dar. */
    var light = token("chao-tinta-clara").trim(), dark = token("chao-tinta-escura").trim();
    var piso = parseFloat(token("ceu-chao-contraste-min")) || 3;
    var chao = out["colina-perto"], cl = contrast(light, chao), cd = contrast(dark, chao);
    var tinta = cl >= cd ? light : dark, oposta = tinta === light ? dark : light;
    for (var n = 1; n <= 20 && Math.max(cl, cd) < piso; n++) {
      chao = mix(out["colina-perto"], oposta, n * 0.05);
      cl = contrast(light, chao); cd = contrast(dark, chao);
    }
    out["colina-perto"] = chao;
    out.tinta = tinta;
    out.tintaContraste = tinta === light ? cl : cd;
    out.nome = phaseName(alt, morning);
    return out;
  }

  var api = { altitude: altitude, moon: moon, times: times, localMidnight: localMidnight, sky: sky, mix: mix, contrast: contrast, weather: weather, phaseName: phaseName };
  if (typeof module !== "undefined" && module.exports) module.exports = api; else root.Ceu = api;
})(this);
