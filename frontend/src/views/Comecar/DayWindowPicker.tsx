// A janela do dia em um toque (W-2), no Hoje e no Começar. Grava pela mesma rota de Ajustes › Horários
// (PATCH /api/settings) e fica na página: quem usa o componente some com ele quando a janela aparece.
import { useQueryClient } from "@tanstack/react-query";
import { useSaveSettings, useSettings } from "../../api/settings";
import ActionLink from "../../components/ActionLink";
import Button from "../../components/Button";
import { focusHeading } from "../Hoje/shared";
import { DAY_WINDOWS, weekWindow } from "./model";
import "./Comecar.css";

export default function DayWindowPicker({ label, onOther }: {
  /** Visível acima dos botões; sem ele, o título ao redor já diz do que se trata. */
  label?: string;
  onOther?: () => void;
}) {
  const client = useQueryClient();
  const settings = useSettings();
  const save = useSaveSettings();
  const ready = Boolean(settings.data) && !save.busy;
  function choose(wake: string, bed: string) {
    if (!ready) return;
    save.mutate({ day_window: weekWindow(wake, bed) }, {
      onSuccess: async () => {
        await Promise.all([
          client.invalidateQueries({ queryKey: ["ritual"] }),
          client.invalidateQueries({ queryKey: ["comecar"] }),
        ]);
        // O botão tocado sai da tela com a janela salva: o foco vai para a manchete, não para o body.
        window.requestAnimationFrame(() => focusHeading(document.querySelector<HTMLElement>("#conteudo h1")));
      },
    });
  }
  return (
    <div className="day-window">
      {label && <p className="day-window__label" id="day-window-label">{label}</p>}
      <div className="day-window__choices" role="group" aria-label={label ? undefined : "Horas do seu dia"} aria-labelledby={label ? "day-window-label" : undefined}>
        {DAY_WINDOWS.map(({ wake, bed, text }) => (
          <Button key={text} aria-disabled={!ready || undefined} onClick={() => choose(wake, bed)}>
            {text}<span className="visually-hidden">, das {wake} às {bed}</span>
          </Button>
        ))}
        <ActionLink icon="i-tempo" to="/ajustes/horarios" onClick={onOther}>Outro horário</ActionLink>
      </div>
      {save.isError && <p className="day-window__error" role="alert">O horário não foi salvo. Tente de novo.</p>}
    </div>
  );
}
