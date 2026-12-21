import { Rows, SidebarSimple } from "@phosphor-icons/react";
import {
  createContext,
  useCallback,
  useContext,
  useEffect,
  useLayoutEffect,
  useMemo,
  useRef,
  useState,
  type ReactNode,
} from "react";
import { createPortal } from "react-dom";
import { Outlet, useLocation } from "react-router";
import { useAuth } from "../auth/useAuth";
import { GradualBlur } from "../components/GradualBlur";
import { EDGE_BLUR, EdgeBlurs } from "../components/ScrollPane";
import { IconButton } from "../components/IconButton";
import { DESKTOP_QUERY, TABLET_PORTRAIT_QUERY, useMediaQuery } from "../hooks/useMediaQuery";
import { DURATION, dur, EASE, gsap, useGSAP } from "../lib/motion";
import { Dock } from "./Dock";
import { useExportContext } from "./ExportContext";
import { MobileNav } from "./MobileNav";
import { Pomodoro } from "./Pomodoro";
import { Sidebar } from "./Sidebar";
import { useStudyModes } from "./StudyModesContext";

const SIDEBAR_RAIL = 64;
const cssWidth = (el: HTMLElement | null, name: string, fallback: number) =>
  (el && parseFloat(getComputedStyle(el).getPropertyValue(name))) || fallback;
/* O desfoque da trilha acompanha o painel arredondado (que fica 12px acima do fundo da coluna). */
const LIST_BLUR_STYLE = {
  bottom: 13,
  left: 1,
  right: 1,
  borderBottomLeftRadius: "var(--radius-xl)",
  borderBottomRightRadius: "var(--radius-xl)",
};

type MobilePane = "list" | "content";
type ListScroll = "panel" | "content";
type PageConfig = { hasList: boolean; listScroll: ListScroll; studyTools: boolean };

type ShellContextValue = {
  hasList: boolean;
  mobilePane: MobilePane;
  /** Painel em que a página abre no celular; o "voltar" do topo retorna a ele. */
  startPane: MobilePane;
  showList: () => void;
  showContent: () => void;
  footerSlot: HTMLElement | null;
};

const ShellContext = createContext<ShellContextValue>({
  hasList: false,
  mobilePane: "content",
  startPane: "content",
  showList: () => {},
  showContent: () => {},
  footerSlot: null,
});

export const useShell = () => useContext(ShellContext);

/* Canal interno entre a moldura (que vive o tempo todo) e a página da vez. */
type FrameContextValue = {
  configure: (config: PageConfig, initialPane: MobilePane) => void;
  listInner: HTMLDivElement | null;
  mainScroll: HTMLDivElement | null;
};

const FrameContext = createContext<FrameContextValue | null>(null);

/** true quando o componente está dentro da moldura do app (menu lateral + conteúdo). */
export const useInShell = () => useContext(FrameContext) !== null;

const NO_PAGE: PageConfig = { hasList: false, listScroll: "panel", studyTools: false };

/**
 * Moldura persistente do app: menu lateral, coluna da trilha, dock e pomodoro.
 * É montada UMA vez (rota de layout) e só o conteúdo da rota troca dentro dela,
 * então nada do que já está na tela é recriado ao navegar.
 */
