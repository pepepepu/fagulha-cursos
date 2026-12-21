import { ArrowRight, Moon, SignOut, Sun, Timer } from "@phosphor-icons/react";
import { Link, useLocation } from "react-router";
import { useAuth } from "../auth/useAuth";
import { BranchedMenu } from "../components/BranchedMenu";
import { IconButton } from "../components/IconButton";
import { ROLE_LABEL, RoleIcon } from "../components/RoleIcon";
import { useTheme } from "../theme/ThemeContext";
import { LogoMark } from "./Logo";
import { activeNavValue, navTreeFor } from "./nav";
import { SidebarSearch } from "./SidebarSearch";
import { useStudyModes } from "./StudyModesContext";

const SIDEBAR_TREE_W = 216;

export function Sidebar() {
  const { user, logout } = useAuth();
  const { theme, toggleTheme } = useTheme();
  const { pathname } = useLocation();
  const tree = navTreeFor(user?.role);
  const { pomodoroOpen, togglePomodoro } = useStudyModes();

  return (
    <div className="shell__sidebar-inner">
      <Link to={user?.role === "TEACHER" ? "/teacher" : "/"} className="sidebar__logo">
        <LogoMark />
        fagulha
      </Link>

      {user?.role !== "TEACHER" && <SidebarSearch />}

      <BranchedMenu
        className="sidebar__tree"
        aria-label="Navegação principal"
        items={tree}
        active={activeNavValue(tree, pathname)}
        defaultOpen={tree.map((node, i) => ("children" in node ? i : -1)).filter((i) => i >= 0)}
        width={SIDEBAR_TREE_W}
        rowHeight={38}
        fontSize={14}
      />

      {user?.role === "STUDENT" && (
        <button type="button" className="focus-tile" onClick={togglePomodoro} aria-pressed={pomodoroOpen}>
          <span className="focus-tile__icon" aria-hidden="true">
            <Timer size={20} weight="fill" />
          </span>
          <span className="focus-tile__text">
            <span className="focus-tile__title">{pomodoroOpen ? "Foco ligado" : "Hora de focar?"}</span>
            <span className="focus-tile__desc">{pomodoroOpen ? "Fechar o Pomodoro" : "Abrir o Pomodoro"}</span>
          </span>
          <ArrowRight size={18} weight="bold" aria-hidden="true" className="focus-tile__go" />
        </button>
      )}

      <button
        type="button"
        className="sidebar__link sidebar__theme"
        onClick={toggleTheme}
        aria-pressed={theme === "dark"}
      >
        {theme === "dark" ? <Sun size={20} /> : <Moon size={20} />}
        {theme === "dark" ? "Modo claro" : "Modo noite"}
      </button>

      {user && (
        <div className="sidebar__profile">
          <RoleIcon role={user.role} size={20} />
          <div className="sidebar__profile-text">
            <div className="sidebar__profile-name">{user.name}</div>
            <div className="sidebar__profile-role">{ROLE_LABEL[user.role]}</div>
          </div>
          <IconButton label="Sair" size="sm" onClick={() => logout()}>
            <SignOut size={18} />
          </IconButton>
        </div>
      )}
    </div>
  );
}
