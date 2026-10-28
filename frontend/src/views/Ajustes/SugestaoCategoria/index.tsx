import { Icon } from "../../../app/Icons";
import { useSuggestionStatus } from "../../Dinheiro/api";

export default function SugestaoCategoria() {
  const status = useSuggestionStatus();
  const on = status.data?.enabled ?? false;
  return <section id="sugestao-categoria" className="ajustes__section" aria-labelledby="suggest-title">
    <h2 id="suggest-title">Sugestão de categoria</h2>
    <p>Um modelo rodando neste PC sugere a categoria de um lançamento sem regra. Só o texto do lançamento e os nomes das categorias vão para ele, e nada é guardado. Você escolhe se usa a sugestão.</p>
    {status.isError ? <p role="alert">Não foi possível ver se a sugestão está ligada. Atualize os ajustes.</p>
      : status.isPending ? <p role="status">Conferindo a sugestão de categoria…</p>
      : <div className="ajustes__setting">
        <p className="ajustes__state"><Icon name="i-ajustes" />{on ? "Ligada" : "Desligada"}</p>
        {on ? <p>{`Modelo ${status.data?.model} em ${status.data?.url}. Nada sai deste PC.`}</p>
          : <p>Para ligar, aponte o endereço local em TOMORROW_PATH_LOCAL_LLM_URL e o modelo em TOMORROW_PATH_LOCAL_LLM_MODEL.</p>}
      </div>}
  </section>;
}
