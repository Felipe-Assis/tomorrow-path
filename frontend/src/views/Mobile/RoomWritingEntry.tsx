import { useEffect, useState, type ComponentType, type Ref } from "react";
import Button from "../../components/Button";

type Screen = ComponentType<{ connected: boolean; onClose: () => void }>;
type Props = {
  connected: boolean;
  open: boolean;
  heading: Ref<HTMLHeadingElement>;
  onReturn: () => void;
  onClose: () => void;
};

/** O código da escrita e os cartões locais só são abertos quando a pessoa usa o atalho. */
export default function RoomWritingEntry({ connected, open, heading, onReturn, onClose }: Props) {
  const [screen, setScreen] = useState<{ View: Screen } | null>(null);
  const [failed, setFailed] = useState(false);
  useEffect(() => {
    if (!open || screen || failed) return;
    let current = true;
    import("./RoomWriting").then(module => { if (current) setScreen({ View: module.default }); }, () => { if (current) setFailed(true); });
    return () => { current = false; };
  }, [open, screen, failed]);
  if (!open) return <section id="mobile-writing-panel" hidden />;
  return <section id="mobile-writing-panel" className="support__block" aria-labelledby="mobile-writing">
    <div className="mobile__writing-header">
      <h2 ref={heading} tabIndex={-1} id="mobile-writing">Escrever para as salas</h2>
      <Button variant="ghost" onClick={onReturn}>Voltar ao Hoje</Button>
    </div>
    {!screen && (failed
      ? <div role="alert"><p>Não foi possível abrir esta parte. Confira a conexão com o PC.</p><Button onClick={() => setFailed(false)}>Tentar de novo</Button></div>
      : <p role="status">Abrindo…</p>)}
    {screen && <screen.View connected={connected} onClose={onClose} />}
  </section>;
}
