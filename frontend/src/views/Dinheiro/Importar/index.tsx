// Dinheiro › Importar (F-11 a F-13, F-50, F-51; 03 §6 e §8). Entram os relatórios da B3 e
// os CSVs da OKX pelas rotas da 1.20: o arquivo fica só na memória, a prévia vem antes de gravar e a
// confirmação reenvia os bytes com o hash da prévia. O OFX dos bancos entra por Mês › Importação; a tela
// manda para lá, assim como o CSV e o XLSX (I-2). `?origem=` abre a origem certa a partir de Ajustes.
import { useCallback, useEffect, useRef, useState, type FormEvent } from "react";
import { useQueryClient } from "@tanstack/react-query";
import { NavLink, useSearchParams } from "react-router-dom";
import { ApiError, postFile } from "../../../api/client";
import type { components } from "../../../api/types";
import { useSettings } from "../../../api/settings";
import { currentMonth, monthLabel, parseMonth } from "../../../app/month";
import { Icon } from "../../../app/Icons";
import Button, { ButtonLink } from "../../../components/Button";
import FormInput from "../../../components/FormInput";
import { displayInput, inputError, parseMonthInput } from "../../../components/FormInput/parse";
import PageHeader from "../../../components/PageHeader";
import { useAccounts } from "../api";
import { importHeadline, money, plural, shiftMonth, shortDate, type Account } from "../model";
import { FieldError, LoadState } from "../shared";
import DriveWealth from "./DriveWealth";

type Preview = components["schemas"]["InvestmentImportPreview"];
type B3Result = components["schemas"]["BatchResult"];
type OkxResult = components["schemas"]["OkxImportResult"];
const SOURCES = ["b3", "okx", "banco", "drivewealth"] as const;
type Source = (typeof SOURCES)[number];

const movementText: Record<components["schemas"]["MovementKind"], string> = {
  entrada_de_dinheiro: "Entrada de dinheiro", retirada: "Retirada", compra: "Compra", venda: "Venda", conversao: "Conversão",
  rendimento: "Rendimento", imposto_retido: "Imposto retido", taxa: "Taxa", vencimento: "Vencimento", cambio: "Câmbio",
  evento: "Evento do ativo", aplicacao_interna: "Aplicação interna", airdrop: "Airdrop",
};
const warningText: Record<string, string> = {
  b3_month_mismatch: "As datas dentro do relatório não batem com o mês informado. Confira o mês antes de importar.",
  b3_no_position: "O relatório não tem posições.",
  b3_month_required: "Informe o mês do relatório.",
  b3_fund_classification_required: "Há fundos sem tipo definido no relatório. Eles entram como “outro”.",
  b3_asset_mapping_required: "Sem cadastro correspondente. Importe o consolidado mensal para cadastrar o ativo e envie este relatório de novo.",
  b3_asset_ambiguous: "Mais de um cadastro corresponde ao ativo. O relatório anual não distingue os investimentos. Esta linha não será importada.",
  b3_right_ignored: "Direito ou recibo de subscrição. Esta linha não será importada.",
  b3_future_ignored: "Contrato futuro. Esta linha não será importada.",
  b3_liquidation_ignored: "Liquidação já coberta pela Negociação. Esta linha não será importada de novo.",
  amount_brl_missing: "Há movimentos sem valor em reais no arquivo. O TomorrowPath não estima esse valor.",
  // O leitor emite este código para todo depósito ou saque fora do real, inclusive quando o arquivo traz o valor em reais.
  "entrada sem valor em reais": "Depósitos e saques em cripto ou outra moeda mudam a quantidade, mas não contam no guardado, mesmo com valor em reais.",
};

