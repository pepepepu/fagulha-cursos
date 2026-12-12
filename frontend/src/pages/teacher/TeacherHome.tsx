import {
  BookOpenText,
  FileArrowUp,
  GraduationCap,
  Plus,
  RocketLaunch,
  Stack,
  Tag,
  Users,
  type Icon,
} from "@phosphor-icons/react";
import { Link } from "react-router";
import { adminApi, type ContainerKind } from "../../api/admin";
import { useAuth } from "../../auth/useAuth";
import { HeroTrail } from "../../components/HeroTrail";
import { LevelShape } from "../../components/LevelShape";
import { ProgressBar } from "../../components/Progress";
import { StaggerList } from "../../components/StaggerList";
import { useQuery } from "../../hooks/useQuery";
import { AppShell } from "../../layout/AppShell";
import { KIND_META, statusOf } from "./teacherMeta";

const KINDS: ContainerKind[] = ["formations", "modules", "courses"];

const QUICK_ACTIONS: { to: string; label: string; desc: string; icon: Icon }[] = [
  { to: "/teacher/courses/new", label: "Novo curso", desc: "Título, categorias e aulas", icon: BookOpenText },
  { to: "/teacher/courses", label: "Importar aulas (.md)", desc: "Abra um curso › Editar › Importar", icon: FileArrowUp },
  { to: "/teacher/modules/new", label: "Novo módulo", desc: "Cursos em sequência", icon: Stack },
  { to: "/teacher/formations/new", label: "Nova formação", desc: "Módulos em sequência", icon: GraduationCap },
  { to: "/teacher/categories", label: "Categorias", desc: "Nomes e ícones", icon: Tag },
  { to: "/teacher/users", label: "Usuários", desc: "Promover a professor", icon: Users },
];

export function TeacherHome() {
  const { user } = useAuth();
  const lists = useQuery("admin:overview", () => Promise.all(KINDS.map((k) => adminApi.list(k))));
  const categories = useQuery("admin:categories", () => adminApi.categories.list());

  const count = (i: number) => lists.data?.[i]?.items.length ?? 0;
  const published = (lists.data ?? []).reduce(
    (sum, list) => sum + list.items.filter((item) => statusOf(item) === "published").length,
    0,
  );
  const categoryCount = categories.data?.items.length ?? 0;

  return (
    <AppShell>
      <div className="page page--wide">
        <header>
          <span className="eyebrow">Painel do professor</span>
          <h1>Olá, {user?.name.split(" ")[0]}.</h1>
          <p className="muted">Crie, organize e publique as trilhas. O que estiver em rascunho ou arquivado não aparece para os alunos.</p>
          {lists.data && (
            <HeroTrail
              label="Como uma trilha é montada"
              animationKey="teacher-trail"
              steps={[
                { icon: Tag, label: "categorias", value: categoryCount, done: categoryCount > 0 },
                { icon: BookOpenText, label: "cursos com aulas", value: count(2), done: count(2) > 0 },
                { icon: Stack, label: "módulos", value: count(1), done: count(1) > 0 },
                { icon: GraduationCap, label: "formações", value: count(0), done: count(0) > 0 },
                { icon: RocketLaunch, label: "publicados", value: published, done: published > 0 },
              ]}
            />
          )}
        </header>

        <StaggerList animationKey="teacher-home" className="stat-grid">
          {KINDS.map((kind, i) => {
            const meta = KIND_META[kind];
            const items = lists.data?.[i]?.items ?? [];
            const live = items.filter((item) => statusOf(item) === "published").length;
            const KindIcon = meta.icon;
            return (
              <div key={kind} className="card stack kind-card">
                <KindIcon className="kind-card__watermark" size={120} weight="duotone" aria-hidden="true" />
                <div className="stat">
                  <LevelShape level={meta.level} icon={meta.icon} size={48} />
                  <div>
                    <div className="section-card__title">{meta.title}</div>
                    <div className="section-card__desc">
                      {lists.loading ? "…" : `${items.length} no total · ${live} publicad${meta.article}s`}
                    </div>
                  </div>
                </div>
                <ProgressBar value={items.length ? live / items.length : 0} label={`${meta.title} publicad${meta.article}s`} />
                <div className="form-actions" style={{ justifyContent: "flex-start" }}>
                  <Link to={`/teacher/${kind}`} className="btn">
                    Gerenciar
                  </Link>
                  <Link to={`/teacher/${kind}/new`} className="btn btn--ghost">
                    <Plus size={16} weight="bold" /> {meta.newLabel}
                  </Link>
                </div>
              </div>
            );
          })}
        </StaggerList>

        <section className="stack">
          <h2 className="section-title">Atalhos</h2>
          <nav className="quick-actions" aria-label="Atalhos do professor">
            {QUICK_ACTIONS.map(({ to, label, desc, icon: Icon }) => (
              <Link key={label} to={to} className="quick-action">
                <span className="quick-action__icon" aria-hidden="true">
                  <Icon size={22} weight="duotone" />
                </span>
                <span className="quick-action__text">
                  <strong>{label}</strong>
                  <span>{desc}</span>
                </span>
              </Link>
            ))}
          </nav>
        </section>
      </div>
    </AppShell>
  );
}
