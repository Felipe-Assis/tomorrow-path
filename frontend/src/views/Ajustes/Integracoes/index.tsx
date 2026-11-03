import type { Settings } from "../../../api/settings";
import { Icon } from "../../../app/Icons";
import { ButtonLink } from "../../../components/Button";
import Clima from "../Clima";
import { PluggyCard } from "../Pluggy";

const names: Record<string, string> = { pluggy: "Meu Pluggy", weather: "Clima", b3: "B3", inter: "Conta internacional do Inter", google: "Google Agenda", okx: "OKX", quotes: "Cotações", tiingo: "Tiingo", ptax: "PTAX do Banco Central", alpha_vantage: "Alpha Vantage", coingecko: "CoinGecko", lastfm: "Last.fm", band: "Pulseira", mcp: "Claude (MCP)" };

export const integrationName = (name: string) => names[name] ?? name;
export function date(iso: string) {
  const value = new Date(iso.length === 10 ? `${iso}T12:00:00Z` : iso);
  const year = new Intl.DateTimeFormat("pt-BR", { timeZone: "America/Sao_Paulo", year: "numeric" });
  return new Intl.DateTimeFormat("pt-BR", {
    timeZone: "America/Sao_Paulo", day: "2-digit", month: "2-digit",
    ...(year.format(value) === year.format(new Date()) ? {} : { year: "numeric" as const }),
  }).format(value);
}
export function lastRead(iso: string | null) {
  if (!iso) return "Nenhuma leitura registrada";
  const time = new Intl.DateTimeFormat("pt-BR", { timeZone: "America/Sao_Paulo", hour: "2-digit", minute: "2-digit" }).format(new Date(iso));
  return `Última leitura em ${date(iso)} às ${time}`;
}

export default function Integracoes({ settings }: { settings: Settings }) {
  return <section id="integracoes" className="ajustes__section" aria-labelledby="integrations-title">
    <h2 id="integrations-title">Integrações</h2>
    <div className="ajustes__map">
      {([ ["Neste PC", ["b3", "inter"]], ["Na internet", ["google", "okx", "quotes", "band", "mcp", "weather", "pluggy"]] ] as const).map(([title, ids]) => <section key={title} className="ajustes__zone" aria-label={title}>
        <h3>{title}</h3><ul>{settings.integrations.filter(item => (ids as readonly string[]).includes(item.name)).map(item => <li key={item.name}><a href={`#integration-${item.name}`}>{integrationName(item.name)}</a></li>)}</ul>
      </section>)}
    </div>
    {settings.integrations.map(item => {
      if (item.name === "google") return <article id="integration-google" key={item.name} className="ajustes__integration"><h3>Google Agenda</h3><p>Só leitura · agendas escolhidas em Ajustes</p><a className="button button--secondary" href="#google">Ver a conexão com o Google</a></article>;
      if (item.name === "weather") return <Clima key={item.name} />;
      if (item.name === "pluggy") return <PluggyCard key={item.name} />;
      if (["tiingo", "ptax", "alpha_vantage", "sgs_cdi", "sgs_ipca", "coingecko", "lastfm"].includes(item.name)) return null;
      if (item.name === "okx") return <article id="integration-okx" key={item.name} className="ajustes__integration" aria-labelledby="title-okx"><h3 id="title-okx">OKX</h3><p className="ajustes__state"><Icon name={item.status === "erro" || item.status === "atrasada" ? "i-erro" : "i-ajustes"} />{item.status === "ok" ? "Leitura concluída" : item.last_success_at ? "Leitura atrasada" : "Nenhum arquivo importado"}</p><p>Histórico por arquivo CSV · API só de leitura</p><p className="muted">{lastRead(item.last_success_at)}</p><ButtonLink to="/dinheiro/importar?origem=okx">Importar um arquivo da OKX</ButtonLink><ButtonLink to="#okx">Conectar e atualizar a OKX</ButtonLink></article>;
      if (item.name === "mcp") return <article id="integration-mcp" key={item.name} className="ajustes__integration" aria-labelledby="title-mcp"><h3 id="title-mcp">Claude (MCP)</h3><p className="ajustes__state"><Icon name="i-ajustes" />{settings.mcp_enabled ? "Ligado" : "Desligado"}</p><a className="button button--secondary" href="#mcp">Ver o acesso do Claude</a></article>;

      const status = item.status === "ok" ? "Leitura concluída" : item.status === "atrasada" ? "Leitura atrasada" : item.status === "precisa_entrar" ? "Entre de novo para atualizar" : item.status === "erro" ? "Não foi possível atualizar" : "Nenhum arquivo importado";
      if (item.name === "quotes") return <article id="integration-quotes" key={item.name} className="ajustes__integration"><h3>Cotações</h3><p className="ajustes__state"><Icon name={item.status === "erro" || item.status === "atrasada" ? "i-erro" : "i-ajustes"} />{item.status === "desligada" ? "Desligada" : status}</p><p className="muted">{lastRead(item.last_success_at)}</p><a className="button button--secondary" href="#cotacoes">Ver as cotações</a></article>;
      const future = !["b3", "inter", "okx", "band"].includes(item.name);
      return <article id={`integration-${item.name}`} key={item.name} className="ajustes__integration" aria-labelledby={`title-${item.name}`}>
        <h3 id={`title-${item.name}`}>{integrationName(item.name)}</h3>
        <p className="ajustes__state"><Icon name={item.status === "erro" || item.status === "atrasada" ? "i-erro" : "i-ajustes"} />{future ? "Ainda não disponível" : status}</p>
        {!future && !["okx", "band"].includes(item.name) && <p>{item.name === "b3" ? "Por arquivo da Área do Investidor" : "Saldo informado à mão"}</p>}
        {!future && item.name !== "band" && <p>{item.position_as_of ? `Posição de ${date(item.position_as_of)}` : "Posição sem dado"}</p>}
        <p className="muted">{lastRead(item.last_success_at)}</p>
        {item.name === "band" && <p>Por arquivo do Gadgetbridge</p>}
        {item.name === "band" && <ButtonLink to="/ajustes#pulseira">Configurar a pulseira</ButtonLink>}
        {!future && item.name !== "band" && <ButtonLink to={`/dinheiro/importar?origem=${item.name === "inter" ? "drivewealth" : item.name}`}>Importar um arquivo {item.name === "inter" ? "do Inter" : item.name === "b3" ? "da B3" : "da OKX"}</ButtonLink>}
      </article>;
    })}
  </section>;
}