export function ShellFrame() {
  const { sidebarOpen, listOpen, focus, toggleSidebar, toggleList, pomodoroOpen, closePomodoro, exitFocus } =
    useStudyModes();
  const { user } = useAuth();
  const { exportable } = useExportContext();

  const isStudent = user?.role === "STUDENT";
  const isDesktop = useMediaQuery(DESKTOP_QUERY);
  const isPortrait = useMediaQuery(TABLET_PORTRAIT_QUERY);
  const [page, setPage] = useState<PageConfig>(NO_PAGE);
  const { hasList, listScroll, studyTools } = page;
  const showDock = isStudent && (exportable !== null || studyTools);

  useEffect(() => {
    if (focus && !showDock) exitFocus();
  }, [focus, showDock, exitFocus]);

  const [mobilePane, setMobilePane] = useState<MobilePane>("content");
  const [drawer, setDrawer] = useState(false);
  const { pathname } = useLocation();

  const sidebarVisible = !focus && (isPortrait ? drawer : sidebarOpen);
  const listVisible = hasList && !focus && (isPortrait ? mobilePane === "list" && !drawer : listOpen);
  const overlayOpen = isPortrait && (sidebarVisible || listVisible);

  useEffect(() => setDrawer(false), [pathname, isPortrait]);

  useEffect(() => {
    if (!overlayOpen) return;
    const onKey = (event: KeyboardEvent) => {
      if (event.key !== "Escape") return;
      setDrawer(false);
      setMobilePane("content");
    };
    window.addEventListener("keydown", onKey);
    return () => window.removeEventListener("keydown", onKey);
  }, [overlayOpen]);

  const onSidebarToggle = isPortrait ? () => setDrawer((open) => !open) : toggleSidebar;
  const onListToggle = isPortrait
    ? () => {
        setDrawer(false);
        setMobilePane((pane) => (pane === "list" && !drawer ? "content" : "list"));
      }
    : toggleList;
  const closeOverlays = () => {
    setDrawer(false);
    setMobilePane("content");
  };
  const [startPane, setStartPane] = useState<MobilePane>("content");
  const [footerSlot, setFooterSlot] = useState<HTMLDivElement | null>(null);
  const [listInner, setListInner] = useState<HTMLDivElement | null>(null);
  const [mainScroll, setMainScroll] = useState<HTMLDivElement | null>(null);

  const shellRef = useRef<HTMLDivElement>(null);
  const sidebarRef = useRef<HTMLElement>(null);
  const listRef = useRef<HTMLElement>(null);
  const firstRun = useRef(true);
  const lastHasList = useRef(hasList);

  useGSAP(
    () => {
      const rail = isPortrait || focus ? 0 : SIDEBAR_RAIL;
      const panels: [HTMLElement | null, boolean, number, number, boolean][] = [
        [sidebarRef.current, sidebarVisible, cssWidth(shellRef.current, "--sidebar-w", 248), rail, false],
        /* Trocar de uma tela sem trilha para outra com trilha não é "abrir o painel":
           a coluna já nasce no lugar, sem animar. */
        [listRef.current, listVisible, cssWidth(shellRef.current, "--list-w", 384), 0, lastHasList.current !== hasList],
      ];
      lastHasList.current = hasList;

      if (!isDesktop) {
        panels.forEach(([el]) => el && gsap.set(el, { clearProps: "width,opacity,visibility" }));
        firstRun.current = true;
        return;
      }

      const animate = !firstRun.current;
      firstRun.current = false;

      panels.forEach(([el, visible, width, collapsed, instant]) => {
        if (!el) return;
        gsap.to(el, {
          width: visible ? width : collapsed,
          autoAlpha: visible ? 1 : 0,
          duration: animate && !instant ? dur(DURATION.slow) : 0,
          ease: EASE.inOut,
          overwrite: "auto",
        });
      });
    },
    { dependencies: [sidebarVisible, listVisible, hasList, focus, isDesktop, isPortrait], scope: shellRef },
  );

  const configure = useCallback((config: PageConfig, initialPane: MobilePane) => {
    setPage((prev) =>
      prev.hasList === config.hasList &&
      prev.listScroll === config.listScroll &&
      prev.studyTools === config.studyTools
        ? prev
        : config,
    );
    const pane = config.hasList ? initialPane : "content";
    setMobilePane(pane);
    setStartPane(pane);
  }, []);

  const frameValue = useMemo<FrameContextValue>(
    () => ({ configure, listInner, mainScroll }),
    [configure, listInner, mainScroll],
  );

  const shellValue = useMemo<ShellContextValue>(
    () => ({
      hasList,
      mobilePane,
      startPane,
      showList: () => setMobilePane("list"),
      showContent: () => setMobilePane("content"),
      footerSlot,
    }),
    [hasList, mobilePane, startPane, footerSlot],
  );

  const menuToggle = (
    <IconButton
      glass
      label={sidebarVisible ? "Recolher menu" : "Mostrar menu"}
      active={!sidebarVisible}
      onClick={onSidebarToggle}
    >
      <SidebarSimple size={20} />
    </IconButton>
  );

  return (
    <FrameContext.Provider value={frameValue}>
      <ShellContext.Provider value={shellValue}>
        <div
          ref={shellRef}
          className="shell"
          data-focus={focus}
          data-pane={mobilePane}
          data-has-list={hasList}
          data-layout={isPortrait ? "portrait" : undefined}
          data-overlay={overlayOpen || undefined}
          data-sidebar={sidebarVisible ? "open" : "closed"}
        >
          {!focus && !isPortrait && <div className="shell__menu-toggle no-print">{menuToggle}</div>}
          <aside ref={sidebarRef} className="shell__sidebar" aria-hidden={!sidebarVisible}>
            <Sidebar />
          </aside>

          <section
            ref={listRef}
            className="shell__list"
            aria-label="Trilha"
            hidden={!hasList}
            aria-hidden={isDesktop && !listVisible}
          >
            <div
              ref={setListInner}
              className={
                listScroll === "content" ? "shell__list-inner shell__list-inner--fixed" : "shell__list-inner scroll-area"
              }
            />
            {hasList && listScroll === "panel" && (
              <GradualBlur
                position="bottom"
                {...EDGE_BLUR.bottom}
                autoHide
                zIndex={2}
                tint="color-mix(in srgb, var(--panel) 80%, transparent)"
                style={LIST_BLUR_STYLE}
              />
            )}
          </section>

          {overlayOpen && (
            <button type="button" className="shell__scrim no-print" aria-label="Fechar painel" onClick={closeOverlays} />
          )}

          <main className="shell__main">
            {!focus && (isPortrait || hasList) && (
              <div className="shell__toggles no-print">
                {isPortrait && menuToggle}
                {hasList && (
                  <IconButton
                    glass
                    label={listVisible ? "Recolher trilha" : "Mostrar trilha"}
                    active={!listVisible}
                    onClick={onListToggle}
                  >
                    <Rows size={20} />
                  </IconButton>
                )}
              </div>
            )}
            <div ref={setMainScroll} className="shell__main-scroll scroll-area" id="conteudo">
              <Outlet />
            </div>
            <EdgeBlurs zIndex={5} />
            <div ref={setFooterSlot} className="shell__footer-slot no-print" />
          </main>

          {showDock && <Dock />}
          {isStudent && pomodoroOpen && <Pomodoro onClose={closePomodoro} />}
          <MobileNav />
        </div>
      </ShellContext.Provider>
    </FrameContext.Provider>
  );
}

