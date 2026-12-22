// Casca única do app (MASTER §5.1): marcação copiada da seção "CASCA DO APP" do ui-kit.html.
// Até 719 px vale a faixa de áreas no topo e a barra inferior; de 720 a 1023 a barra lateral
// vira trilho; a partir de 1024 a barra lateral é completa (só CSS, AppShell.css).
import { createContext, useCallback, useContext, useEffect, useRef, useState, type ReactNode } from "react";
import { Link, useLocation, useNavigate } from "react-router-dom";
import { Icon, IconSprite } from "../Icons";
import { areas, isCurrent, periods, settings, shortcutPath, type NavItem } from "../nav";
import { applyTheme, applyKeys, applySidebar, nextTheme, readKeysOn, readTheme } from "../theme";
import { useSettings, useSaveSettings } from "../../api/settings";
import "./AppShell.css";

function NavLinkItem({ item, block, pathname, keys = false }: { item: NavItem; block: string; pathname: string; keys?: boolean }) {
  return (
    <li>
      <Link
        className={`${block}__link`}
        to={item.to}
        aria-current={isCurrent(item, pathname) ? "page" : undefined}
        aria-keyshortcuts={block === "app-nav" && keys ? item.shortcut : undefined}
      >
        <Icon name={item.icon} />
        {item.label}
        {block === "app-nav" && item.shortcut && (
          <kbd className="app-nav__kbd" aria-hidden="true">
            {item.shortcut}
          </kbd>
        )}
      </Link>
    </li>
  );
}

function isField(target: EventTarget | null): boolean {
  return target instanceof HTMLElement && (target.isContentEditable || /^(INPUT|TEXTAREA|SELECT)$/.test(target.tagName));
}

const RouteCommitContext = createContext<((path: string) => void) | null>(null);

// Dentro do Suspense, este efeito só roda depois que a tela está no DOM.
export function RouteCommit() {
  const reportCommit = useContext(RouteCommitContext);
  const { pathname } = useLocation();
  useEffect(() => { reportCommit?.(pathname); }, [pathname, reportCommit]);
  return null;
}

