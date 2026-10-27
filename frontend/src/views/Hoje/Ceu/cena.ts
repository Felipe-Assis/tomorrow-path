// O que o palco do Hoje escreve a cada hora: cores calculadas (--sky-*, --hill-*), sol, lua,
// estrelas, o nome do céu para o leitor e os horários do "Céu de hoje" (R10 §2 a §4; MASTER §5.4).
// Adaptado de design-system/tomorrow-path/ui-kit.js (skyUpdate e skyDay, K4), com a SunCalc.
import { RIO, moon, roundMinute, sunAltitude, sunDay, type Place } from "../../../lib/sol";
import { LINE_HOURS, LINE_START_HOUR, hm } from "../model";
import { mix, sky, type Clima, type Token } from "./cor";

/** % da altura do palco: linha das colinas e teto do sol (ui-kit.js). */
const HORIZON_Y = 54;
const TOP_Y = 9;

const SPEECH: Record<Clima, string> = {
  limpo: "céu limpo", "nublado-leve": "poucas nuvens", nublado: "nublado", chuva: "chuva", neblina: "neblina",
};
/** Quanto o tempo vela o sol (ui-kit.js). */
const VEIL: Record<Clima, number> = { limpo: 1, "nublado-leve": 0.7, nublado: 0.45, neblina: 0.5, chuva: 0.25 };

export interface SunTick {
  hour: number;
  text: string;
}

export interface Scene {
  nome: string;
  contraste: number;
  label: string;
  vars: Record<string, string>;
  arc: string;
  rise: SunTick | null;
  set: SunTick | null;
  rows: [string, string][];
  moon: string;
}

function midnight(date: string, place: Place): number {
  const [y, m, d] = date.split("-").map(Number);
  return Date.UTC(y, m - 1, d) - place.utcOffset * 60000;
}

const sunY = (alt: number, noon: number) => HORIZON_Y - (alt / noon) * (HORIZON_Y - TOP_Y);

/** `clima` null: sem leitura do tempo, o céu fica só com a hora e o nome não fala do clima. */
export function scene(date: string, at: Date, clima: Clima | null, token: Token, place: Place = RIO): Scene {
  const sun = sunDay(date, place);
  const start = midnight(date, place);
  const hourOf = (value: Date) => (value.getTime() - start) / 3600000;
  const look = clima ?? "limpo";
  const alt = sunAltitude(at, place);
  const noon = sun.meioDia ? sunAltitude(sun.meioDia, place) : 90;
  const s = sky(alt, !sun.meioDia || at < sun.meioDia, token, look, Number(token("ceu-tema-escurece")) || 0);
  const lua = moon(at, place);
  const night = Math.max(0, Math.min(1, (-alt - 4) / 8));
  const moonUp = lua.altitude > 0 ? 1 : 0;
  const arc: string[] = [];
  for (let minute = LINE_START_HOUR * 60; minute <= (LINE_START_HOUR + LINE_HOURS) * 60; minute += 10) {
    const a = sunAltitude(new Date(start + minute * 60000), place);
    if (a > -1) arc.push(`${(((minute / 60 - LINE_START_HOUR) / LINE_HOURS) * 1000).toFixed(1)},${(sunY(a, noon) * 10).toFixed(1)}`);
  }
  const vars: Record<string, string> = {
    "--sun-at": hourOf(at).toFixed(4),
    "--sky-top": s.alto, "--sky-mid": s.meio, "--sky-low": s.baixo, "--sky-glow": s.brilho, "--sky-glow-p": s.brilhoP.toFixed(3),
    "--hill-far": s.longe, "--hill-mid": s.colina, "--hill-near": s.chao, "--sky-path": s.caminho, "--sky-ink": s.tinta,
    "--sun-color": mix(token("ceu-sol-baixo"), token("ceu-sol-alto"), Math.max(0, Math.min(1, alt / 35))),
    "--sun-y": `${sunY(Math.max(alt, -6), noon).toFixed(2)}%`,
    "--glow-y": `${Math.min(sunY(alt, noon), HORIZON_Y).toFixed(2)}%`,
    "--sun-op": (alt > -1 ? VEIL[look] : 0).toFixed(2),
    "--moon-y": `${sunY(Math.max(lua.altitude, 0), 90).toFixed(2)}%`,
    "--moon-op": (moonUp * Math.max(night, alt < 6 ? 0.35 : 0) * (look === "limpo" ? 1 : 0.35)).toFixed(2),
    "--moon-lit": String((lua.waxing ? 1 : -1) * (place.lat < 0 ? 1 : -1) * lua.fraction),
    "--stars-op": (night * (look === "limpo" ? 0.9 : look === "neblina" ? 0.2 : 0)).toFixed(2),
    "--cloud": look === "chuva" ? mix(s.meio, token("ceu-nuvem-chuva"), 0.35) : mix(s.meio, token("ceu-nuvem-clara"), 0.45),
    "--fog": mix(token("nevoa"), s.veu, s.veuP * 0.9),
    "--rain": mix(s.baixo, token("ceu-nuvem-clara"), 0.5),
  };
  const text = (value: Date | null) => (value ? hm(roundMinute(value)!) : "não acontece hoje");
  const tick = (value: Date | null): SunTick | null => {
    if (!value) return null;
    const hour = hourOf(value);
    return hour > LINE_START_HOUR && hour < LINE_START_HOUR + LINE_HOURS ? { hour, text: text(value) } : null;
  };
  const where = alt >= 0 ? `${Math.round(alt)}° acima do horizonte` : `${Math.round(-alt)}° abaixo do horizonte`;
  const moonText = `Lua ${lua.waxing ? "crescente" : "minguante"}, ${Math.round(lua.fraction * 100)}% iluminada`;
  const label = `Céu às ${hm(at)} no ${place.city}: ${s.nome.toLowerCase()}, sol ${where}` +
    (clima ? `, ${SPEECH[clima]}` : "") + (Number(vars["--moon-op"]) > 0 ? `, lua ${Math.round(lua.fraction * 100)}% iluminada` : "") +
    `. Sol nasce ${text(sun.nascer)} e se põe ${text(sun.por)}.`;
  return {
    nome: s.nome, contraste: s.contraste, label, vars, arc: arc.join(" "),
    rise: tick(sun.nascer), set: tick(sun.por), moon: moonText,
    rows: [
      [text(sun.aurora), "Começa a clarear"], [text(sun.nascer), "Sol nasce"], [text(sun.fimDaHoraDourada), "Fim da hora dourada"],
      [text(sun.meioDia), "Sol mais alto"], [text(sun.horaDourada), "Começa a hora dourada"], [text(sun.por), "Sol se põe"],
      [text(sun.crepusculo), "Escurece"],
    ],
  };
}
