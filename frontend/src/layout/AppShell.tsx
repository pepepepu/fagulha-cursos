import { Rows, SidebarSimple } from "@phosphor-icons/react";
import { createContext, useContext, useEffect, useMemo, useRef, useState, type ReactNode } from "react";
import { useAuth } from "../auth/useAuth";
import { GradualBlur } from "../components/GradualBlur";
import { IconButton } from "../components/IconButton";
import { DESKTOP_QUERY, useMediaQuery } from "../hooks/useMediaQuery";
import { DURATION, dur, EASE, gsap, useGSAP } from "../lib/motion";
import { Dock } from "./Dock";
import { useExportContext } from "./ExportContext";
import { MobileNav } from "./MobileNav";
import { Pomodoro } from "./Pomodoro";
import { Sidebar } from "./Sidebar";
import { useStudyModes } from "./StudyModesContext";

const SIDEBAR_W = 248;
const LIST_W = 384;
/* O desfoque da trilha acompanha o painel arredondado (que fica 12px acima do fundo da coluna). */
const LIST_BLUR_STYLE = {
  bottom: 13,
  left: 1,
  right: 1,
  borderBottomLeftRadius: "var(--radius-xl)",
  borderBottomRightRadius: "var(--radius-xl)",
};

type MobilePane = "list" | "content";

type ShellContextValue = {
  hasList: boolean;
  mobilePane: MobilePane;
  showList: () => void;
  showContent: () => void;
  footerSlot: HTMLElement | null;
};

const ShellContext = createContext<ShellContextValue>({
  hasList: false,
  mobilePane: "content",
  showList: () => {},
  showContent: () => {},
  footerSlot: null,
});

export const useShell = () => useContext(ShellContext);

type Props = {
  list?: ReactNode;
  children: ReactNode;
  initialMobilePane?: MobilePane;
  listScroll?: "panel" | "content";
};

export function AppShell({ list, children, initialMobilePane = "list", listScroll = "panel" }: Props) {
  const { sidebarOpen, listOpen, focus, toggleSidebar, toggleList, pomodoroOpen, closePomodoro, exitFocus } =
    useStudyModes();
  const { user } = useAuth();
  const { exportable } = useExportContext();

  const isStudent = user?.role === "STUDENT";
  const showDock = isStudent && exportable !== null;

  useEffect(() => {
    if (focus && !showDock) exitFocus();
  }, [focus, showDock, exitFocus]);
  const isDesktop = useMediaQuery(DESKTOP_QUERY);
  const hasList = list !== undefined && list !== null;

  const sidebarVisible = sidebarOpen && !focus;
  const listVisible = hasList && listOpen && !focus;

  const [mobilePane, setMobilePane] = useState<MobilePane>(hasList ? initialMobilePane : "content");
  const [footerSlot, setFooterSlot] = useState<HTMLDivElement | null>(null);

  const shellRef = useRef<HTMLDivElement>(null);
  const sidebarRef = useRef<HTMLElement>(null);
  const listRef = useRef<HTMLElement>(null);
  const firstRun = useRef(true);

  useGSAP(
    () => {
      const panels: [HTMLElement | null, boolean, number][] = [
        [sidebarRef.current, sidebarVisible, SIDEBAR_W],
        [listRef.current, listVisible, LIST_W],
      ];

      if (!isDesktop) {
        panels.forEach(([el]) => el && gsap.set(el, { clearProps: "width,opacity,visibility" }));
        firstRun.current = true;
        return;
      }

      const duration = firstRun.current ? 0 : dur(DURATION.slow);
      firstRun.current = false;

      panels.forEach(([el, visible, width]) => {
        if (!el) return;
        gsap.to(el, {
          width: visible ? width : 0,
          autoAlpha: visible ? 1 : 0,
          duration,
          ease: EASE.inOut,
          overwrite: "auto",
        });
      });
    },
    { dependencies: [sidebarVisible, listVisible, isDesktop], scope: shellRef },
  );

  const shellValue = useMemo<ShellContextValue>(
    () => ({
      hasList,
      mobilePane,
      showList: () => setMobilePane("list"),
      showContent: () => setMobilePane("content"),
      footerSlot,
    }),
    [hasList, mobilePane, footerSlot],
  );

  return (
    <ShellContext.Provider value={shellValue}>
      <div
        ref={shellRef}
        className="shell"
        data-focus={focus}
        data-pane={mobilePane}
        data-has-list={hasList}
      >
        <aside ref={sidebarRef} className="shell__sidebar" aria-hidden={!sidebarVisible}>
          <Sidebar />
        </aside>

        {hasList && (
          <section ref={listRef} className="shell__list" aria-label="Trilha" aria-hidden={isDesktop && !listVisible}>
            <div
              className={
                listScroll === "content" ? "shell__list-inner shell__list-inner--fixed" : "shell__list-inner scroll-area"
              }
            >
              {list}
            </div>
            {listScroll === "panel" && (
              <GradualBlur
                position="bottom"
                height="3.5rem"
                strength={1.2}
                layers={6}
                autoHide
                zIndex={2}
                tint="color-mix(in srgb, var(--panel) 80%, transparent)"
                style={LIST_BLUR_STYLE}
              />
            )}
          </section>
        )}

        <main className="shell__main">
          {!focus && (
            <div className="shell__toggles no-print">
              <IconButton
                glass
                label={sidebarVisible ? "Recolher menu" : "Mostrar menu"}
                active={!sidebarVisible}
                onClick={toggleSidebar}
              >
                <SidebarSimple size={20} />
              </IconButton>
              {hasList && (
                <IconButton
                  glass
                  label={listVisible ? "Recolher trilha" : "Mostrar trilha"}
                  active={!listVisible}
                  onClick={toggleList}
                >
                  <Rows size={20} />
                </IconButton>
              )}
            </div>
          )}
          <div className="shell__main-scroll scroll-area" id="conteudo">
            {children}
          </div>
          <GradualBlur position="bottom" height="4.5rem" strength={1.4} layers={6} autoHide zIndex={5} />
          <div ref={setFooterSlot} className="shell__footer-slot no-print" />
        </main>

        {showDock && <Dock />}
        {isStudent && pomodoroOpen && <Pomodoro onClose={closePomodoro} />}
        <MobileNav />
      </div>
    </ShellContext.Provider>
  );
}
