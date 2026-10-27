// Cor do céu vivo (R10 §2, §3.4; MASTER §5.4). Adaptado de design-system/tomorrow-path/ceu.js
// (parte de cor, K4), sem a conta do sol, que aqui vem da SunCalc (src/lib/sol.ts). Os valores
// chegam dos tokens --ceu-*, --colina-*, --clima-* pelo `token`; nada de cor fica neste arquivo.
import type { components } from "../../../api/types";

export type Token = (name: string) => string;
export type Clima = "limpo" | "nublado-leve" | "nublado" | "chuva" | "neblina";
type WeatherSky = components["schemas"]["WeatherPoint"]["sky"];

/** Leitura da 2.9 para o céu; sem leitura, o céu segue só a hora (R10 §3.3). */
export function climaOf(value: WeatherSky | null | undefined): Clima {
  return value === "nublado_leve" ? "nublado-leve" : value ?? "limpo";
}

function rgb(hex: string): number[] {
  let value = hex.trim().replace("#", "");
  if (value.length === 3) value = value.replace(/./g, "$&$&");
  const n = parseInt(value, 16);
  return [(n >> 16) & 255, (n >> 8) & 255, n & 255];
}
const lin = (c: number) => (c /= 255) <= 0.04045 ? c / 12.92 : ((c + 0.055) / 1.055) ** 2.4;
function unlin(c: number): number {
  c = c <= 0.0031308 ? 12.92 * c : 1.055 * c ** (1 / 2.4) - 0.055;
  return Math.round(Math.max(0, Math.min(1, c)) * 255);
}

export function toOklab(hex: string): number[] {
  const [r, g, b] = rgb(hex).map(lin);
  const l = Math.cbrt(0.4122214708 * r + 0.5363325363 * g + 0.0514459929 * b);
  const m = Math.cbrt(0.2119034982 * r + 0.6806995451 * g + 0.1073969566 * b);
  const s = Math.cbrt(0.0883024619 * r + 0.2817188376 * g + 0.6299787005 * b);
  return [0.2104542553 * l + 0.793617785 * m - 0.0040720468 * s, 1.9779984951 * l - 2.428592205 * m + 0.4505937099 * s, 0.0259040371 * l + 0.7827717662 * m - 0.808675766 * s];
}

function fromOklab([L, A, B]: number[]): string {
  const l = (L + 0.3963377774 * A + 0.2158037573 * B) ** 3;
  const m = (L - 0.1055613458 * A - 0.0638541728 * B) ** 3;
  const s = (L - 0.0894841775 * A - 1.291485548 * B) ** 3;
  const out = [4.0767416621 * l - 3.3077115913 * m + 0.2309699292 * s, -1.2684380046 * l + 2.6097574011 * m - 0.3413193965 * s, -0.0041960863 * l - 0.7034186147 * m + 1.707614701 * s];
  return "#" + out.map((v) => unlin(v).toString(16).padStart(2, "0")).join("");
}

export function mix(a: string, b: string, t: number): string {
  if (t <= 0) return a.trim();
  if (t >= 1) return b.trim();
  const A = toOklab(a), B = toOklab(b);
  return fromOklab(A.map((v, i) => v + (B[i] - v) * t));
}

/** O "tempo fechado": tira cor (d) e luz (k) em OKLab. */
function shade(hex: string, d: number, k: number): string {
  if (!d && !k) return hex.trim();
  const [L, A, B] = toOklab(hex);
  return fromOklab([Math.max(0, Math.min(1, L * (1 - k))), A * (1 - d), B * (1 - d)]);
}

function luminance(hex: string): number {
  const [r, g, b] = rgb(hex).map(lin);
  return 0.2126 * r + 0.7152 * g + 0.0722 * b;
}

export function contrast(a: string, b: string): number {
  const x = luminance(a), y = luminance(b);
  return (Math.max(x, y) + 0.05) / (Math.min(x, y) + 0.05);
}

const MORNING = ["noite", "hora-azul", "aurora", "dourada", "dia"];
const EVENING = ["noite", "hora-azul-tarde", "ocaso", "dourada-tarde", "dia"];
const STOP: Record<string, string> = {
  noite: "noite", "hora-azul": "hora-azul", "hora-azul-tarde": "hora-azul", aurora: "aurora", ocaso: "aurora",
  dourada: "dourada", "dourada-tarde": "dourada", dia: "dia",
};

