// Céu vivo do Hoje (F-53, WP 2.10): as camadas de ar, astro, paisagem e clima atrás da linha do
// dia (R10 §4; MASTER §5.4). Marcação adaptada de design-system/tomorrow-path/ui-kit.html
// ("Hoje: o céu vivo", K4): o React escreve as cores calculadas no palco, o CSS desenha.
import { useEffect, useMemo, useState, useSyncExternalStore, type CSSProperties } from "react";
import { Link, useLocation } from "react-router-dom";
import ActionLink from "../../../components/ActionLink";
import { climaOf, type Clima } from "./cor";
import { scene, type Scene } from "./cena";
import { DEMO_END, demoNote, parseDemo, skyTime, type Demo } from "./demo";
import type { Weather } from "../api";
import { focusHeading } from "../shared";
import "./Ceu.css";

/** O tema muda a janela (Noite escurece 10%): o céu recalcula quando data-theme muda. */
function subscribeTheme(change: () => void) {
  const observer = new MutationObserver(change);
  observer.observe(document.documentElement, { attributes: true, attributeFilter: ["data-theme"] });
  return () => observer.disconnect();
}
const themeOf = () => document.documentElement.dataset.theme ?? "light";

function readToken(name: string): string {
  return getComputedStyle(document.documentElement).getPropertyValue(`--${name}`).trim();
}

const reduceQuery = "(prefers-reduced-motion: reduce)";

/** Hora e tempo do céu: o relógio e a leitura da 2.9, ou a demonstração de Ajustes › Sobre.
 *  "Passar o dia" anda 100 min por segundo, uma vez, só sem movimento reduzido e com a aba à vista. */
function useSkyMoment(date: string, now: Date, weather: Weather | undefined) {
  const { search } = useLocation();
  const demo = useMemo(() => parseDemo(search), [search]);
  const [minute, setMinute] = useState<number | null>(null);
  useEffect(() => {
    setMinute(demo?.minute ?? null);
    if (!demo?.passar) return;
    const reduced = window.matchMedia(reduceQuery);
    let frame = 0;
    let last = 0;
    let value = demo.minute;
    const step = (time: number) => {
      if (last) value = Math.min(DEMO_END, value + ((time - last) / 1000) * 100);
      last = time;
      setMinute(value);
      if (value < DEMO_END) frame = requestAnimationFrame(step);
    };
    const visibility = () => {
      cancelAnimationFrame(frame);
      last = 0;
      if (!document.hidden && !reduced.matches && value < DEMO_END) frame = requestAnimationFrame(step);
    };
    visibility();
    document.addEventListener("visibilitychange", visibility);
    reduced.addEventListener("change", visibility);
    return () => {
      cancelAnimationFrame(frame);
      document.removeEventListener("visibilitychange", visibility);
      reduced.removeEventListener("change", visibility);
    };
  }, [demo]);
  if (demo) {
    const at = skyTime(date, minute ?? demo.minute);
    return { at, clima: demo.clima === "nenhum" ? null : demo.clima, demo, minute: minute ?? demo.minute };
  }
  const point = weather?.enabled ? weather.data : null;
  return { at: now, clima: point ? climaOf(point.sky) : null, demo: null, minute: null };
}

export interface LiveSky {
  scene: Scene;
  clima: Clima | null;
  demo: Demo | null;
  minute: number | null;
  style: CSSProperties;
}

export function useLiveSky(date: string, now: Date, weather: Weather | undefined): LiveSky {
  const theme = useSyncExternalStore(subscribeTheme, themeOf, () => "light");
  const moment = useSkyMoment(date, now, weather);
  const key = Math.floor(moment.at.getTime() / 60000);
  const value = useMemo(() => scene(date, new Date(key * 60000), moment.clima, readToken),
    // O tema entra na chave porque readToken lê --ceu-tema-escurece do documento.
    [date, key, moment.clima, theme]);
  return { scene: value, clima: moment.clima, demo: moment.demo, minute: moment.minute, style: value.vars as CSSProperties };
}

