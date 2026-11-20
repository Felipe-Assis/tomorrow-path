// Ajustes › Sobre. A demonstração do céu (decisão 14; draft ajustes.html, "Sobre") só escolhe a
// hora e o tempo e abre o Hoje com ?h= e ?clima=; o céu aparece lá (WP 2.10).
import { useEffect, useState } from "react";
import { ButtonLink } from "../../../components/Button";
import { Icon } from "../../../app/Icons";
import "./Sobre.css";
import { DEMO_END, DEMO_START, demoHref, hhmm, type DemoClima } from "../../Hoje/Ceu/demo";

const CLIMAS: [DemoClima, string][] = [["limpo", "Limpo"], ["nublado", "Nublado"], ["chuva", "Chuva"], ["neblina", "Neblina"], ["nenhum", "Sem previsão"]];

function SkyDemo() {
  const [minute, setMinute] = useState(8 * 60 + 40);
  const [clima, setClima] = useState<DemoClima>("limpo");
  // "Passar o dia" anima o céu: com movimento reduzido o link não aparece.
  const [still, setStill] = useState(() => typeof window !== "undefined" && window.matchMedia("(prefers-reduced-motion: reduce)").matches);
  useEffect(() => {
    const media = window.matchMedia("(prefers-reduced-motion: reduce)");
    const sync = () => setStill(media.matches);
    sync();
    media.addEventListener("change", sync);
    return () => media.removeEventListener("change", sync);
  }, []);
  return (
    <div className="sky-demo" role="group" aria-labelledby="demo-ceu-t">
      <h3 id="demo-ceu-t">Demonstração do céu</h3>
      <p className="muted">Mostra o céu do Hoje em outra hora e com outro tempo, para ver como ele muda. Só o céu muda: a sobra e a agenda continuam as de agora. No uso normal, a hora é a do relógio e o tempo vem da previsão.</p>
      <div className="sky-demo__field">
        <label htmlFor="demo-hora"><span>Hora</span><output htmlFor="demo-hora" className="tabular-nums">{hhmm(minute)}</output></label>
        <input type="range" id="demo-hora" min={DEMO_START} max={DEMO_END} step={5} value={minute}
          aria-valuetext={hhmm(minute)} onChange={(event) => setMinute(Number(event.target.value))} />
      </div>
      <fieldset className="segmented">
        <legend className="visually-hidden">Tempo</legend>
        {CLIMAS.map(([value, label]) => (
          <button key={value} type="button" className="segmented__option" aria-pressed={clima === value} onClick={() => setClima(value)}>{label}</button>
        ))}
      </fieldset>
      <div className="sky-demo__row">
        <ButtonLink to={demoHref(minute, clima)}><Icon name="i-hoje" />Ver no Hoje</ButtonLink>
        {!still && <ButtonLink variant="ghost" to={demoHref(null, clima)}>Passar o dia no Hoje</ButtonLink>}
      </div>
    </div>
  );
}

// Os três produtos da família, com o mesmo ícone do atalho do Windows. As salas também abrem sozinhas.
const FAMILIA = [
  { mark: "tp-simbolo", name: "TomorrowPath", what: "Hoje, semana, mês e ano", room: undefined },
  { mark: "rr-simbolo", name: "Reading Room", what: "Livros e leituras", room: "reading-room" },
  { mark: "gr-simbolo", name: "Gaming Room", what: "Jogos e partidas", room: "gaming-room" },
] as const;

export default function Sobre() {
  return <section id="sobre" className="ajustes__section" aria-labelledby="about-title"><h2 id="about-title">Sobre</h2>
    <ul className="familia" aria-label="Aplicativos da família">
      {FAMILIA.map(item => (
        <li key={item.name} className="familia__item" data-room={item.room}>
          <svg className="familia__mark" viewBox="0 0 128 128" aria-hidden="true" focusable="false"><use href={`#${item.mark}`} /></svg>
          <span className="familia__name">{item.name}</span>
          <span className="familia__what muted">{item.what}</span>
        </li>
      ))}
    </ul>
    <p className="muted">Sol e lua: <a className="sobre__license" href="/licenses/suncalc.txt">SunCalc (BSD-2)</a>, calculados neste aparelho.</p>
    <SkyDemo />
  </section>;
}
