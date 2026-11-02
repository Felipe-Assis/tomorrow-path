// A raiz (/) é o endereço que a janela do desktop abre (desktop/main.js). Sem nenhum dado no banco,
// ela leva a /comecar; com qualquer dado, ou se a leitura falhar ou demorar, vai para o Hoje.
import { useEffect, useState } from "react";
import { Navigate } from "react-router-dom";
import { firstUse } from "./api";

const WAIT_MS = 3000;

export default function Abertura() {
  const [to, setTo] = useState<string | null>(null);
  useEffect(() => {
    let alive = true;
    const late = setTimeout(() => { if (alive) setTo("/hoje"); }, WAIT_MS);
    firstUse()
      .then((first) => { if (alive) setTo(first ? "/comecar" : "/hoje"); })
      .catch(() => { if (alive) setTo("/hoje"); })
      .finally(() => clearTimeout(late));
    return () => { alive = false; clearTimeout(late); };
  }, []);
  return to ? <Navigate to={to} replace /> : <p role="status">Abrindo o TomorrowPath…</p>;
}
