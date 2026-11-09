// Peças repetidas no Hoje, no Encerramento e na volta: rótulo da data, selo do clima, linha do dia
// e o aviso com desfazer (MASTER §5.2 a §5.4; drafts hoje, hoje-encerramento e modo-volta).
import { useEffect, useLayoutEffect, useRef, type CSSProperties, type ReactNode } from "react";
import { useLocation } from "react-router-dom";
import Glyph, { type GlyphName } from "./Glyph";
import { useWeather } from "./api";
import { DemoNote, SkyScene, SkyToday, SunTicks, useLiveSky } from "./Ceu";
import { parseDemo } from "./Ceu/demo";
import { LINE_HOURS, LINE_START_HOUR, dayPosition, hm, localTime, type TodayView } from "./model";

const longDay = new Intl.DateTimeFormat("pt-BR", { weekday: "long", day: "numeric", month: "long", timeZone: "UTC" });
const shortDay = new Intl.DateTimeFormat("pt-BR", { weekday: "short", timeZone: "UTC" });

export function DateLabel({ date }: { date: string }) {
  const value = new Date(`${date}T12:00:00Z`);
  const [, month, day] = date.split("-");
  return (
    <>
      <span className="headline__long">{longDay.format(value)}</span>
      <span className="headline__short">{shortDay.format(value).replace(".", "")}, {day}/{month}</span>
    </>
  );
}

const SKY: Record<string, [string, GlyphName]> = {
  limpo: ["Céu limpo", "clima-limpo"],
  nublado_leve: ["Poucas nuvens", "clima-nublado"],
  nublado: ["Nublado", "clima-nublado"],
  neblina: ["Neblina", "clima-neblina"],
  chuva: ["Chuva", "clima-chuva"],
};

/** Sem clima (desligado ou sem leitura), o selo some (R10 §3.3). À noite, ícone de noite (decisão 13). */
export function WeatherChip({ at, night }: { at?: string; night?: boolean }) {
  const weather = useWeather(at).data;
  const demo = parseDemo(useLocation().search);
  if (demo) {
    if (demo.clima === "nenhum") return null;
    const [label, icon] = SKY[demo.clima.replace("-", "_")] ?? SKY.nublado;
    return <span className="weather-chip" title={`${label}, demonstração do céu`}>
      <Glyph name={icon} /><span>{label}</span><span className="visually-hidden">, demonstração do céu</span>
    </span>;
  }
  const point = weather?.enabled ? weather.data : null;
  if (!point) return null;
  const [label, icon] = SKY[point.sky] ?? SKY.nublado;
  const dark = night || point.is_day === false;
  const degrees = `${Math.round(point.temperature_c)}°`;
  const reading = `leitura das ${hm(point.at)}`;
  return (
    <span className="weather-chip" title={`${label}, ${reading}`}>
      <Glyph name={dark && point.sky === "limpo" ? "clima-noite" : icon} />
      <span className="headline__long">{label} · {degrees}</span>
      <span className="headline__short" aria-hidden="true">{degrees}</span>
      <span className="visually-hidden">, {reading}</span>
    </span>
  );
}

function hours(view: TodayView, value: Date): number {
  return LINE_START_HOUR + (dayPosition(view.date, value) / 100) * LINE_HOURS;
}

export interface LineBlock {
  key: string;
  title: string;
  start: Date;
  end: Date | null;
  done?: boolean;
}

/** Linha do dia das 05:00 à 01:00 no chão do céu vivo (R10 §2.3, §4): o chão e a tinta vêm da
 *  hora e do tempo; `weatherAt` escolhe a leitura (o Encerramento usa a das 22:00, decisão 13). */