const quantity = (value: string | null | undefined) => (value ? value.replace(".", ",") : "—");
// Negativa é cobrança, positiva é devolução; nula é desconhecida, diferente de zero.
const feeText = (cents: number | null) => (cents == null ? "Não informada" : `${cents > 0 ? "+" : ""}${money(cents)}`);
const fileName = (file: File) => file.name.replace(/[\\/:*?"<>|]/g, "_").slice(0, 120) || "arquivo";

export default function Importar() {
  const client = useQueryClient();
  const accounts = useAccounts();
  const settings = useSettings();
  const today = currentMonth(new Date());
  const [searchParams] = useSearchParams();
  const [source, setSource] = useState<Source>(() => SOURCES.find((item) => item === searchParams.get("origem")) ?? "b3");
  const [driveWealthTitle, setDriveWealthTitle] = useState("O extrato da DriveWealth entra por aqui.");
  const [accountId, setAccountId] = useState("");
  const [monthField, setMonthField] = useState(displayInput(shiftMonth(today, -1), "month"));
  // Chega à API sempre como AAAA-MM; texto que não vira mês fica vazio e cai na validação do envio.
  const month = parseMonthInput(monthField) ?? "";
  const [file, setFile] = useState<File | null>(null);
  const [errors, setErrors] = useState<Record<string, string>>({});
  const [error, setError] = useState("");
  const [busy, setBusy] = useState(false);
  const [preview, setPreview] = useState<Preview | null>(null);
  const [periodChecked, setPeriodChecked] = useState(false);
  const [result, setResult] = useState<{ title: string; text: string } | null>(null);
  const [movementsCut, setMovementsCut] = useState(false);
  // Mede a sobra de verdade: a tabela pode caber ou não na mesma largura de tela, conforme os nomes e valores.
  const watchMovements = useCallback((region: HTMLDivElement | null) => {
    if (!region) return;
    const observer = new ResizeObserver(() => setMovementsCut(region.scrollWidth > region.clientWidth));
    observer.observe(region);
    observer.observe(region.firstElementChild!);
    return () => observer.disconnect();
  }, []);
  const form = useRef<HTMLFormElement>(null);
  const focusHeading = useRef(false);
  const busyRef = useRef(false);

  const usable = (accounts.data ?? []).filter((item: Account) => !item.archived_at && item.kind === "investimento"
    && (source === "b3" ? item.custodian === "B3" && item.currency === "BRL" : item.custodian === "OKX"));
  const account = usable.find((item) => String(item.id) === accountId) ?? usable[0];
  const monthText = parseMonth(month) ? monthLabel(parseMonth(month)!) : null;
  const annual = source === "b3" && /^b3-(movimentacao|negociacao)-/.test(preview?.parser_version ?? "");
  const trading = preview?.source === "trading";
  const internalTransfers = preview?.internal_transfer_count ?? 0;
  const yearsText = new Intl.ListFormat("pt-BR").format((preview?.years ?? []).map(String));
  const confirmLabel = annual ? `Substituir os movimentos de ${yearsText} nesta conta` : `O relatório é de ${monthText?.full}`;
  const confirmAction = source === "okx" ? "Importar o arquivo da OKX" : annual ? `Substituir ${yearsText}` : `Importar o relatório de ${monthText?.name}`;
  const title = result?.title ?? (preview ? importHeadline({ positions: preview.positions.length, movements: preview.movements.length, prices: preview.prices.length }, source === "b3" ? "b3" : "okx")
    : source === "banco" ? "Importar extrato ou fatura do banco" : source === "drivewealth" ? driveWealthTitle : "Relatórios da B3 e arquivos da OKX entram por aqui.");
  useEffect(() => { document.title = `${title} · TomorrowPath`; }, [title]);
  useEffect(() => {
    if (!focusHeading.current) return;
    // O título muda com a etapa (escolha, prévia, resultado); o foco acompanha para não cair no body.
    focusHeading.current = false;
    const h1 = document.querySelector<HTMLHeadingElement>("h1.headline__title");
    if (h1) { h1.tabIndex = -1; h1.focus(); }
  }, [title]);

  function reset() {
    setPreview(null); setResult(null); setFile(null); setPeriodChecked(false); setError(""); setErrors({});
    focusHeading.current = true;
  }
  const query = () => {
    const params = new URLSearchParams({ account_id: String(account!.id), filename: fileName(file!) });
    if (source === "b3") params.set("month", month);
    return params;
  };
  async function run(action: () => Promise<void>) {
    if (busyRef.current) return;
    busyRef.current = true; setBusy(true); setError("");
    try { await action(); }
    catch (failure) {
      setError(failure instanceof ApiError ? failure.message : "Não foi possível ler o arquivo. Nada foi gravado.");
      if (failure instanceof ApiError && failure.code === "investment_preview_changed") setPreview(null);
    } finally { busyRef.current = false; setBusy(false); }
  }
  function askPreview(event: FormEvent) {
    event.preventDefault();
    const problems: Record<string, string> = {};
    if (source === "b3" && !parseMonth(month)) problems.month = monthField.trim() ? inputError("month") : "Escolha o mês do relatório.";
    if (!file) problems.file = source === "b3" ? "Escolha o relatório em Excel." : "Escolha o arquivo CSV da OKX.";
    setErrors(problems);
    if (Object.keys(problems).length) { form.current?.querySelector<HTMLElement>(`#import-${Object.keys(problems)[0]}`)?.focus(); return; }
    void run(async () => {
      const data = await postFile<Preview>(`/api/investments/imports/${source}/preview?${query()}`, file!);
      focusHeading.current = true;
      setPeriodChecked(false);
      setPreview(data);
    });
  }
  function confirm() {
    if (!preview || !file || (annual && !preview.years.length)) return;
    if (source === "b3" && !periodChecked) { setErrors({ confirm: annual ? `Confirme a substituição dos movimentos de ${yearsText} nesta conta.` : `Confirme que o relatório é de ${monthText!.full}.` }); document.getElementById("import-confirm-period")?.focus(); return; }
    setErrors({});
    void run(async () => {
      const params = query();
      params.set("preview_sha256", preview.preview_sha256);
      if (source === "b3") params.set("month_confirmed", "true");
      if (source === "b3") {
        const done = await postFile<B3Result>(`/api/investments/imports/b3/confirm?${params}`, file);
        setResult({ title: `Relatório de ${annual ? yearsText : monthText!.name} importado.`, text: `${plural(done.positions, "posição", "posições")} e ${plural(done.movements, "movimento", "movimentos")} gravados${done.assets_created ? `, com ${plural(done.assets_created, "investimento novo", "investimentos novos")}` : ""}.` });
      } else {
        const done = await postFile<OkxResult>(`/api/investments/imports/okx/confirm?${params}`, file);
        setResult({ title: "Arquivo da OKX importado.", text: `${plural(done.movements, "movimento", "movimentos")} no histórico da OKX.` });
      }
      focusHeading.current = true;
      setPreview(null);
      await Promise.all([client.invalidateQueries({ queryKey: ["investments"] }), client.invalidateQueries({ queryKey: ["settings"] })]);
    });
  }

  const integration = settings.data?.integrations.find((item) => item.name === (source === "okx" ? "okx" : "b3"));
  const last = integration?.last_success_at
    ? `Última importação em ${shortDate(new Intl.DateTimeFormat("en-CA", { timeZone: "America/Sao_Paulo" }).format(new Date(integration.last_success_at)))} às ${new Intl.DateTimeFormat("pt-BR", { timeZone: "America/Sao_Paulo", hour: "2-digit", minute: "2-digit" }).format(new Date(integration.last_success_at))}.`
    : "Nenhuma importação registrada ainda.";

  return <>
    <PageHeader kicker={`Mês · ${monthLabel(parseMonth(today)!).full}`} title={title} long />
    <div className="money">
      <nav className="money-nav" aria-label="Telas do mês"><ul>
        <li><NavLink className="money-nav__link" to={`/mes/${today}`}>Calendário</NavLink></li>
        <li><NavLink className="money-nav__link" to={`/mes/${today}/importacao`}>Importação</NavLink></li>
      </ul></nav>
      <LoadState queries={[accounts]} what="as contas" staleTitle="Contas desatualizadas" />
      {result && <section className="next-step" aria-labelledby="import-done">
        <div className="next-step__body"><h2 id="import-done" className="next-step__title">{result.text}</h2>
          <p className="next-step__meta">Os valores aparecem em Investimentos, com a data de cada posição.</p></div>
        <div className="next-step__actions"><ButtonLink variant="primary" to="/dinheiro/investimentos">Ver investimentos</ButtonLink><Button onClick={reset}>Importar outro arquivo</Button></div>
      </section>}
      {accounts.data && !result && !preview && <>
        <fieldset className="import-kinds" disabled={busy}>
          <legend>O que você vai importar</legend>
          {([["b3", "Relatório da B3", "Consolidado mensal, Movimentação ou Negociação em Excel"], ["okx", "Arquivo da OKX", "CSV de Funding ou de Trading"], ["drivewealth", "Extrato mensal da DriveWealth", "PDF da conta internacional do Inter"], ["banco", "Extrato ou fatura do banco", "OFX, CSV, XLSX ou fatura Inter em PDF"]] as const).map(([value, label, hint]) =>
            <label key={value} className="money-check"><input type="radio" name="source" value={value} checked={source === value} onChange={() => { setSource(value); setAccountId(""); setFile(null); setErrors({}); setError(""); }} /><span>{label} <span className="money-note">· {hint}</span></span></label>)}
        </fieldset>
        {source === "drivewealth" ? <DriveWealth onTitleChange={setDriveWealthTitle} accounts={accounts.data.filter(item => !item.archived_at && item.kind === "investimento" && item.custodian === "DriveWealth" && item.currency === "USD")} /> : <section className="stage" aria-label="Arquivo"><div className="stage__frame">
          {source === "banco" ? <div className="import-form">
            <h2>Extratos e faturas dos bancos</h2>
            <p>Em Mês › Importação, escolha o extrato em OFX, CSV ou XLSX, ou a fatura do cartão Inter em PDF. Confira a prévia antes de importar.</p>
            <ButtonLink variant="primary" to={`/mes/${today}/importacao`}>Importar extrato ou fatura do mês</ButtonLink>
          </div> : !usable.length ? <div className="import-form">
            <h2>{source === "b3" ? "Relatório da B3" : "Arquivo da OKX"}</h2>
            <p>{source === "b3" ? "Cadastre a conta de investimento da B3, em reais, antes de importar o relatório." : "Cadastre a conta de investimento da OKX antes de importar o arquivo."}</p>
            <ButtonLink to="/dinheiro/contas">Ver contas</ButtonLink>
          </div> : <form ref={form} className="import-form" onSubmit={askPreview} noValidate aria-busy={busy}>
            <h2>{source === "b3" ? "Relatório da B3" : "Arquivo da OKX"}</h2>
            {usable.length > 1 && <div className="field"><label className="field__label" htmlFor="import-account">Conta</label>
              <select id="import-account" disabled={busy} className="field__control" value={account?.id} onChange={(event) => setAccountId(event.target.value)}>
                {usable.map((item) => <option key={item.id} value={item.id}>{item.name}</option>)}
              </select></div>}
            {usable.length === 1 && <p className="money-note">Vai para a conta {account!.name}.</p>}
            {source === "b3" && <FormInput id="import-month" label="Mês do relatório" kind="month" value={monthField} onChange={setMonthField} disabled={busy} error={errors.month}
              note="Vale para o consolidado mensal, que chega no começo do mês seguinte. Em Movimentação e Negociação, os anos serão lidos do arquivo." />}
            <div className="field"><label className="field__label" htmlFor="import-file">{source === "b3" ? "Arquivo do relatório" : "Arquivo CSV"}</label>
              <input id="import-file" disabled={busy} name="file" className="field__control" type="file" accept={source === "b3" ? ".xlsx" : ".csv"} aria-invalid={Boolean(errors.file) || undefined} aria-describedby={errors.file ? "import-file-error" : undefined} onChange={(event) => setFile(event.target.files?.[0] ?? null)} />
              <FieldError id="import-file-error" message={errors.file} /></div>
            <p className="money-note">Nada é gravado antes de você conferir a prévia. {last}</p>
            {error && <p className="notice notice--attention" role="alert"><Icon name="i-atencao" />{error}</p>}
            <div className="review__actions"><Button type="submit" variant="primary" aria-disabled={busy || undefined}>{busy ? "Lendo o arquivo…" : "Ver a prévia"}</Button></div>
          </form>}
        </div></section>}
      </>}
      {preview && <>
        <p className="money-note">{file && `${fileName(file)} · `}{account?.name}{source === "b3" ? ` · ${annual ? yearsText || "Sem ano identificado" : monthText!.full}` : ""}</p>
        {preview.warnings.length > 0 && <ul className="import-warnings" aria-label="Avisos da leitura">{[...new Set(preview.warnings.map((code) => warningText[code] ?? "O arquivo tem um trecho que o leitor não reconheceu. Confira a prévia."))].map((text) =>
          <li key={text} className="notice notice--attention"><Icon name="i-atencao" />{text}</li>)}</ul>}
        <section className="stage" aria-label="Prévia"><div className="stage__frame money">
          {preview.positions.length > 0 && <div className="import-table" role="region" aria-label="Tabela de posições" tabIndex={0}><table>
            <caption>Posições</caption>
            <thead><tr><th scope="col">Investimento</th><th scope="col">Data</th><th scope="col" className="num">Quantidade</th><th scope="col" className="num">Valor</th></tr></thead>
            <tbody>{preview.positions.map((row, index) => <tr key={index}>
              <td>{row.asset.name}</td><td>{shortDate(row.as_of)}</td><td className="num">{quantity(row.quantity)}</td>
              <td className="num">{row.value_cents == null ? "Valor não informado" : money(row.value_cents)}</td>
            </tr>)}</tbody></table></div>}
          {source === "okx" && preview.movements.length > 0 && movementsCut && <p className="money-note">{trading ? "Role a tabela para o lado para ver o valor em reais e a taxa." : "Role a tabela para o lado para ver o valor em reais."}</p>}
          {preview.movements.length > 0 && <div ref={source === "okx" ? watchMovements : undefined} className="import-table" role="region" aria-label="Tabela de movimentos" tabIndex={0}><table>
            <caption>Movimentos</caption>
            <thead><tr><th scope="col">Data</th><th scope="col">Tipo</th><th scope="col">Investimento</th><th scope="col" className="num">Quantidade</th><th scope="col" className="num">Valor em reais</th>{trading && <th scope="col" className="num">Taxa em reais</th>}</tr></thead>
            <tbody>{preview.movements.map((row, index) => <tr key={index}>
              <td>{shortDate(row.posted_on)}</td><td>{movementText[row.kind]}</td><td>{row.asset?.name ?? "Dinheiro"}</td>
              <td className="num">{quantity(row.quantity)}</td><td className="num">{row.amount_cents == null ? "Sem valor em reais" : money(row.amount_cents)}</td>
              {trading && <td className="num">{feeText(row.fee_cents)}</td>}
            </tr>)}</tbody></table></div>}
          {trading && preview.movements.length > 0 && <p className="money-note">Taxa negativa foi cobrada e positiva foi devolvida. Para saber se o valor em reais já inclui a taxa, confira a ordem no histórico da OKX.</p>}
          {internalTransfers > 0 && <p className="money-note">{plural(internalTransfers, "transferência interna ficou", "transferências internas ficaram")} fora da lista. O saldo só mudou de lugar dentro da OKX.</p>}
          {!preview.positions.length && !preview.movements.length && !internalTransfers && <p>O arquivo não trouxe nada para importar.</p>}
          {preview.skipped_rows.length > 0 && <div className="import-table" role="region" aria-label="Tabela de linhas não importadas" tabIndex={0}><table>
            <caption>Linhas não importadas</caption>
            <thead><tr><th scope="col">Linha no arquivo</th><th scope="col">Motivo</th></tr></thead>
            <tbody>{preview.skipped_rows.map((row) => <tr key={`${row.line}-${row.code}`}>
              <td>{row.line}</td><td>{warningText[row.code] ?? "Linha não reconhecida. Confira o arquivo antes de tentar de novo."}</td>
            </tr>)}</tbody>
          </table></div>}
        </div></section>
        <section className="next-step" aria-labelledby="import-next">
          <div className="next-step__body"><h2 id="import-next" className="next-step__title">{annual ? `Substituir os movimentos de ${yearsText}` : source === "b3" ? `Conferir e importar o relatório de ${monthText!.name}` : "Conferir e importar o arquivo da OKX"}</h2>
            <p className="next-step__meta">{source === "okx" ? "Registros que já estavam no TomorrowPath não entram de novo." : annual ? `Os movimentos de ${yearsText} importados antes por este tipo de relatório serão substituídos nesta conta, inclusive os que não aparecem neste arquivo. Movimentos manuais e de outros anos serão preservados.` : "Reimportar o mesmo mês troca as posições daquele mês."}</p>
            {annual && <>
              <p className="next-step__meta">{preview.parser_version.startsWith("b3-movimentacao-") ? "Os proventos do consolidado desses anos serão substituídos pelos deste relatório." : "As liquidações de compras e vendas desses anos dão lugar às negociações deste relatório."}</p>
              <p className="next-step__meta">As posições mensais serão preservadas.</p>
              {!preview.years.length && <p className="notice notice--attention">Não foi possível identificar um ano no arquivo. Escolha outro relatório.</p>}
            </>}
            {source === "b3" && <><label className="money-check"><input id="import-confirm-period" type="checkbox" checked={periodChecked} aria-invalid={Boolean(errors.confirm) || undefined} aria-describedby={errors.confirm ? "import-confirm-error" : undefined} onChange={(event) => { setPeriodChecked(event.target.checked); setErrors({}); }} /><span>{confirmLabel}</span></label>
              <FieldError id="import-confirm-error" message={errors.confirm} /></>}
            {error && <p className="notice notice--attention" role="alert"><Icon name="i-atencao" />{error}</p>}
          </div>
          <div className="next-step__actions">
            <Button variant="primary" aria-disabled={busy || (annual && !preview.years.length) || undefined} onClick={confirm}>{busy ? "Importando…" : confirmAction}</Button>
            <Button variant="ghost" aria-disabled={busy || undefined} onClick={() => { if (!busy) reset(); }}>Escolher outro arquivo</Button>
          </div>
        </section>
      </>}
    </div>
  </>;
}