type Props = {
  list?: ReactNode;
  children: ReactNode;
  initialMobilePane?: MobilePane;
  listScroll?: ListScroll;
  studyTools?: boolean;
};

/**
 * Declara o que a página mostra dentro da moldura: o conteúdo principal (aqui mesmo)
 * e, se houver, a trilha (enviada para a coluna da moldura por portal).
 */
export function AppShell({ list, children, initialMobilePane = "list", listScroll = "panel", studyTools = false }: Props) {
  const frame = useContext(FrameContext);
  const hasList = list !== undefined && list !== null;

  const configure = frame?.configure;
  useLayoutEffect(() => {
    configure?.({ hasList, listScroll, studyTools }, initialMobilePane);
  }, [configure, hasList, listScroll, studyTools, initialMobilePane]);

  /* Uma página nova começa do topo (antes a moldura inteira era recriada e isso vinha de graça). */
  const mainScroll = frame?.mainScroll;
  const listInner = frame?.listInner;
  useLayoutEffect(() => {
    mainScroll?.scrollTo({ top: 0 });
    listInner?.scrollTo({ top: 0 });
  }, [mainScroll, listInner]);

  useLayoutEffect(
    () => () => {
      configure?.(NO_PAGE, "content");
    },
    [configure],
  );

  return (
    <>
      {children}
      {hasList && listInner && createPortal(list, listInner)}
    </>
  );
}