/** 46 estrelas em posições fixas (semente), só no alto do céu, como no kit. */
const STARS = (() => {
  let seed = 7;
  const rnd = () => (seed = (seed * 16807) % 2147483647) / 2147483647;
  return Array.from({ length: 46 }, () => [(rnd() * 1440).toFixed(0), (8 + rnd() * 140).toFixed(0), (0.8 + rnd() * 1.1).toFixed(1)]);
})();

/** Camadas 1 a 4: ar, astro, paisagem e clima (nuvem e chuva paradas: MASTER inv. 10). */
export function SkyScene({ sky }: { sky: LiveSky }) {
  return (
    <div className="live-sky__scene" role="img" aria-label={sky.scene.label}>
      <div className="live-sky__air" />
      <svg className="live-sky__stars" viewBox="0 0 1440 360" preserveAspectRatio="xMidYMax slice" aria-hidden="true" focusable="false">
        {STARS.map(([cx, cy, r], index) => <circle key={index} cx={cx} cy={cy} r={r} />)}
      </svg>
      <svg className="live-sky__arc" viewBox="0 0 1000 1000" preserveAspectRatio="none" aria-hidden="true" focusable="false">
        <polyline vectorEffect="non-scaling-stroke" points={sky.scene.arc} />
      </svg>
      <div className="live-sky__plumb" />
      <div className="live-sky__sun" />
      <div className="live-sky__moon" />
      <svg className="live-sky__land" viewBox="0 0 1440 360" preserveAspectRatio="xMidYMax slice" aria-hidden="true" focusable="false">
        <defs>
          <linearGradient id="ceu-nevoa" className="live-sky__fog" x1="0" y1="0" x2="0" y2="1"><stop offset="0" stopOpacity="0" /><stop offset="0.5" stopOpacity="0.85" /><stop offset="1" stopOpacity="0.2" /></linearGradient>
          <pattern id="ceu-chuva" className="live-sky__rain" width="72" height="48" patternUnits="userSpaceOnUse"><line x1="10" y1="2" x2="6" y2="16" /><line x1="44" y1="20" x2="40" y2="34" /><line x1="64" y1="8" x2="61" y2="18" /><line x1="28" y1="34" x2="25" y2="44" /></pattern>
        </defs>
        <path className="live-sky__cloud live-sky__weather live-sky__weather--overcast" d="M0 0H1440V70C1300 92 1180 64 1040 84C900 104 780 74 640 92C500 110 360 80 220 96C130 106 60 88 0 98Z" />
        <g className="live-sky__cloud live-sky__weather live-sky__weather--clouds live-sky__weather--few">
          <rect x="230" y="78" width="170" height="30" rx="15" /><circle cx="285" cy="80" r="24" /><circle cx="335" cy="72" r="32" />
          <rect x="880" y="62" width="150" height="26" rx="13" /><circle cx="930" cy="62" r="22" /><circle cx="975" cy="56" r="27" />
        </g>
        <g className="live-sky__cloud live-sky__weather live-sky__weather--clouds">
          <rect x="560" y="112" width="210" height="34" rx="17" /><circle cx="625" cy="112" r="28" /><circle cx="690" cy="102" r="38" />
          <rect x="1130" y="96" width="180" height="30" rx="15" /><circle cx="1190" cy="96" r="25" /><circle cx="1245" cy="88" r="33" />
        </g>
        <path className="live-sky__far" d="M0 206C160 182 300 190 460 198C620 206 720 184 880 180C1040 176 1180 196 1440 188V360H0Z" />
        <rect className="live-sky__weather live-sky__weather--fog" x="0" y="150" width="1440" height="80" fill="url(#ceu-nevoa)" />
        <path className="live-sky__mid" d="M0 226C200 206 360 214 520 222C700 232 820 210 980 204C1160 198 1300 216 1440 210V360H0Z" />
        <path className="live-sky__path" d="M766 192C780 194 782 199 768 204C732 214 700 220 708 230C716 239 694 246 650 254L746 254C766 244 774 238 758 229C744 221 792 210 802 202C810 196 792 192 774 192Z" />
        <path className="live-sky__near" d="M0 244C220 230 420 238 600 246C780 254 900 236 1100 232C1260 228 1360 238 1440 234V360H0Z" />
        <rect className="live-sky__weather live-sky__weather--fog" x="0" y="196" width="1440" height="90" fill="url(#ceu-nevoa)" opacity="0.7" />
        <rect className="live-sky__weather live-sky__weather--rain" x="-40" y="-48" width="1520" height="460" fill="url(#ceu-chuva)" />
      </svg>
    </div>
  );
}

