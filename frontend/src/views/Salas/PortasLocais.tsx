import { useState } from "react";
import Button from "../../components/Button";
import { GoalIcon } from "../Metas/icons";
import ResumoLocal from "./ResumoLocal";
import { catalog, getPreferences, initial, keys, storageKey, type Preferences, type RoomDoor } from "./atalhos";

export default function PortasLocais({ doors, loading, refresh }: {
  doors?: RoomDoor[]; loading: boolean; refresh: () => void;
}) {
  const [prefs, setPrefs] = useState(getPreferences);
  const [notice, setNotice] = useState("");

  function save(next: Preferences) {
    setPrefs(next);
    try {
      localStorage.setItem(storageKey, JSON.stringify(next));
      setNotice("");
    } catch {
      setNotice("As mudanças valem enquanto esta tela estiver aberta.");
    }
  }

  function move(from: number, delta: number) {
    const order = [...prefs.order];
    const to = from + delta;
    if (!order[from] || !order[to]) return;
    [order[from], order[to]] = [order[to], order[from]];
    save({ ...prefs, order });
  }

  return <>
    <Button variant="ghost" disabled={loading} onClick={refresh}>
      <GoalIcon name="recarregar" />Verificar outras salas
    </Button>
    <details>
      <summary>Personalizar atalhos</summary>
      <p>Escolha a ordem e quais atalhos aparecem em Salas e Hoje, neste navegador.</p>
      <ol>
        {prefs.order.map((id, i) => {
          const [name] = catalog[id];
          return <li key={id}>
            <label><input type="checkbox" checked={!prefs.hidden.includes(id)}
              onChange={event => save({
                ...prefs,
                hidden: event.target.checked ? prefs.hidden.filter(key => key !== id) : [...prefs.hidden, id],
                pinned: event.target.checked ? prefs.pinned : prefs.pinned.filter(key => key !== id),
              })} />Mostrar {name}</label>
            <label><input type="checkbox" disabled={prefs.hidden.includes(id)} checked={prefs.pinned.includes(id)}
              onChange={event => save({
                ...prefs,
                pinned: event.target.checked ? [...prefs.pinned, id] : prefs.pinned.filter(key => key !== id),
              })} />Fixar {name} em Hoje</label>
            <Button variant="ghost" disabled={i === 0} aria-label={"Subir " + name} onClick={() => move(i, -1)}>Subir</Button>
            <Button variant="ghost" disabled={i === prefs.order.length - 1} aria-label={"Descer " + name}
              onClick={() => move(i, 1)}>Descer</Button>
          </li>;
        })}
      </ol>
      <Button variant="ghost" onClick={() => save(initial)}>Restaurar ordem e atalhos</Button>
      {notice && <p role="status">{notice}</p>}
    </details>
    <div className="doors">
      {prefs.order.filter(id => !prefs.hidden.includes(id)).map(id => {
        const [name, description] = catalog[id];
        const door = doors?.find(entry => entry.room === id);
        return <article key={id} className="door" aria-label={name}>
          <h3>{name}</h3>
          <p>{description}</p>
          {door?.state === "open" ? (
            <a className="button button--secondary door__go" href={door.url}
              target="_blank" rel="noopener noreferrer">
              Abrir o {name}<GoalIcon name="externo" />
              <span className="visually-hidden"> (abre em outra janela)</span>
            </a>
          ) : <p>{door ? "Inicie a sala no PC para abrir por aqui." : "Disponibilidade ainda não informada."}</p>}
        </article>;
      })}
    </div>
    {prefs.hidden.length === keys.length && <p>Todos os atalhos estão ocultos.</p>}
    <ResumoLocal />
  </>;
}
