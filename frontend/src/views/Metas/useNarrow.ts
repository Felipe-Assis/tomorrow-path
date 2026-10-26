// Até 719 px o próximo passo sobe para logo depois da manchete (MASTER §5.2, decisão 15 do dono). A
// ordem muda no DOM, não por CSS, para o Tab e o leitor de tela seguirem a vista.
import { useEffect, useState } from "react";

const QUERY = "(max-width: 719px)";

export default function useNarrow(): boolean {
  const [narrow, setNarrow] = useState(() => typeof window !== "undefined" && window.matchMedia(QUERY).matches);
  useEffect(() => {
    const media = window.matchMedia(QUERY);
    const update = () => setNarrow(media.matches);
    media.addEventListener("change", update);
    return () => media.removeEventListener("change", update);
  }, []);
  return narrow;
}
