// A janela do dia em um toque (W-2), no Hoje e no Começar. Grava pela mesma rota de Ajustes › Horários
// (PATCH /api/settings) e fica na página: quem usa o componente some com ele quando a janela aparece.
import { useRef } from "react";
import { useQueryClient } from "@tanstack/react-query";
import { useSaveSettings, useSettings } from "../../api/settings";
import { Icon } from "../../app/Icons";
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
  const choices = useRef<HTMLDivElement>(null);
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
  // O aviso some quando os ajustes chegam: o foco segue para o primeiro horário, não para o body.
  async function retry() {
    if (settings.isFetching) return;
    if ((await settings.refetch()).isSuccess) choices.current?.querySelector("button")?.focus();
  }
  return (
    <div className="day-window">
      {label && <p className="day-window__label" id="day-window-label">{label}</p>}
      <div ref={choices} className="day-window__choices" role="group" aria-label={label ? undefined : "Horas do seu dia"} aria-labelledby={label ? "day-window-label" : undefined}>
        {DAY_WINDOWS.map(({ wake, bed, text }) => (
          <Button key={text} aria-disabled={!ready || undefined} onClick={() => choose(wake, bed)}>
            {text}<span className="visually-hidden">, das {wake} às {bed}</span>
          </Button>
        ))}
        <ActionLink icon="i-tempo" to="/ajustes/horarios" onClick={onOther}>Outro horário</ActionLink>
      </div>
      {/* Releitura que falha com os ajustes já na tela não é erro para quem usa os botões. Sem dados, a
          nova tentativa volta a consulta para "pending" e limpa o erro: o aviso fica até os ajustes chegarem. */}
      {!settings.data && settings.errorUpdateCount > 0 && <div className="day-window__load-error">
        <p role="alert"><Icon name="i-erro" /> Não foi possível ler os ajustes de horário.</p>
        <Button aria-disabled={settings.isFetching || undefined} onClick={() => void retry()}>
          {settings.isFetching ? "Tentando de novo…" : "Tentar de novo"}
        </Button>
      </div>}
      {save.isError && <p className="day-window__error" role="alert">O horário não foi salvo. Tente de novo.</p>}
    </div>
  );
}
