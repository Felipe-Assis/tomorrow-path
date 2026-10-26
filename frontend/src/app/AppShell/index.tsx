// Casca única do app (MASTER §5.1): marcação copiada da seção "CASCA DO APP" do ui-kit.html.
// Até 719 px vale a faixa de áreas no topo e a barra inferior; de 720 a 1023 a barra lateral
// vira trilho; a partir de 1024 a barra lateral é completa (só CSS, AppShell.css).
import { useEffect, useRef, useState, type ReactNode } from "react";
import { Link, useLocation, useNavigate } from "react-router-dom";
import { Icon, IconSprite } from "../Icons";
import { areas, isCurrent, periods, settings, shortcutPath, type NavItem } from "../nav";
import { applyTheme, nextTheme, readTheme } from "../theme";
import "./AppShell.css";

function NavLinkItem({ item, block, pathname }: { item: NavItem; block: string; pathname: string }) {
  return (
    <li>
      <Link
        className={`${block}__link`}
        to={item.to}
        aria-current={isCurrent(item, pathname) ? "page" : undefined}
        aria-keyshortcuts={block === "app-nav" ? item.shortcut : undefined}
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

export default function AppShell({ children }: { children: ReactNode }) {
  const { pathname } = useLocation();
  const navigate = useNavigate();
  const [theme, setTheme] = useState(readTheme);
  const main = useRef<HTMLElement>(null);
  const shownPath = useRef<string | null>(null);
  const focusAtShortcut = useRef<Element | null>(null);

  useEffect(() => {
    function onKey(event: KeyboardEvent) {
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
        pathname,
      );
      if (!to) return;
      event.preventDefault();
      focusAtShortcut.current = document.activeElement;
      navigate(to);
    }
    document.addEventListener("keydown", onKey);
    return () => document.removeEventListener("keydown", onKey);
  }, [pathname, navigate]);

  // A cada tela: o título do documento diz onde se está (WCAG 2.4.2) e, depois de uma troca, o
  // foco vai para o h1, que o leitor de tela anuncia (WCAG 2.4.3 e 4.1.3; invariante 17). Exceção:
  // atalho com o foco num controle que continua na tela não move o foco (MASTER §5.1). Ao abrir a
  // página o foco fica onde o navegador põe, para o primeiro Tab chegar ao link de pular.
  useEffect(() => {
    const title = main.current?.querySelector("h1");
    if (!title) return; // redirecionamento (/ e /mes): espera a tela de destino
    document.title = `${title.textContent} · TomorrowPath`;
    const previous = shownPath.current;
    shownPath.current = pathname;
    if (previous === null || previous === pathname) return;
    const kept = focusAtShortcut.current;
    focusAtShortcut.current = null;
    if (kept && kept !== document.body && kept.isConnected && document.activeElement === kept) return;
    title.tabIndex = -1;
    title.focus();
  }, [pathname]);

  function toggleTheme() {
    const next = nextTheme(theme);
    applyTheme(next, true);
    setTheme(next);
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
              <NavLinkItem key={item.to} item={item} block="app-nav" pathname={pathname} />
            ))}
          </ul>
          <p className="app-nav__title" id="nav-areas">
            Áreas
          </p>
          <ul className="app-nav__list" aria-labelledby="nav-areas">
            {areas.map((item) => (
              <NavLinkItem key={item.to} item={item} block="app-nav" pathname={pathname} />
            ))}
          </ul>
          <div className="app-nav__foot">
            <Link className="app-nav__link" to={settings.to} aria-current={isCurrent(settings, pathname) ? "page" : undefined}>
              <Icon name={settings.icon} />
              {settings.label}
            </Link>
            <button
              type="button"
              className="app-nav__link app-nav__theme"
              aria-pressed={theme === "dark"}
              onClick={toggleTheme}
            >
              <Icon name="i-lua" />
              Noite
            </button>
          </div>
        </nav>
        <nav className="area-strip" aria-label="Áreas e ajustes">
          <ul className="area-strip__list">
            {strip.map((item) => (
              <NavLinkItem key={item.to} item={item} block="area-strip" pathname={pathname} />
            ))}
          </ul>
        </nav>
        <main id="conteudo" className="page" ref={main}>
          {children}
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