/** Nome da fase para o leitor, pelas fronteiras astronômicas (não pelas paradas de cor). */
export function phaseName(alt: number, morning: boolean): string {
  if (alt < -10) return "Noite";
  if (alt < -4) return "Hora azul";
  if (alt < -0.833) return morning ? "Aurora" : "Ocaso";
  if (alt < 6) return "Hora dourada";
  return "Dia";
}

export interface Sky {
  nome: string;
  alto: string;
  meio: string;
  baixo: string;
  veu: string;
  veuP: number;
  brilho: string;
  brilhoP: number;
  longe: string;
  colina: string;
  caminho: string;
  /** A colina mais perto, onde mora a linha do dia. */
  chao: string;
  tinta: string;
  contraste: number;
}

/** Quanto o clima tira; "poucas nuvens" é metade do nublado (R10 §3.4). */
function weatherOf(clima: Clima, token: Token): [number, number] {
  if (clima === "limpo") return [0, 0];
  const key = clima === "nublado-leve" ? "nublado" : clima;
  const half = clima === "nublado-leve" ? 0.5 : 1;
  return [Number(token(`clima-${key}-dessatura`)) * half, Number(token(`clima-${key}-escurece`)) * half];
}

export function sky(alt: number, morning: boolean, token: Token, clima: Clima, themeDim: number): Sky {
  const order = morning ? MORNING : EVENING;
  const at = order.map((phase) => Number(token(`ceu-parada-${STOP[phase]}`)));
  let i = 0;
  while (i < order.length - 2 && alt > at[i + 1]) i++;
  const t = Math.max(0, Math.min(1, (alt - at[i]) / (at[i + 1] - at[i])));
  const [a, b] = [order[i], order[i + 1]];
  const color = (part: string) => mix(token(`ceu-${a}-${part}`), token(`ceu-${b}-${part}`), t);
  const num = (part: string) => { const x = Number(token(`ceu-${a}-${part}`)); return x + (Number(token(`ceu-${b}-${part}`)) - x) * t; };
  const veu = color("veu"), veuP = num("veu-p");
  const [d, w] = weatherOf(clima, token);
  const k = w + themeDim;
  // O chão clareia com o sol alto: claro de dia, escuro no crepúsculo e à noite (K4).
  const from = Number(token("ceu-chao-claro-de")), to = Number(token("ceu-chao-claro-ate"));
  const light = Math.max(0, Math.min(1, (alt - from) / (to - from)));
  const near = mix(token("colina-perto"), token("colina-perto-dia"), light);
  const hill = (base: string) => shade(mix(base, veu, veuP), d * 0.6, k);
  let longe = hill(token("colina-longe"));
  if (clima === "neblina") longe = mix(longe, token("nevoa"), 0.55);
  const glow = clima === "limpo" ? 1 : clima === "neblina" ? 0.5 : 0.15;
  // Tinta da linha: a de maior contraste com o chão. Se nenhuma dá o piso (na passagem do escuro
  // para o claro), o chão se afasta da tinta, em passos, até dar.
  const clara = token("chao-tinta-clara").trim(), escura = token("chao-tinta-escura").trim();
  const piso = Number(token("ceu-chao-contraste-min")) || 3;
  const base = hill(near);
  let chao = base;
  let cl = contrast(clara, chao), cd = contrast(escura, chao);
  const tinta = cl >= cd ? clara : escura, oposta = tinta === clara ? escura : clara;
  for (let n = 1; n <= 20 && Math.max(cl, cd) < piso; n++) {
    chao = mix(base, oposta, n * 0.05);
    cl = contrast(clara, chao);
    cd = contrast(escura, chao);
  }
  return {
    nome: phaseName(alt, morning),
    alto: shade(color("alto"), d, k), meio: shade(color("meio"), d, k), baixo: shade(color("baixo"), d, k),
    veu, veuP, brilho: color("brilho"), brilhoP: num("brilho-p") * glow,
    longe, colina: hill(token("colina-meio")), caminho: hill(token("caminho")),
    chao, tinta, contraste: tinta === clara ? cl : cd,
  };
}