export default function AppShell({ children }: { children: ReactNode }) {
  const { pathname } = useLocation();
  const navigate = useNavigate();
  const preferences = useSettings();
  const save = useSaveSettings();
  const theme = preferences.data?.theme ?? readTheme();
  const sidebar = preferences.data?.sidebar_state ?? "full";
  // Com o atalho de uma tecla desligado, o leitor de tela não anuncia teclas que não fazem nada.
  const keys = preferences.data?.keyboard_shortcuts ?? readKeysOn();
  const [wide, setWide] = useState(() => typeof window === "undefined" || window.innerWidth >= 1024);
  // "[" só funciona a partir de 720 px (o teclado abaixo ignora), então só é anunciado aí.
  const [roomy, setRoomy] = useState(() => typeof window === "undefined" || window.innerWidth >= 720);
  const effectiveSidebar = sidebar === "full" && !wide ? "rail" : sidebar;
  useEffect(() => {
    const media = window.matchMedia("(min-width: 1024px)");
    const rail = window.matchMedia("(min-width: 720px)");
    const update = () => { setWide(media.matches); setRoomy(rail.matches); };
    media.addEventListener("change", update);
    rail.addEventListener("change", update);
    return () => { media.removeEventListener("change", update); rail.removeEventListener("change", update); };
  }, []);
  const bracket = keys && roomy ? "[" : undefined;
  const focusAfterSave = useRef(false);
  const reveal = useRef<HTMLButtonElement>(null);
  const collapse = useRef<HTMLButtonElement>(null);
  useEffect(() => {
    if (!preferences.data) return;
    const value = preferences.data;
    const focused = document.activeElement;
    const moveFocus = focusAfterSave.current || (value.sidebar_state === "hidden" && focused instanceof HTMLElement && !!focused.closest(".app-nav"));
    applyTheme(value.theme, true);
    applyKeys(value.keyboard_shortcuts);
    applySidebar(value.sidebar_state, value.sidebar_side);
    if (moveFocus) (value.sidebar_state === "hidden" ? reveal : collapse).current?.focus();
    focusAfterSave.current = false;
  }, [preferences.data]);

  function changeSidebar() {
    if (save.busy || !preferences.data) return;
    const active = document.activeElement;
    focusAfterSave.current = active === reveal.current || (active instanceof HTMLElement && !!active.closest(".app-nav"));
    const next = sidebar === "hidden" ? "full" : sidebar === "rail" || window.innerWidth < 1024 ? "hidden" : "rail";
    save.mutate({ sidebar_state: next });
  }
  const main = useRef<HTMLElement>(null);
  const shownPath = useRef<string | null>(null);
  const focusAtShortcut = useRef<{ to: string; element: Element | null } | null>(null);

  useEffect(() => {
    function onKey(event: KeyboardEvent) {
      if (event.key === "[" && !event.ctrlKey && !event.altKey && !event.metaKey && !event.repeat && !isField(event.target) && !document.querySelector("dialog[open]") && document.documentElement.dataset.keys !== "off" && window.innerWidth >= 720) {
        event.preventDefault(); changeSidebar(); return;
      }
      const to = shortcutPath(
        {
          key: event.key,
          ctrlKey: event.ctrlKey,
          metaKey: event.metaKey,
          altKey: event.altKey,
          repeat: event.repeat,
          inField: isField(event.target),
          dialogOpen: document.querySelector("dialog[open]") !== null,
          keysOff: document.documentElement.dataset.keys === "off",
        },
        // Consulte a URL a cada tecla: o React pode ainda mostrar a rota anterior.
        window.location.pathname,
      );
      if (!to) return;
      event.preventDefault();
      focusAtShortcut.current = { to, element: document.activeElement };
      navigate(to);
    }
    document.addEventListener("keydown", onKey);
    return () => document.removeEventListener("keydown", onKey);
  });

  // A cada tela: o título do documento diz onde se está (WCAG 2.4.2) e, depois de uma troca, o
  // foco vai para o h1, que o leitor de tela anuncia (WCAG 2.4.3 e 4.1.3; invariante 17). Exceção:
  // atalho com o foco num controle que continua na tela não move o foco (MASTER §5.1). Ao abrir a
  // página o foco fica onde o navegador põe, para o primeiro Tab chegar ao link de pular.
  const onRouteCommit = useCallback((path: string) => {
    const title = main.current?.querySelector("h1");
    if (!title) {
      // Redirecionamento (/ e /mes): espera a tela de destino, mas a anterior já saiu. Sem isto,
      // voltar a ela antes de o destino carregar não levaria o foco ao novo título.
      if (shownPath.current !== null) shownPath.current = path;
      return;
    }
    document.title = `${title.textContent} · TomorrowPath`;
    const previous = shownPath.current;
    shownPath.current = path;
    const shortcut = focusAtShortcut.current;
    focusAtShortcut.current = null;
    if (previous === null || previous === path) return;
    const active = document.activeElement;
    // Quem passou a um campo enquanto a tela carregava continua nele.
    if (active?.closest("dialog[open]") || isField(active)) return;
    if (shortcut && (path === shortcut.to || path.startsWith(`${shortcut.to}/`)) &&
      active === shortcut.element && active !== document.body) return;
    title.tabIndex = -1;
    title.focus();
  }, []);

  function toggleTheme() {
    const next = nextTheme(theme);
    save.mutate({ theme: next });
  }

  // Tela de área (Metas, Salas) marca a área na barra e na faixa; a barra inferior fica sem item.
  const strip = [...areas, settings];
  return (
    <>
      <IconSprite />
      <a className="skip-link" href="#conteudo">
        Pular para o conteúdo
      </a>
      <div className="app-shell">
        <nav className="app-nav" id="app-nav" aria-label="Navegação principal">
          <Link className="app-nav__brand" to="/hoje" aria-label="TomorrowPath">
            <svg className="app-nav__logo" viewBox="3 4 634.8 117" aria-hidden="true" focusable="false">
              <use href="#logo-horizontal" />
            </svg>
            <svg className="app-nav__symbol" viewBox="0 0 128 128" aria-hidden="true" focusable="false">
              <use href="#tp-simbolo" />
            </svg>
          </Link>
          <ul className="app-nav__list" aria-label="Períodos">
            {periods.map((item) => (
              <NavLinkItem key={item.to} item={item} block="app-nav" pathname={pathname} keys={keys} />
            ))}
          </ul>
          <p className="app-nav__title" id="nav-areas">
            Áreas
          </p>
          <ul className="app-nav__list" aria-labelledby="nav-areas">
            {areas.map((item) => (
              <NavLinkItem key={item.to} item={item} block="app-nav" pathname={pathname} keys={keys} />
            ))}
          </ul>
          <div className="app-nav__foot">
            <button type="button" className="app-nav__link app-nav__collapse" ref={collapse}
              aria-label={effectiveSidebar === "full" ? "Recolher barra" : "Ocultar barra"} aria-controls="app-nav" aria-expanded={effectiveSidebar === "full"} aria-keyshortcuts={bracket}
              disabled={save.busy || !preferences.data} onClick={changeSidebar}>
              <Icon name="i-ajustes" /><span>{effectiveSidebar === "full" ? "Recolher" : "Ocultar"}</span><kbd className="app-nav__kbd" aria-hidden="true">[</kbd>
            </button>
            <Link className="app-nav__link" to={settings.to} aria-current={isCurrent(settings, pathname) ? "page" : undefined}>
              <Icon name={settings.icon} />
              {settings.label}
            </Link>
            <button
              type="button"
              className="app-nav__link app-nav__theme"
              aria-pressed={theme === "dark"}
              disabled={save.busy || !preferences.data}
              onClick={toggleTheme}
            >
              <Icon name="i-lua" />
              Noite
            </button>
          </div>
        </nav>
        <button type="button" className="nav-reveal" ref={reveal} aria-controls="app-nav" aria-expanded="false" aria-keyshortcuts={bracket} disabled={save.busy || !preferences.data} onClick={changeSidebar}>Menu</button>
        <nav className="area-strip" aria-label="Áreas e ajustes">
          <ul className="area-strip__list">
            {strip.map((item) => (
              <NavLinkItem key={item.to} item={item} block="area-strip" pathname={pathname} />
            ))}
          </ul>
        </nav>
        <main id="conteudo" className="page" ref={main}>
          {save.isError && <p role="alert">Não foi possível salvar o ajuste. Tente de novo.</p>}
          <RouteCommitContext.Provider value={onRouteCommit}>{children}</RouteCommitContext.Provider>
        </main>
      </div>
      <nav className="bottom-nav" aria-label="Períodos">
        <ul className="bottom-nav__list">
          {periods.map((item) => (
            <NavLinkItem key={item.to} item={item} block="bottom-nav" pathname={pathname} />
          ))}
        </ul>
      </nav>
    </>
  );
}
