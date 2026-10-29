import { useEffect, useRef, useState } from "react";

// Aviso do kit (MASTER §5.3): espera 8 s, pausado sob ponteiro ou foco.
export default function DiscardNotice({ onUndo, onDone }: { onUndo: () => void; onDone: () => void }) {
  const callbacks = useRef({ onUndo, onDone });
  const [hovered, setHovered] = useState(false);
  const [focused, setFocused] = useState(false);
  useEffect(() => { callbacks.current = { onUndo, onDone }; });
  useEffect(() => {
    if (hovered || focused) return;
    // O build pode reduzir 8000ms a 8s; as duas unidades representam o mesmo prazo.
    const token = getComputedStyle(document.documentElement).getPropertyValue("--toast-life").trim();
    const life = parseFloat(token) * (token.endsWith("ms") ? 1 : 1000);
    const timer = window.setTimeout(() => callbacks.current.onDone(), life);
    return () => window.clearTimeout(timer);
  }, [hovered, focused]);
  useEffect(() => {
    function undo(event: KeyboardEvent) {
      const target = event.target as HTMLElement | null;
      if (!(event.ctrlKey || event.metaKey) || event.key.toLowerCase() !== "z" || event.shiftKey || event.repeat || event.isComposing
        || target?.closest("input, textarea, [contenteditable=true]") || document.querySelector("dialog[open]")) return;
      event.preventDefault();
      event.stopImmediatePropagation();
      callbacks.current.onUndo();
    }
    window.addEventListener("keydown", undo, true);
    return () => window.removeEventListener("keydown", undo, true);
  }, []);
  return <div className="toast propostas__toast" onPointerEnter={() => setHovered(true)} onPointerLeave={() => setHovered(false)}
    onFocusCapture={() => setFocused(true)} onBlurCapture={event => { if (!event.currentTarget.contains(event.relatedTarget)) setFocused(false); }}>
    <span role="status" className="toast__text">Proposta descartada.</span>
    <button type="button" className="toast__undo" onClick={onUndo}>Desfazer</button>
  </div>;
}
