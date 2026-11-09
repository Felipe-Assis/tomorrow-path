// Desenho da estrada, sempre decorativo (a lista de dias é que informa). Cada trecho é um SVG que
// estica com a altura da linha: começa e termina num ponto fixo, então os trechos se emendam sem
// medir nada no navegador; o traço não deforma por causa do vector-effect.
import { stoneShape } from "./model";

/** Altura (em %) em que a estrada termina dentro do arco: é onde o andarilho fica. */
export const TIP_Y = 40;

interface RoadProps {
  from: number;
  to: number;
  /** A ponta mais nova, dentro do arco: começa no meio do trecho. */
  tip?: boolean;
  /** O trecho mais antigo carregado, quando não há mais dias para trás. */
  end?: boolean;
}

export function Road({ from, to, tip = false, end = false }: RoadProps) {
  const start = tip ? TIP_Y : 0;
  const c1 = start + (100 - start) * 0.45;
  const c2 = start + (100 - start) * 0.55;
  // Sobra de 3 unidades nas pontas: as emendas entre trechos não deixam fresta no anti-aliasing.
  const head = tip ? `M${from} ${start}` : `M${from} -3L${from} 0`;
  const tail = end ? "" : `L${to} 103`;
  return (
    <svg className="diario-road__svg" viewBox="0 0 100 100" preserveAspectRatio="none" focusable="false">
      <path className={tip || end ? "diario-road__path diario-road__path--tip" : "diario-road__path"}
        d={`${head}C${from} ${c1} ${to} ${c2} ${to} ${end ? 96 : 100}${tail}`} />
    </svg>
  );
}

const STONES = [
  "M3 13c-2-5 2-10 9-10s12 4 10 9-5 3-10 3-8 2-9-2z",
  "M2 12c-1-4 4-9 11-9 6 0 10 4 9 8-1 3-6 3-11 3-5 1-8 2-9-2z",
  "M4 13c-3-4 1-10 8-11 7 0 11 5 9 10-1 3-4 2-9 2s-7 2-8-1z",
];

export function StoneMark({ date }: { date: string }) {
  return (
    <svg className="diario-stone" viewBox="0 0 24 16" focusable="false">
      <path d={STONES[stoneShape(date)]} />
    </svg>
  );
}

/** Marco de pedras empilhadas: meta concluída no dia. */
export function CairnMark() {
  return (
    <svg className="diario-cairn" viewBox="0 0 20 22" focusable="false">
      <path d="M6 7c-1-3 1-6 4-6s5 3 4 6-7 3-8 0z" />
      <path d="M3 14c-1-3 2-6 7-6s8 3 7 6-13 3-14 0z" />
      <path d="M1 21c-1-3 3-6 9-6s10 3 9 6-17 3-18 0z" />
    </svg>
  );
}

/** Traços pequenos: um por hábito marcado, até cinco, sem virar contador de sequência. */
export function Ticks({ count }: { count: number }) {
  return <span className="diario-ticks" aria-hidden="true">{Array.from({ length: Math.min(count, 5) }, (_, i) => <i key={i} />)}</span>;
}

/** Portal em arco: o mês foi fechado. */
export function Portal({ x }: { x: number }) {
  return (
    <svg className="diario-portal" viewBox="0 0 52 72" focusable="false" style={{ left: `${x}%` }}>
      <path d="M5 72V28a21 21 0 0 1 42 0v44" />
    </svg>
  );
}

const WALK = "M8 5l-.6 4L5 14.5M7.4 9l2.8 5.5M7.8 6l2.9 2.2M7.8 6 5 8.4";
const SIT = "M6 5l.5 5 4.5.2.8 4M6.2 6.5l3.4 2.8";

/** Silhueta sem rosto na ponta da estrada: caminha de dia, descansa à noite. */
export function Walker({ x, night }: { x: number; night: boolean }) {
  return (
    <svg className="diario-walker" viewBox="0 0 16 16" focusable="false" style={{ left: `${x}%`, top: `calc(${TIP_Y}% - 22px)` }}>
      <circle cx={night ? 6 : 8} cy={night ? 3 : 2.6} r="1.8" />
      <path d={night ? SIT : WALK} />
    </svg>
  );
}
