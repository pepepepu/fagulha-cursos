import {
  BookOpenText,
  GraduationCap,
  House,
  MagnifyingGlass,
  Notebook,
  SquaresFour,
  Stack,
  Tag,
  Users,
  type Icon,
} from "@phosphor-icons/react";
import type { Role } from "../api/auth";

export type NavItem = {
  to: string;
  label: string;
  icon: Icon;
  end?: boolean;
  show?: "both" | "desktop" | "mobile";
};

const STUDENT_NAV: NavItem[] = [
  { to: "/", label: "Início", icon: House, end: true },
  { to: "/search", label: "Buscar", icon: MagnifyingGlass, show: "mobile" },
  { to: "/formations", label: "Formações", icon: GraduationCap },
  { to: "/modules", label: "Módulos", icon: Stack },
  { to: "/courses", label: "Cursos", icon: BookOpenText },
  { to: "/notebook", label: "Cadernos", icon: Notebook },
];

const TEACHER_NAV: NavItem[] = [
  { to: "/teacher", label: "Painel", icon: SquaresFour, end: true },
  { to: "/teacher/formations", label: "Formações", icon: GraduationCap },
  { to: "/teacher/modules", label: "Módulos", icon: Stack },
  { to: "/teacher/courses", label: "Cursos", icon: BookOpenText },
  { to: "/teacher/categories", label: "Categorias", icon: Tag },
  { to: "/teacher/users", label: "Usuários", icon: Users },
];

export const navItemsFor = (role: Role | undefined, surface: "desktop" | "mobile") =>
  (role === "TEACHER" ? TEACHER_NAV : STUDENT_NAV).filter(
    (item) => item.show === undefined || item.show === "both" || item.show === surface,
  );

/*
 * Menu lateral em árvore (BranchedMenu). Os mesmos destinos da navegação plana,
 * agrupados em seções. Itens sem `children` ficam no topo como atalhos diretos.
 */
type NavTreeItem = { value: string; label: string; icon: Icon; to: string; end?: boolean };
export type NavTreeNode = NavTreeItem | { label: string; children: NavTreeItem[] };

const byPath = (items: NavItem[], path: string): NavTreeItem => {
  const item = items.find((i) => i.to === path);
  if (!item) throw new Error(`Rota de navegação ausente: ${path}`);
  return { value: item.to, label: item.label, icon: item.icon, to: item.to, end: item.end };
};

const STUDENT_TREE: NavTreeNode[] = [
  byPath(STUDENT_NAV, "/"),
  {
    label: "Catálogo",
    children: [byPath(STUDENT_NAV, "/formations"), byPath(STUDENT_NAV, "/modules"), byPath(STUDENT_NAV, "/courses")],
  },
  byPath(STUDENT_NAV, "/notebook"),
];

const TEACHER_TREE: NavTreeNode[] = [
  byPath(TEACHER_NAV, "/teacher"),
  {
    label: "Conteúdo",
    children: [
      byPath(TEACHER_NAV, "/teacher/formations"),
      byPath(TEACHER_NAV, "/teacher/modules"),
      byPath(TEACHER_NAV, "/teacher/courses"),
    ],
  },
  {
    label: "Gestão",
    children: [byPath(TEACHER_NAV, "/teacher/categories"), byPath(TEACHER_NAV, "/teacher/users")],
  },
];

export const navTreeFor = (role: Role | undefined) => (role === "TEACHER" ? TEACHER_TREE : STUDENT_TREE);

export const learnSection = (pathname: string) => {
  const section = /^\/learn\/(formations|modules|courses)(\/|$)/.exec(pathname)?.[1];
  return section ? `/${section}` : null;
};

export const sectionPath = (pathname: string) => learnSection(pathname) ?? pathname;

/** Destino da árvore que corresponde à rota atual (o caminho mais longo que casar). */
export const activeNavValue = (tree: NavTreeNode[], currentPath: string) => {
  const pathname = sectionPath(currentPath);
  const leaves = tree.flatMap((node) => ("children" in node ? node.children : [node]));
  const matches = leaves.filter((leaf) =>
    leaf.end ? pathname === leaf.to : pathname === leaf.to || pathname.startsWith(`${leaf.to}/`),
  );
  return matches.sort((a, b) => b.to.length - a.to.length)[0]?.value ?? "";
};
