// Desenho da estrada e das pedras, sempre decorativo: o nome de cada dia diz o mesmo em texto. Cada
// trecho é um SVG que estica com a altura da linha: começa e termina num ponto fixo, então os trechos
// se emendam sem medir nada no navegador; o traço não deforma por causa do vector-effect.

/** Altura (em px) em que a estrada começa: é onde o andarilho fica. */
const TIP_Y = 40;

interface RoadProps {
  from: number;
  to: number;
  /** Semana mais nova: a ponta da estrada, com o andarilho. */
  tip?: boolean;
  /** Último trecho da página. */
  end?: boolean;
  night?: boolean;
}

export function Road({ from, to, tip = false, end = false, night = false }: RoadProps) {
  // Sobra de 3 unidades nas pontas: as emendas entre trechos não deixam fresta no anti-aliasing.
  const head = tip ? `M${from} 0` : `M${from} -3L${from} 0`;
  const tail = end ? "" : `L${to} 103`;
  return (
    <div className="diario-road" aria-hidden="true">
      <svg className="diario-road__svg" style={tip ? { top: TIP_Y, height: `calc(100% - ${TIP_Y}px)` } : undefined} viewBox="0 0 100 100" preserveAspectRatio="none" focusable="false">
        <path className={tip || end ? "diario-road__path diario-road__path--tip" : "diario-road__path"}
          d={`${head}C${from} 45 ${to} 55 ${to} ${end ? 96 : 100}${tail}`} />
      </svg>
      {tip && <Walker x={from} night={night} />}
    </div>
  );
}

const STONES = [
  "M3 13c-2-5 2-10 9-10s12 4 10 9-5 3-10 3-8 2-9-2z",
  "M2 12c-1-4 4-9 11-9 6 0 10 4 9 8-1 3-6 3-11 3-5 1-8 2-9-2z",
  "M4 13c-3-4 1-10 8-11 7 0 11 5 9 10-1 3-4 2-9 2s-7 2-8-1z",
];

/** Largura por tamanho, em px; o 0 é o contorno do dia sem compra. */
const WIDTHS = [18, 18, 27, 37, 50];

interface StoneProps {
  size: number;
  /** Varia a forma, sem significado. */
  shape?: number;
  /** Dia encerrado: a pedra menor em cima. */
  closed?: boolean;
  /** Contorno: tracejado para "sem compra", cheio para "para revisar". */
  outline?: "dashed" | "solid";
  /** Dia do achado escolhido. */
  marked?: boolean;
}

export function Stone({ size, shape = 0, closed = false, outline, marked = false }: StoneProps) {
  const className = ["diario-stone", closed && "diario-stone--closed", outline && `diario-stone--${outline}`, marked && "diario-stone--marked"].filter(Boolean).join(" ");
  return (
    <svg className={className} viewBox={closed ? "0 -7 24 23" : "0 0 24 16"} style={{ "--stone-w": WIDTHS[size] } as React.CSSProperties} aria-hidden="true" focusable="false">
      <path d={STONES[shape % 3]} />
      {closed && <path className="diario-stone__top" transform="translate(6.8 -6.6) scale(.45)" d={STONES[(shape + 1) % 3]} />}
    </svg>
  );
}

const WALK = "M8 5l-.6 4L5 14.5M7.4 9l2.8 5.5M7.8 6l2.9 2.2M7.8 6 5 8.4";
const SIT = "M6 5l.5 5 4.5.2.8 4M6.2 6.5l3.4 2.8";

/** Silhueta sem rosto na ponta da estrada: caminha de dia, descansa à noite. */
function Walker({ x, night }: { x: number; night: boolean }) {
  return (
    <svg className="diario-walker" viewBox="0 0 16 16" focusable="false" style={{ left: `${x}%`, top: TIP_Y - 22 }}>
      <circle cx={night ? 6 : 8} cy={night ? 3 : 2.6} r="1.8" />
      <path d={night ? SIT : WALK} />
    </svg>
  );
}
