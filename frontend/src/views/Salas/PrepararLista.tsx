// Apoio de texto local: nada aqui lê a área de transferência, consulta as salas ou grava.
// O texto some ao sair de Salas, porque index.tsx remonta esta parte a cada visita.
import { useRef, useState } from "react";
import { flushSync } from "react-dom";
import Button from "../../components/Button";
import { GoalIcon } from "../Metas/icons";
import { cleanList, countTitles } from "./lista";
import "./PrepararLista.css";

/** Limite de "Vários de uma vez" no Gaming Room. */
const GAMING_LIMIT = 200;

export default function PrepararLista() {
  const [text, setText] = useState("");
  // null: ainda não preparada. Vazia, a lista continua aberta para edição.
  const [list, setList] = useState<string | null>(null);
  // A outra lista do mesmo texto, guardada enquanto esta está na tela.
  const [other, setOther] = useState<string | null>(null);
  const [invalid, setInvalid] = useState(false);
  const [copy, setCopy] = useState<"" | "copied" | "kept" | "error">("");
  const source = useRef<HTMLTextAreaElement>(null);
  const result = useRef<HTMLTextAreaElement>(null);
  const total = countTitles(list ?? "");
  const original = list === null ? "" : cleanList(text);

  function prepare() {
    const clean = cleanList(text);
    setInvalid(!clean);
    if (!clean) {
      source.current?.focus();
      return;
    }
    // O botão some com a troca: o foco segue para a lista pronta.
    flushSync(() => { setList(clean); setCopy(""); });
    result.current?.focus();
  }

  /** Alterna entre a lista na tela e a outra. Sem outra, refaz a partir do texto copiado. */
  function switchList() {
    // Vazia ou igual ao original, não há revisão a guardar.
    const keep = total > 0 && list !== original;
    flushSync(() => { setOther(keep ? list : null); setList(other ?? original); setCopy(keep ? "kept" : ""); });
    result.current?.focus();
  }

  function restart() {
    flushSync(() => { setText(""); setList(null); setOther(null); setCopy(""); });
    source.current?.focus();
  }

  async function copyList() {
    if (!list || !total) return;
    setCopy("");
    try {
      await navigator.clipboard.writeText(list);
      // Editada durante a cópia, a lista na tela já não é a copiada.
      if (result.current?.value === list) setCopy("copied");
    } catch {
      setCopy("error");
      result.current?.focus();
      result.current?.select();
    }
  }

  return <details className="local-fold">
    <summary>Preparar lista de jogos ou livros</summary>
    <div className="local-fold__body">
      <p>Cole títulos copiados de outro lugar. Marcadores, numeração e linhas vazias saem. Antes de copiar, deixe na lista só jogos ou só livros.</p>
      <div className="list-prep">
        <div className="field">
          <label className="field__label" htmlFor="lista-colada">Texto copiado</label>
          <textarea ref={source} id="lista-colada" className="field__control" rows={6} value={text} readOnly={list !== null}
            autoComplete="off" spellCheck={false} aria-invalid={invalid || undefined} aria-describedby="lista-colada-ajuda"
            onChange={event => { setText(event.target.value); setInvalid(false); }} />
          <p className="field__hint" id="lista-colada-ajuda">{list === null ? "Um título por linha." : "Fica aqui para você comparar."}</p>
        </div>
        {list !== null && <div className="field">
          <label className="field__label" htmlFor="lista-pronta">Lista pronta, pode editar</label>
          <textarea ref={result} id="lista-pronta" className="field__control" rows={6} value={list}
            autoComplete="off" spellCheck={false} aria-describedby="lista-pronta-total"
            onChange={event => { setList(event.target.value); setCopy(""); }} />
          <p className="field__hint tabular-nums" id="lista-pronta-total">
            {total === 1 ? "1 título." : `${total} títulos.`}
            {total > GAMING_LIMIT && ` O Gaming Room aceita até ${GAMING_LIMIT} por vez, então leve em partes.`}
          </p>
        </div>}
      </div>
      {list === null
        ? <Button onClick={prepare}>Preparar lista</Button>
        : <div className="list-prep__actions">
          <Button aria-disabled={!total} onClick={() => void copyList()}>Copiar lista</Button>
          {(other !== null || list !== original) && <Button variant="ghost" onClick={switchList}>
            {other === null ? "Outra lista do mesmo texto" : "Voltar à lista anterior"}
          </Button>}
          <Button variant="ghost" onClick={restart}>Limpar e começar outra</Button>
        </div>}
      <p className="list-prep__status" role="status">
        {copy === "copied" ? "Lista copiada. Agora cole na sala." : copy === "kept" ? "A lista anterior fica guardada só nesta visita." : ""}
      </p>
      {invalid && <p className="field__error" role="alert"><GoalIcon name="atencao" />Cole pelo menos um título.</p>}
      {copy === "error" && <p className="field__error" role="alert"><GoalIcon name="atencao" />Não foi possível copiar. A lista está selecionada, use Ctrl+C.</p>}
      {list !== null && <ul className="list-prep__rooms">
        <li><b>Gaming Room:</b> em Adicionar jogo, escolha Vários de uma vez. Até {GAMING_LIMIT} por vez.</li>
        <li><b>Reading Room:</b> em Aquisições, abra Revisão em lote. Aceita Título;Autor.</li>
      </ul>}
    </div>
  </details>;
}
