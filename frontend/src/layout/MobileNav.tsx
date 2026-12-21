import { ArrowLeft, MagnifyingGlass, Moon, SignOut, Sun } from "@phosphor-icons/react";
import { useEffect, useRef, useState } from "react";
import { Link, useLocation, useNavigate } from "react-router";
import { useAuth } from "../auth/useAuth";
import { IconButton } from "../components/IconButton";
import { ROLE_LABEL } from "../components/RoleIcon";
import { RubberSegment } from "../components/RubberSegment";
import { useTheme } from "../theme/ThemeContext";
import { useShell } from "./AppShell";
import { LogoMark } from "./Logo";
import { navItemsFor, type NavItem } from "./nav";

/** Páginas de estudo pertencem à seção do catálogo correspondente. */
const LEARN_SECTION: Record<string, string> = {
  formations: "/formations",
  modules: "/modules",
  courses: "/courses",
};

const CATALOG_PATH = /^\/(formations|modules|courses)(\/|$)|^\/learn\//;

/** Item da dock que corresponde à rota atual (o mais específico); "" se nenhum. */
function activeItem(items: NavItem[], pathname: string) {
  const learn = /^\/learn\/(formations|modules|courses)\b/.exec(pathname);
  const hasCatalog = items.some((item) => item.label === "Catálogo");
  const path = hasCatalog && CATALOG_PATH.test(pathname) ? "/formations" : (learn && LEARN_SECTION[learn[1] ?? ""]) || pathname;
  const matches = items.filter((item) =>
    item.end ? path === item.to : path === item.to || path.startsWith(`${item.to}/`),
  );
  return matches.sort((a, b) => b.to.length - a.to.length)[0]?.to ?? "";
}

/** Para onde "voltar" leva quando não há histórico dentro do app (link aberto direto). */
function parentOf(pathname: string, home: string) {
  // "/learn/courses/:id" redireciona para a aula atual, então o pai de um curso ou aula é o catálogo.
  const learn = /^\/learn\/(formations|modules|courses)\//.exec(pathname);
  if (learn) return LEARN_SECTION[learn[1] ?? ""] ?? home;
  const teacherLesson = /^(\/teacher\/courses\/[^/]+)\/lessons\//.exec(pathname);
  if (teacherLesson?.[1]) return teacherLesson[1];
  const teacherItem = /^(\/teacher\/[^/]+)\/[^/]+$/.exec(pathname);
  if (teacherItem?.[1]) return teacherItem[1];
  return home;
}

/**
 * Navegação do celular: cabeçalho fixo no topo (marca à esquerda, tema e sair à
 * direita), o botão "← Voltar" logo abaixo dele (fora das telas raiz) e a dock
 * de navegação no rodapé, só com os destinos.
 */
export function MobileNav() {
  const { user, logout } = useAuth();
  const { theme, toggleTheme } = useTheme();
  const { pathname } = useLocation();
  const navigate = useNavigate();
  const home = user?.role === "TEACHER" ? "/teacher" : "/";
  const items = navItemsFor(user?.role, "mobile");

  const { hasList, mobilePane, startPane, showList, showContent } = useShell();
  // Se a página trocou de painel (ex.: "Ver aulas"), voltar retorna ao painel em que ela abriu.
  const paneBack = hasList && mobilePane !== startPane;

  // Fora das telas raiz da dock sempre há um "voltar".
  const isCatalogRoot = items.some((item) => item.label === "Catálogo") && /^\/(formations|modules|courses)$/.test(pathname);
  const canGoBack = paneBack || !(isCatalogRoot || items.some((item) => item.to === pathname));
  const goBack = () => {
    if (paneBack) {
      if (startPane === "list") showList();
      else showContent();
      return;
    }
    const idx = (window.history.state as { idx?: number } | null)?.idx ?? 0;
    if (idx > 0) navigate(-1);
    else navigate(parentOf(pathname, home));
  };

  const initial = (user?.name.trim()[0] ?? "?").toUpperCase();

  return (
    <>
      <header className="mobile-top no-print">
        <Link to={home} className="mobile-top__logo" aria-label="fagulha: ir para o início">
          <LogoMark size={28} />
          <span className="mobile-top__word">fagulha</span>
        </Link>
        <div className="mobile-top__actions">
          <IconButton glass label={theme === "dark" ? "Modo claro" : "Modo noite"} onClick={toggleTheme}>
            {theme === "dark" ? <Sun size={20} /> : <Moon size={20} />}
          </IconButton>
          {user?.role === "STUDENT" && (
            <IconButton glass label="Buscar" active={pathname === "/search"} onClick={() => navigate("/search")}>
              <MagnifyingGlass size={20} />
            </IconButton>
          )}
          {user && <AccountMenu name={user.name} role={ROLE_LABEL[user.role]} initial={initial} onLogout={() => logout()} />}
        </div>
      </header>

      {canGoBack && (
        <button type="button" className="back-button mobile-back no-print" onClick={goBack}>
          <ArrowLeft size={16} weight="bold" aria-hidden="true" />
          Voltar
        </button>
      )}

      <nav className="mobile-nav glass no-print" aria-label="Navegação principal">
        <RubberSegment
          aria-label="Navegação principal"
          size="xl"
          radius={26}
          inset={0}
          value={activeItem(items, pathname)}
          onChange={(to) => navigate(to)}
          items={items.map(({ to, label, icon: Icon }) => ({
            value: to,
            label,
            icon: <Icon size={22} aria-hidden="true" />,
            activeIcon: <Icon size={22} weight="fill" aria-hidden="true" />,
          }))}
        />
      </nav>
    </>
  );
}

function AccountMenu({
  name,
  role,
  initial,
  onLogout,
}: {
  name: string;
  role: string;
  initial: string;
  onLogout: () => void;
}) {
  const [open, setOpen] = useState(false);
  const ref = useRef<HTMLDivElement>(null);
  const { pathname } = useLocation();

  useEffect(() => setOpen(false), [pathname]);

  useEffect(() => {
    if (!open) return;
    const onPointer = (event: PointerEvent) => {
      if (!ref.current?.contains(event.target as Node)) setOpen(false);
    };
    const onKey = (event: KeyboardEvent) => {
      if (event.key === "Escape") setOpen(false);
    };
    document.addEventListener("pointerdown", onPointer);
    document.addEventListener("keydown", onKey);
    return () => {
      document.removeEventListener("pointerdown", onPointer);
      document.removeEventListener("keydown", onKey);
    };
  }, [open]);

  return (
    <div className="account-menu" ref={ref}>
      <button
        type="button"
        className="account-menu__trigger"
        aria-label={`Conta de ${name}`}
        aria-haspopup="menu"
        aria-expanded={open}
        onClick={() => setOpen((v) => !v)}
      >
        {initial}
      </button>
      {open && (
        <div className="account-menu__panel" role="menu">
          <div className="account-menu__who">
            <strong>{name}</strong>
            <span>{role}</span>
          </div>
          <button type="button" role="menuitem" className="account-menu__item" onClick={onLogout}>
            <SignOut size={18} aria-hidden="true" /> Sair
          </button>
        </div>
      )}
    </div>
  );
}
