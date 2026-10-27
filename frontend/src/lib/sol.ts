// Sol e lua do céu vivo (F-53): SunCalc 2.x (BSD-2) no aparelho, sem rede (R10 §1). A SunCalc 2
// trabalha em graus e devolve a altura aparente (com refração); eventos que não acontecem vêm null.
import { getMoonIllumination, getMoonPosition, getPosition, getTimes } from "suncalc";

export interface Place {
  city: string;
  lat: number;
  lng: number;
  /** Minutos a leste de UTC; o Rio não tem horário de verão desde 2019. */
  utcOffset: number;
}

/** Cidade do céu e do clima (decisão 4; DD "Iteração 4"). */
export const RIO: Place = { city: "Rio de Janeiro", lat: -22.91, lng: -43.17, utcOffset: -180 };

export interface SunDay {
  aurora: Date | null;
  nascer: Date | null;
  fimDaHoraDourada: Date | null;
  meioDia: Date | null;
  horaDourada: Date | null;
  por: Date | null;
  crepusculo: Date | null;
}

/** Eventos do sol no dia civil da cidade (`date` em AAAA-MM-DD). */
export function sunDay(date: string, place: Place): SunDay {
  const t = getTimes(new Date(`${date}T12:00:00Z`), place.lat, place.lng, 0, place.utcOffset);
  return {
    aurora: t.dawn, nascer: t.sunrise, fimDaHoraDourada: t.goldenHourEnd, meioDia: t.solarNoon,
    horaDourada: t.goldenHour, por: t.sunset, crepusculo: t.dusk,
  };
}

/** A tela mostra os eventos arredondados ao minuto (DD "Iteração 4": 05:13 e 18:01). */
export function roundMinute(value: Date | null): Date | null {
  return value && new Date(Math.round(value.getTime() / 60000) * 60000);
}

/** Altura aparente do sol em graus (negativa abaixo do horizonte). */
export function sunAltitude(at: Date, place: Place): number {
  return getPosition(at, place.lat, place.lng).altitude;
}

export function moon(at: Date, place: Place): { altitude: number; fraction: number; waxing: boolean } {
  const light = getMoonIllumination(at);
  return { altitude: getMoonPosition(at, place.lat, place.lng).altitude, fraction: light.fraction, waxing: light.waxing };
}
