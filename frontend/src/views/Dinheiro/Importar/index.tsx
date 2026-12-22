// Dinheiro › Importar (F-11 a F-13, F-50, F-51; 03 §6 e §8). Entram os relatórios da B3 e
// os CSVs da OKX pelas rotas da 1.20: o arquivo fica só na memória, a prévia vem antes de gravar e a
// confirmação reenvia os bytes com o hash da prévia. O OFX dos bancos entra por Mês › Importação; a tela
// manda para lá, assim como o CSV e o XLSX (I-2). `?origem=` abre a origem certa a partir de Ajustes.
import { useCallback, useEffect, useLayoutEffect, useRef, useState, type FormEvent } from "react";
import { skipToken, useQuery, useQueryClient } from "@tanstack/react-query";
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
import { readAgain } from "../../Investimentos/model";
import DriveWealth from "./DriveWealth";
import { accountGoneText, clock, fileName, localDay, lostText, okxCheck, targetAccount, wasRefused } from "./envios";

type Preview = components["schemas"]["InvestmentImportPreview"];
type B3Result = components["schemas"]["BatchResult"];
type OkxResult = components["schemas"]["OkxImportResult"];
const SOURCES = ["b3", "okx", "banco", "drivewealth"] as const;
type Source = (typeof SOURCES)[number];
/** Envio que pode ter entrado. `sha` é o da prévia: muda com o conteúdo, a conta, o mês e a base, e dispensa guardar o arquivo. */
type LostSend = { id: number; source: Source; sha: string; text: string };
/** Só na memória da aba: sair para conferir em Investimentos e voltar não apaga os avisos; recarregar a página, sim. */
const lostSendsKey = ["import-lost-sends"] as const;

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

const okxConflictText = "O mesmo registro da OKX aparece com dados diferentes, neste arquivo ou em uma importação anterior desta conta. Nada foi gravado. Baixe o CSV de novo na OKX ou escolha outro arquivo.";

const quantity = (value: string | null | undefined) => (value ? value.replace(".", ",") : "—");
// Negativa é cobrança, positiva é devolução; nula é desconhecida, diferente de zero.
const feeText = (cents: number | null) => (cents == null ? "Não informada" : `${cents > 0 ? "+" : ""}${money(cents)}`);

function focusTitle() {
  const h1 = document.querySelector<HTMLHeadingElement>("h1.headline__title");
  if (h1) { h1.tabIndex = -1; h1.focus(); }
}