export function DayLine({ view, now, blocks, label, foot, weatherAt }: { view: TodayView; now: Date; blocks: LineBlock[]; label: string; foot: ReactNode; weatherAt?: string }) {
  const win = view.window;
  const weather = useWeather(weatherAt).data;
  const sky = useLiveSky(view.date, now, weather);
  const style = {
    ...sky.style,
    "--at": hours(view, now),
    "--win-start": win ? hours(view, localTime(view.date, win.wake)) : LINE_START_HOUR,
    "--win-end": win ? hours(view, localTime(view.date, win.bed, win.wake)) : LINE_START_HOUR + LINE_HOURS,
  } as CSSProperties;
  const wake = view.night ? new Date(view.night.wake_at) : view.sleep_enabled && win ? localTime(view.date, win.wake) : null;
  const bed = view.sleep_enabled && win ? localTime(view.date, win.bed, win.wake) : null;
  const track = useRef<HTMLDivElement>(null);
  useLayoutEffect(() => {
    const root = track.current;
    if (!root) return;
    const fit = () => {
      const line = root.querySelector(".day-line__now")!.getBoundingClientRect();
      const gap = parseFloat(getComputedStyle(root).getPropertyValue("--space-1"));
      for (const name of root.querySelectorAll<HTMLElement>(".day-line__block span")) {
        name.style.maxWidth = "";
        name.style.visibility = "";
        const box = name.getBoundingClientRect();
        if (box.width && box.left < line.right && box.right > line.left - gap) {
          const available = line.left - box.left - gap;
          if (available < 48) name.style.visibility = "hidden";
          else name.style.maxWidth = `${available}px`;
        }
      }
      const ends = [...root.querySelectorAll<HTMLElement>(".day-line__end span")]
        .filter((end) => end.checkVisibility()).map((end) => end.getBoundingClientRect());
      for (const name of root.querySelectorAll<HTMLElement>(".live-sky__tick span")) {
        name.style.visibility = "";
        const box = name.getBoundingClientRect();
        if (ends.some((end) => box.left < end.right + gap && box.right > end.left - gap && box.top < end.bottom && box.bottom > end.top)) {
          // Mantém a largura do rótulo para não deslocar o tique do horário solar.
          name.style.visibility = "hidden";
        }
      }
    };
    fit();
    const observer = new ResizeObserver(fit);
    observer.observe(root);
    let active = true;
    void document.fonts.ready.then(() => { if (active) fit(); });
    return () => { active = false; observer.disconnect(); };
  }, [blocks, now, wake?.getTime(), bed?.getTime(), sky.scene.rise?.text, sky.scene.set?.text]);
  const scale = [5, 7, 9, 11, 13, 15, 17, 19, 21, 23, 25];
  return (
    <section className="stage day-line" aria-labelledby="h-dia" data-enter="2">
      <h2 id="h-dia" className="visually-hidden">O dia</h2>
      <div className="stage__frame day-line__frame live-sky" style={style} data-clima={sky.clima ?? "limpo"} data-phase={sky.scene.nome}>
        <SkyScene sky={sky} />
        <div className="day-line__sky" aria-hidden="true" />
        <div className="day-line__ground">
          <div className="day-line__track" ref={track} role="img" aria-label={label}>
            <div className="day-line__out day-line__out--start" />
            <div className="day-line__out day-line__out--end" />
            <div className="day-line__past" />
            {blocks.map((block) => {
              const start = hours(view, block.start);
              const end = block.end ? hours(view, block.end) : start + 0.25;
              const winStart = Number(style["--win-start" as keyof CSSProperties]);
              const winEnd = Number(style["--win-end" as keyof CSSProperties]);
              // Fora da janela pessoal: contorno tracejado, como no draft.
              const out = !!win && (start >= winEnd || end <= winStart);
              const classes = ["day-line__block", block.done && "day-line__block--done", out && "day-line__block--out"].filter(Boolean).join(" ");
              return (
                <div key={block.key} className={classes}
                  style={{ "--s": start, "--d": Math.max(end - start, 0.1) } as CSSProperties}>
                  {block.done && <Glyph name="feito" />}<span>{block.title}</span>
                </div>
              );
            })}
            <div className="day-line__line" />
            <SunTicks sky={sky} />
            {wake && <span className="day-line__end" style={{ "--t": hours(view, wake) } as CSSProperties}>
              <Glyph name="acordar" /><span>{view.night ? "acordou" : "acordar"} {hm(wake)}</span></span>}
            {bed && <span className="day-line__end day-line__end--bed" style={{ "--t": hours(view, bed) } as CSSProperties}>
              <Glyph name="lua" /><span>dormir {hm(bed)}</span></span>}
            <div className={hours(view, now) >= 19 ? "day-line__now day-line__now--late" : "day-line__now"}><span className="stage__tag">agora {hm(now)}</span></div>
          </div>
        </div>
      </div>
      <ol className="day-line__scale" aria-hidden="true">
        {scale.map((hour) => <li key={hour} style={{ "--t": hour } as CSSProperties} className={hour % 4 === 1 ? "day-line__mark" : undefined}>
          {String(hour % 24).padStart(2, "0")}</li>)}
      </ol>
      <DemoNote sky={sky} />
      <div className="stage__foot">{foot}<SkyToday sky={sky} weather={weather} /></div>
    </section>
  );
}

/** Aviso com desfazer (P-03), dentro de uma região role="status" que já existe na tela. Some
 *  depois de 8 s, mas não enquanto o foco estiver nele: o foco nunca cai no body. */
export function Toast({ text, onUndo, onDone }: { text: string; onUndo?: () => void; onDone: () => void }) {
  const done = useRef(onDone);
  const box = useRef<HTMLDivElement>(null);
  useEffect(() => { done.current = onDone; });
  useEffect(() => {
    let timer = 0;
    const wait = () => {
      timer = window.setTimeout(() => (box.current?.contains(document.activeElement) ? wait() : done.current()), onUndo ? 8000 : 5000);
    };
    wait();
    return () => window.clearTimeout(timer);
  }, [text, onUndo]);
  return (
    <div className="hoje-toast" ref={box}>
      <span>{text}</span>
      {onUndo && <button type="button" className="hoje-toast__undo" onClick={onUndo}>Desfazer</button>}
    </div>
  );
}
