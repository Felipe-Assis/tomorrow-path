// Leitura voluntária do contrato v2 (docs/contracts/room-summary-v2.md). O resumo fica só na memória
// desta tela: sair de Salas, recarregar, trocar o código ou perder a autorização apaga a leitura.
import { useRef, useState } from "react";
import { ApiError, postJson } from "../../api/client";
import type { components } from "../../api/types";
import { catalog, type SummaryRoom } from "./atalhos";

type Result = components["schemas"]["LocalSummaryResult"];
export type LocalSummary = NonNullable<Result["summary"]>;

const failures = {
  closed: "A sala está indisponível no PC.",
  incompatible: "A sala enviou um resumo incompatível.",
  revoked: "A sala não autorizou esta leitura. O resumo anterior foi apagado.",
  mismatch: "A sala respondeu para outra origem. O resumo anterior foi apagado.",
  outdated: "A sala respondeu com um resumo mais antigo.",
};

function sortableInstant(value: string) {
  const [utc, fraction = ""] = value.slice(0, -1).split(".");
  return utc + "." + fraction.padEnd(6, "0");
}

export function useResumoLocal(room?: SummaryRoom) {
  const [code, setCode] = useState("");
  const [summary, setSummary] = useState<LocalSummary>();
  /** A tentativa mais recente não confirmou o resumo que continua na tela. */
  const [unconfirmed, setUnconfirmed] = useState(false);
  const [notice, setNotice] = useState("");
  const [invalid, setInvalid] = useState(false);
  const [busy, setBusy] = useState(false);
  const generation = useRef(0);

  function change(value: string) {
    generation.current++;
    setCode(value);
    setSummary(undefined);
    setUnconfirmed(false);
    setNotice("");
    setInvalid(false);
    setBusy(false);
  }

  function erase(reason: string) {
    change("");
    setNotice(reason);
  }

  async function read() {
    if (busy) return;
    const selected = code.trim();
    if (!/^(watch|social|content):(20[0-9]{2}|2100):[a-zA-Z0-9_-]{1,64}$/.test(selected)) {
      setInvalid(true);
      setNotice("Confira o código no painel Conectar salas.");
      return;
    }
    if (room && !selected.startsWith(`${room}:`)) {
      setInvalid(true);
      setNotice(`Use o código do ${catalog[room][0]}.`);
      return;
    }
    const attempt = ++generation.current;
    setBusy(true);
    setInvalid(false);
    setNotice("");
    try {
      const result = await postJson<Result>("/api/rooms/local/read", { code: selected });
      if (attempt !== generation.current) return;
      if (result.status === "ok" && result.summary) {
        if (summary && sortableInstant(summary.generated_at) > sortableInstant(result.summary.generated_at)) {
          setUnconfirmed(true);
          setNotice(failures.outdated);
        } else {
          setSummary(result.summary);
          setUnconfirmed(false);
          setNotice("Resumo consultado.");
        }
      } else if (result.status === "revoked" || result.status === "mismatch") {
        erase(failures[result.status]);
      } else {
        setUnconfirmed(true);
        setNotice(result.status === "ok" ? failures.incompatible : failures[result.status]);
      }
    } catch (error) {
      if (attempt !== generation.current) return;
      if (error instanceof ApiError && (error.status === 401 || error.status === 403)) erase(failures.revoked);
      else {
        setUnconfirmed(true);
        setNotice("Não foi possível consultar o resumo.");
      }
    } finally {
      if (attempt === generation.current) setBusy(false);
    }
  }

  return { code, summary, unconfirmed, notice, invalid, busy, change, read };
}
