import { Moon, SignOut, Sun } from "@phosphor-icons/react";
import { Link, NavLink } from "react-router";
import { useAuth } from "../auth/useAuth";
import { IconButton } from "../components/IconButton";
import { useTheme } from "../theme/ThemeContext";
import { LogoMark } from "./Logo";
import { navItemsFor } from "./nav";

/**
 * Navegação do celular: cabeçalho fixo no topo (marca à esquerda, tema e sair à
 * direita) e a dock de navegação no rodapé, só com os destinos.
 */
export function MobileNav() {
  const { user, logout } = useAuth();
  const { theme, toggleTheme } = useTheme();
  const home = user?.role === "TEACHER" ? "/teacher" : "/";

  return (
    <>
      <header className="mobile-top no-print">
        <Link to={home} className="mobile-top__logo" aria-label="fagulha: ir para o início">
          <LogoMark size={26} />
        </Link>
        <div className="mobile-top__actions">
          <IconButton glass label={theme === "dark" ? "Modo claro" : "Modo noite"} onClick={toggleTheme}>
            {theme === "dark" ? <Sun size={20} /> : <Moon size={20} />}
          </IconButton>
          <IconButton glass label="Sair" onClick={() => logout()}>
            <SignOut size={20} />
          </IconButton>
        </div>
      </header>

      <nav className="mobile-nav glass no-print" aria-label="Navegação principal">
        {navItemsFor(user?.role, "mobile").map(({ to, label, icon: Icon, end }) => (
          <NavLink
            key={to}
            to={to}
            end={end}
            aria-label={label}
            title={label}
            className={({ isActive }) => (isActive ? "is-active" : "")}
          >
            {({ isActive }) => <Icon size={22} weight={isActive ? "duotone" : "regular"} />}
          </NavLink>
        ))}
      </nav>
    </>
  );
}