/** Ícones nasce e põe de assets/icons/, sem mudança de traço. */
function TickIcon({ d }: { d: string }) {
  return <svg className="icon" viewBox="0 0 24 24" aria-hidden="true" focusable="false"><path d={d} /></svg>;
}

/** Tiques do nascer e do pôr no chão, na tinta calculada (o texto está também no nome do céu). */
export function SunTicks({ sky }: { sky: LiveSky }) {
  const { rise, set } = sky.scene;
  // O rótulo só aparece quando a tinta passa 4,5:1 no chão (texto pequeno; R10 §2.3).
  const legible = sky.scene.contraste >= 4.5;
  return (
    <>
      {rise && <span className="live-sky__tick" style={{ "--t": rise.hour } as CSSProperties} aria-hidden="true">
        <TickIcon d="M12 14V6M8.5 9.5 12 6l3.5 3.5M3 19h18" />
        {legible && <span>nasce {rise.text}</span>}</span>}
      {set && <span className="live-sky__tick live-sky__tick--set" style={{ "--t": set.hour } as CSSProperties} aria-hidden="true">
        <TickIcon d="M12 6v8M8.5 10.5 12 14l3.5-3.5M3 19h18" />
        {legible && <span>põe {set.text}</span>}</span>}
    </>
  );
}

/** "Céu de hoje" no pé do palco: os horários do sol e a lua, e de onde vem o tempo. */
export function SkyToday({ sky, weather }: { sky: LiveSky; weather: Weather | undefined }) {
  const source = weather?.enabled && weather.data && weather.attribution;
  return (
    <details className="table-view">
      <summary>Céu de hoje</summary>
      <ul>
        {sky.scene.rows.map(([time, name]) => <li key={name}><time>{time}</time>{name}</li>)}
        <li>{sky.scene.moon}</li>
      </ul>
      <p className="live-sky__about">
        Calculado neste aparelho para o Rio de Janeiro, sem internet. {source ? `O tempo é buscado só com a cidade. ${source}.` : "Sem previsão do tempo, o céu segue só a hora."}{" "}
        Para ver o céu em outra hora, use a <Link to="/ajustes#sobre">demonstração em Ajustes › Sobre</Link>.
      </p>
    </details>
  );
}

/** O link some com a demonstração: o foco vai para a manchete, não para o body. */
function toHeading() {
  window.requestAnimationFrame(() => focusHeading(document.querySelector<HTMLElement>("#conteudo h1")));
}

/** Aviso de que a hora do céu não é a do relógio, com a volta ao relógio. */
export function DemoNote({ sky }: { sky: LiveSky }) {
  const { pathname } = useLocation();
  if (!sky.demo) return null;
  return (
    <p className="live-sky__demo">
      <span>{demoNote(sky.minute ?? sky.demo.minute, sky.demo.clima)}</span>
      <ActionLink icon="i-tempo" to={pathname} onClick={toHeading}>Voltar ao relógio</ActionLink>
    </p>
  );
}