export default function Importar() {
  const client = useQueryClient();
  const accounts = useAccounts();
  const settings = useSettings();
  const today = currentMonth(new Date());
  const [searchParams] = useSearchParams();
  // Cada aviso fica até a mesma prévia ser importada ou a pessoa dizer que conferiu: outro arquivo, conta ou mês não responde se aquele envio entrou.
  const lostSends = useQuery<LostSend[]>({ queryKey: lostSendsKey, queryFn: skipToken, gcTime: Infinity }).data ?? [];
  // Grava no cache, e não no componente, porque a resposta pode chegar depois que a pessoa saiu da tela.
  const setLostSends = (update: (items: LostSend[]) => LostSend[]) => client.setQueryData<LostSend[]>(lostSendsKey, (items = []) => update(items));
  const [source, setSource] = useState<Source>(() => SOURCES.find((item) => item === searchParams.get("origem")) ?? lostSends.at(-1)?.source ?? "b3");
  const [driveWealthTitle, setDriveWealthTitle] = useState("O extrato da DriveWealth entra por aqui.");
  const [accountId, setAccountId] = useState("");
  const [monthField, setMonthField] = useState(displayInput(shiftMonth(today, -1), "month"));
  // Chega à API sempre como AAAA-MM; texto que não vira mês fica vazio e cai na validação do envio.
  const month = parseMonthInput(monthField) ?? "";
  const [file, setFile] = useState<File | null>(null);
  const [errors, setErrors] = useState<Record<string, string>>({});
  const [error, setError] = useState("");
  const unconfirmed = lostSends.filter((item) => item.source === source);
  const pending = unconfirmed.length > 0;
  const lostCount = (value: Source) => lostSends.filter((item) => item.source === value).length;
  // Ao voltar da prévia o campo de arquivo aparece vazio, mas o mesmo arquivo segue em uso.
  const [fileKept, setFileKept] = useState(false);
  const keptFile = fileKept ? file : null;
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
  const account = targetAccount(usable, accountId);
  const accountName = accounts.data?.find((item) => String(item.id) === accountId)?.name;
  const accountGone = Boolean(accounts.data && accountId && !account);
  const monthText = parseMonth(month) ? monthLabel(parseMonth(month)!) : null;
  const annual = source === "b3" && /^b3-(movimentacao|negociacao)-/.test(preview?.parser_version ?? "");
  const trading = preview?.source === "trading";
  // Só ordens e rendimentos diários juntam partes de arquivos diferentes; os demais registros entram um a um.
  const okxScope = source !== "okx" || !preview?.movements.length ? null
    : trading ? "Cada ordem já inclui as partes importadas antes nesta conta, e as ordens fora deste arquivo não aparecem aqui."
      : preview.movements.some((row) => row.kind === "rendimento") ? "Cada rendimento diário já inclui as partes importadas antes nesta conta, e os registros fora deste arquivo não aparecem aqui." : null;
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
    focusTitle();
  }, [title]);

  useLayoutEffect(() => {
    // Um envio em andamento espera a resposta: só ela diz se vira aviso, resultado ou recusa.
    if (!accountGone || busy) return;
    setError("");
    setFileKept(true);
    if (preview) { focusHeading.current = true; setPreview(null); }
  }, [accountGone, busy, preview]);

  function keepLostSend(from: Source, sha: string, text: string) {
    setLostSends((items) => [...items, { id: (items.at(-1)?.id ?? 0) + 1, source: from, sha, text }]);
    // Sem o valor guardado, Investimentos só mostra o que ler do servidor depois deste envio. Se já estiver aberta, a tela lê de novo.
    void client.resetQueries({ queryKey: ["investments"] });
    // A reserva também pode ter mudado; ela lê de novo sem fechar uma seleção em andamento.
    void readAgain(client, "goal-portfolio");
    void client.invalidateQueries({ queryKey: ["settings"] });
  }
  // Só responde aos envios desta mesma prévia. Se a base mudou entre as duas, o hash é outro e o aviso fica.
  const answerLostSends = (sha: string) => { setLostSends((items) => items.filter((item) => item.sha !== sha)); };
  function chooseFile(next: File | null) {
    setFile(next); setFileKept(false);
    if (next && account) setAccountId(String(account.id));
  }
  function reset() {
    setPreview(null); setResult(null); chooseFile(null); setPeriodChecked(false); setError(""); setErrors({});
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
    const sentAt = new Date();
    try { await action(); }
    catch (failure) {
      const refused = wasRefused(failure);
      if (preview && file && !refused) {
        const period = source === "b3" ? ` (${annual ? yearsText : monthText!.full})` : "";
        const check = source === "okx" ? okxCheck(preview.movements) : "Antes de repetir, confira a conta e o período originais e os valores em Investimentos.";
        keepLostSend(source, preview.preview_sha256, lostText(file.name, `${account!.name}${period}`, sentAt, check));
        setFileKept(true);
        focusHeading.current = true;
        setPreview(null);
        return;
      }
      // A recusa pode ser da conta, arquivada em outra aba depois da última leitura da lista.
      if (failure instanceof ApiError && failure.status === 422) void client.invalidateQueries({ queryKey: ["money", "accounts"] });
      const code = failure instanceof ApiError ? failure.code : "";
      const stale = code === "investment_preview_changed";
      const conflict = code === "okx_id_conflict";
      setError(conflict ? okxConflictText : !refused ? `${failure instanceof ApiError ? failure.message : "Não foi possível ler o arquivo."} A prévia não grava nada.`
        // O campo de arquivo volta vazio na tela; o nome diz qual será lido de novo.
        : stale && file ? `${failure.message} Nada foi gravado, e ${fileName(file)} continua escolhido.` : failure.message);
      if (preview && (stale || conflict)) {
        // Repetir a confirmação daria o mesmo erro: volta para a escolha do arquivo.
        focusHeading.current = true;
        if (conflict) chooseFile(null);
        setPreview(null);
      }
    } finally { busyRef.current = false; setBusy(false); }
  }
  function askPreview(event: FormEvent) {
    event.preventDefault();
    const problems: Record<string, string> = {};
    if (!account) problems.account = "Escolha a conta.";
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
    if (!account || !preview || !file || (annual && !preview.years.length)) return;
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
        setResult({ title: "Arquivo da OKX importado.", text: done.movements ? `${plural(done.movements, "movimento", "movimentos")} no histórico da OKX para este arquivo.` : "Este arquivo não tem movimentos para o histórico da OKX." });
      }
      focusHeading.current = true;
      answerLostSends(preview.preview_sha256);
      setPreview(null);
      await Promise.all([readAgain(client, "investments"), readAgain(client, "goal-portfolio"), client.invalidateQueries({ queryKey: ["settings"] })]);
    });
  }

  const integration = settings.data?.integrations.find((item) => item.name === (source === "okx" ? "okx" : "b3"));
  const checking = settings.fetchStatus !== "idle";
  // Depois de um envio sem confirmação, a leitura anterior a ele não serve de conferência.
  // Sem rede, o React Query pausa a leitura e a retoma sozinho quando a conexão volta.
  const last = settings.fetchStatus === "paused" && (pending || settings.isPending) ? "Sem rede, a leitura está pausada. Reconecte para ver a última importação."
    : settings.isPending || (pending && checking) ? "Lendo a última importação…"
    : settings.isError ? "Não foi possível ler a última importação."
    // A OKX também atualiza este horário pela API, o que não diz nada sobre o arquivo.
    : integration?.last_success_at ? `${integration.detail === "v1" ? "Última leitura pela API" : "Última importação"} em ${shortDate(localDay(new Date(integration.last_success_at)))} às ${clock(new Date(integration.last_success_at))}.`
    : "Nenhuma importação registrada ainda.";

  const goneNotice = accountGone && <p className="notice notice--attention" role="alert"><Icon name="i-atencao" />{accountGoneText(accountName, usable.length > 0)}</p>;
  const lostNotices = pending && <ul className="import-warnings" aria-label="Envios sem confirmação">{unconfirmed.map((item) =>
    <li key={item.id} className="notice notice--attention"><Icon name="i-atencao" />
      <div style={{ display: "grid", gap: "var(--space-2)", justifyItems: "start", minWidth: 0, overflowWrap: "anywhere" }}>
        <p id={`import-lost-${item.id}`} role="alert" style={{ margin: 0 }}>{item.text}</p>
        {/* O botão sai junto com o aviso; o foco vai para o título para não cair no body. */}
        <div className="review__actions" style={{ alignItems: "center" }}>
          <Button aria-describedby={`import-lost-${item.id} import-lost-effect-${item.id}`} onClick={() => { setLostSends((items) => items.filter((other) => other.id !== item.id)); focusTitle(); }}>Já conferi este envio</Button>
          <p id={`import-lost-effect-${item.id}`} style={{ margin: 0 }}>Só retira este aviso, sem mudar a carteira.</p>
        </div>
      </div></li>)}</ul>;

  return <>
    <PageHeader kicker={`Mês · ${monthLabel(parseMonth(today)!).full}`} title={title} long />
    <div className="money">
      <nav className="money-nav" aria-label="Telas do mês"><ul>
        <li><NavLink className="money-nav__link" to={`/mes/${today}`}>Calendário</NavLink></li>
        <li><NavLink className="money-nav__link" to={`/mes/${today}/importacao`}>Importação</NavLink></li>
      </ul></nav>
      <LoadState queries={[accounts]} what="as contas" staleTitle="Contas desatualizadas" />
      {result && lostNotices}
      {result && <section className="next-step" aria-labelledby="import-done">
        <div className="next-step__body"><h2 id="import-done" className="next-step__title">{result.text}</h2>
          <p className="next-step__meta">Os valores aparecem em Investimentos, com a data de cada posição.</p></div>
        <div className="next-step__actions"><ButtonLink variant="primary" to="/dinheiro/investimentos">Ver investimentos</ButtonLink><Button onClick={reset}>Importar outro arquivo</Button></div>
      </section>}
      {accounts.data && !result && !preview && <>
        <fieldset className="import-kinds" disabled={busy}>
          <legend>O que você vai importar</legend>
          {([["b3", "Relatório da B3", "Consolidado mensal, Movimentação ou Negociação em Excel"], ["okx", "Arquivo da OKX", "CSV de Funding ou de Trading"], ["drivewealth", "Extrato mensal da DriveWealth", "PDF da conta internacional do Inter"], ["banco", "Extrato ou fatura do banco", "OFX, CSV, XLSX ou fatura Inter em PDF"]] as const).map(([value, label, hint]) =>
            <label key={value} className="money-check"><input type="radio" name="source" value={value} checked={source === value} onChange={() => { setSource(value); setAccountId(""); chooseFile(null); setErrors({}); setError(""); }} /><span>{label} <span className="money-note">· {hint}</span>{lostCount(value) > 0 && <strong> · {plural(lostCount(value), "envio sem confirmação", "envios sem confirmação")}</strong>}</span></label>)}
        </fieldset>
        {source === "drivewealth" ? <DriveWealth onTitleChange={setDriveWealthTitle} lostNotices={lostNotices} onLost={(sha, text) => keepLostSend("drivewealth", sha, text)} onImported={answerLostSends} accounts={accounts.data} /> : <section className="stage" aria-label="Arquivo"><div className="stage__frame">
          {source === "banco" ? <div className="import-form">
            <h2>Extratos e faturas dos bancos</h2>
            <p>Em Mês › Importação, escolha o extrato em OFX, CSV ou XLSX, ou a fatura do cartão Inter em PDF. Confira a prévia antes de importar.</p>
            <ButtonLink variant="primary" to={`/mes/${today}/importacao`}>Importar extrato ou fatura do mês</ButtonLink>
          </div> : !usable.length ? <div className="import-form">
            <h2>{source === "b3" ? "Relatório da B3" : "Arquivo da OKX"}</h2>
            <p>{source === "b3" ? "Cadastre a conta de investimento da B3, em reais, antes de importar o relatório." : "Cadastre a conta de investimento da OKX antes de importar o arquivo."}</p>
            {goneNotice}
            {lostNotices}
            <ButtonLink to="/dinheiro/contas">Ver contas</ButtonLink>
          </div> : <form ref={form} className="import-form" onSubmit={askPreview} noValidate aria-busy={busy}>
            <h2>{source === "b3" ? "Relatório da B3" : "Arquivo da OKX"}</h2>
            {goneNotice}
            {(usable.length > 1 || !account) && <div className="field"><label className="field__label" htmlFor="import-account">Conta</label>
              <select id="import-account" disabled={busy} className="field__control" value={account?.id ?? ""} aria-invalid={Boolean(errors.account) || undefined} aria-describedby={errors.account ? "import-account-error" : undefined} onChange={(event) => {
                setAccountId(event.target.value); setErrors({});
                // Com uma só conta, o seletor sai ao escolher; o foco vai para o título para não cair no body.
                if (usable.length === 1) focusTitle();
              }}>
                {!account && <option value="" disabled>Escolha a conta</option>}
                {usable.map((item) => <option key={item.id} value={item.id}>{item.name}</option>)}
              </select><FieldError id="import-account-error" message={errors.account} /></div>}
            {usable.length === 1 && account && <p className="money-note">Vai para a conta {account.name}.</p>}
            {source === "b3" && <FormInput id="import-month" label="Mês do relatório" kind="month" value={monthField} onChange={setMonthField} disabled={busy} error={errors.month}
              note="Vale para o consolidado mensal, que chega no começo do mês seguinte. Em Movimentação e Negociação, os anos serão lidos do arquivo." />}
            <div className="field"><label className="field__label" htmlFor="import-file">{source === "b3" ? "Arquivo do relatório" : "Arquivo CSV"}</label>
              <input id="import-file" disabled={busy} name="file" className="field__control" type="file" accept={source === "b3" ? ".xlsx" : ".csv"} aria-invalid={Boolean(errors.file) || undefined} aria-describedby={[keptFile && "import-file-kept", errors.file && "import-file-error"].filter(Boolean).join(" ") || undefined} onChange={(event) => chooseFile(event.target.files?.[0] ?? null)} />
              {keptFile && <p id="import-file-kept" className="money-note" style={{ overflowWrap: "anywhere" }}>Arquivo escolhido: {fileName(keptFile)}</p>}
              <FieldError id="import-file-error" message={errors.file} /></div>
            {lostNotices}
            <p className="money-note" role={pending ? "status" : undefined}>{!pending && "Nada é gravado antes de você conferir a prévia. "}{last}</p>
            {pending && <p className="money-note">O horário da última importação pode ser de outro arquivo ou de outra conta.</p>}
            {error && <p className="notice notice--attention" role="alert"><Icon name="i-atencao" />{error}</p>}
            <div className="review__actions"><Button type="submit" variant="primary" aria-disabled={busy || undefined}>{busy ? "Lendo o arquivo…" : "Ver a prévia"}</Button>
              {pending && <><Button aria-disabled={checking || undefined} onClick={() => { if (!checking) void settings.refetch(); }}>Conferir a última importação</Button>
                <ButtonLink to="/dinheiro/investimentos">Ver investimentos</ButtonLink></>}</div>
          </form>}
        </div></section>}
      </>}
      {preview && <>
        <p className="money-note">{file && `${fileName(file)} · `}{accountName}{source === "b3" ? ` · ${annual ? yearsText || "Sem ano identificado" : monthText!.full}` : ""}</p>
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
          {okxScope && <p className="money-note">{okxScope}</p>}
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
