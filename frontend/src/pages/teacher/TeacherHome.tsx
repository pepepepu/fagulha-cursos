import {
  BookOpenText,
  FileArrowUp,
  GraduationCap,
  Plus,
  Stack,
  Tag,
  Users,
  type Icon,
} from "@phosphor-icons/react";
import { Link } from "react-router";
import { adminApi, type ContainerKind } from "../../api/admin";
import { useAuth } from "../../auth/useAuth";
import { FormErrors } from "../../components/FormErrors";
import { LevelShape } from "../../components/LevelShape";
import { PageHeader } from "../../components/PageHeader";
import { ProgressBar } from "../../components/Progress";
import { StaggerList } from "../../components/StaggerList";
import { useQuery } from "../../hooks/useQuery";
import { AppShell } from "../../layout/AppShell";
import { firstName } from "../../lib/format";
import { plural } from "../../lib/plural";
import { KIND_META, statusOf } from "../../components/teacher/meta";
import { Spinner } from "../../components/Spinner";

const KINDS: ContainerKind[] = ["formations", "modules", "courses"];

const QUICK_ACTIONS: { to: string; label: string; desc: string; icon: Icon }[] = [
  { to: "/teacher/courses/new", label: "Novo curso", desc: "Título, categorias e aulas", icon: BookOpenText },
  { to: "/teacher/courses", label: "Importar aulas (.md)", desc: "Dentro de um curso", icon: FileArrowUp },
  { to: "/teacher/modules/new", label: "Novo módulo", desc: "Cursos em sequência", icon: Stack },
  { to: "/teacher/formations/new", label: "Nova formação", desc: "Módulos em sequência", icon: GraduationCap },
  { to: "/teacher/categories", label: "Categorias", desc: "Nomes e ícones", icon: Tag },
  { to: "/teacher/users", label: "Usuários", desc: "Promover a professor", icon: Users },
];

export function TeacherHome() {
  const { user } = useAuth();
  const lists = useQuery("admin:overview", () => Promise.all(KINDS.map((k) => adminApi.list(k))));

  return (
    <AppShell>
      <div className="page page--wide">
        <PageHeader
          eyebrow="Painel do professor"
          title={`Olá, ${firstName(user?.name)}.`}
          subtitle="Crie, organize e publique as trilhas dos seus alunos."
        />

        {lists.error !== null && !lists.data ? (
          <FormErrors error={lists.error} onRetry={() => void lists.reload()} />
        ) : (
          <StaggerList animationKey="teacher-home" className="kind-grid">
            {KINDS.map((kind, i) => {
              const meta = KIND_META[kind];
              const items = lists.data?.[i]?.items ?? [];
              const live = items.filter((item) => statusOf(item) === "published").length;
              return (
                <div key={kind} className="card kind-card">
                  <div className="stat">
                    <LevelShape level={meta.level} icon={meta.icon} size={42} />
                    <div>
                      <div className="section-card__title">{meta.title}</div>
                      <div className="section-card__desc">
                        {!lists.data ? (
                          <span className="inline-loading">
                            <Spinner size={14} /> Carregando…
                          </span>
                        ) : (
                          `${items.length} no total · ${plural(live, `publicad${meta.article}`, `publicad${meta.article}s`)}`
                        )}
                      </div>
                    </div>
                  </div>
                  <ProgressBar value={items.length ? live / items.length : 0} label={`${meta.title} publicad${meta.article}s`} />
                  <div className="kind-card__actions">
                    <Link to={`/teacher/${kind}`} className="btn btn--sm">
                      Gerenciar
                    </Link>
                    <Link to={`/teacher/${kind}/new`} className="btn btn--ghost btn--sm">
                      <Plus size={16} weight="bold" /> {meta.newLabel}
                    </Link>
                  </div>
                </div>
              );
            })}
          </StaggerList>
        )}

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
