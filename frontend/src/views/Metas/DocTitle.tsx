// O título do documento segue a manchete depois que os dados chegam (WCAG 2.4.2), como em Ajustes
// e no Calendário; a casca só o define na troca de rota.
import { useEffect } from "react";

export default function DocTitle({ text }: { text: string }) {
  useEffect(() => { document.title = `${text} · TomorrowPath`; }, [text]);
  return null;
}
