import { MagnifyingGlass } from "@phosphor-icons/react";
import { useMemo, useState } from "react";
import { adminApi } from "../../api/admin";
import type { Role, User } from "../../api/auth";
import { useAuth } from "../../auth/useAuth";
import { FormErrors } from "../../components/FormErrors";
import { PageHeader } from "../../components/PageHeader";
import { Dropdown } from "../../components/popover/Dropdown";
import { ROLE_LABEL } from "../../components/RoleIcon";
import { SplitPage } from "../../components/ScrollPane";
import { SearchField } from "../../components/SearchField";
import { SegmentedTabs } from "../../components/SegmentedTabs";
import { Spinner } from "../../components/Spinner";
import { EmptyState, LoadingState } from "../../components/StateViews";
import { useQuery } from "../../hooks/useQuery";
import { AppShell } from "../../layout/AppShell";
import { normalizeForSearch } from "../../lib/sanitize";
import { useToast } from "../../toast/ToastContext";

type Filter = Role | "all";

const FILTERS: { value: Filter; label: string }[] = [
  { value: "all", label: "Todos" },
  { value: "STUDENT", label: "Alunos" },
  { value: "TEACHER", label: "Professores" },
];

const initialsOf = (name: string) => {
  const parts = name.trim().split(/\s+/).filter(Boolean);
  const first = parts[0] ?? "";
  const last = parts.length > 1 ? parts[parts.length - 1]! : "";
  return `${Array.from(first)[0] ?? ""}${Array.from(last)[0] ?? ""}`.toUpperCase();
};

export function UsersPage() {
  const { user: me } = useAuth();
  const list = useQuery("admin:users", () => adminApi.users.list());
  const toast = useToast();
  const [pendingId, setPendingId] = useState<string | null>(null);
  const [query, setQuery] = useState("");
  const [filter, setFilter] = useState<Filter>("all");
  const users = list.data?.users ?? null;

  const matching = useMemo(() => {
    const q = normalizeForSearch(query);
    return (users ?? []).filter(
      (u) => !q || normalizeForSearch(u.name).includes(q) || normalizeForSearch(u.email).includes(q),
    );
  }, [users, query]);
  const countOf = (value: Filter) =>
    value === "all" ? matching.length : matching.filter((u) => u.role === value).length;
  const visible = filter === "all" ? matching : matching.filter((u) => u.role === filter);

  const setRole = async (id: string, role: Role) => {
    setPendingId(id);
    try {
      const { user } = await adminApi.users.setRole(id, role);
      await list.reload();
      toast.success(`${user.name.split(" ")[0]} agora é ${ROLE_LABEL[role]}`, {
        description: "Vale no próximo login dessa pessoa.",
      });
    } catch (err) {
      toast.error(err);
    } finally {
      setPendingId(null);
    }
  };

  return (
    <AppShell>
      <SplitPage
        className="page page--list"
        head={
          <>
            <PageHeader
              eyebrow="Painel do professor"
              title="Usuários"
              subtitle="Todo cadastro entra como aluno. Promova aqui quem vai criar conteúdo."
            />
            {users && users.length > 0 && (
              <div className="list-toolbar">
                <SearchField
                  value={query}
                  onChange={setQuery}
                  placeholder="Buscar por nome ou e-mail…"
                  aria-label="Buscar usuários por nome ou e-mail"
                />
                <SegmentedTabs
                  inline
                  label="Filtrar por papel"
                  value={filter}
                  onChange={setFilter}
                  options={FILTERS.map((f) => ({ ...f, count: countOf(f.value) }))}
                />
              </div>
            )}
          </>
        }
      >
        {list.error !== null && !users && <FormErrors error={list.error} onRetry={() => void list.reload()} />}
        {list.loading && !users && <LoadingState label="Carregando usuários…" />}
        {users && users.length === 0 && <EmptyState title="Nenhum usuário ainda" />}
        {users && users.length > 0 && visible.length === 0 && (
          <EmptyState
            icon={MagnifyingGlass}
            title="Ninguém por aqui"
            description="Nenhum usuário com esse filtro ou busca."
          />
        )}

        {visible.length > 0 && (
          <ul className="user-list">
            {visible.map((u) => (
              <UserRow
                key={u.id}
                user={u}
                isMe={u.id === me?.id}
                pending={pendingId === u.id}
                onRole={(role) => void setRole(u.id, role)}
              />
            ))}
          </ul>
        )}
      </SplitPage>
    </AppShell>
  );
}

function UserRow({
  user,
  isMe,
  pending,
  onRole,
}: {
  user: User;
  isMe: boolean;
  pending: boolean;
  onRole: (role: Role) => void;
}) {
  return (
    <li className="user-row">
      <span className="avatar user-row__avatar" data-role={user.role} aria-hidden="true">
        {initialsOf(user.name)}
      </span>
      <span className="user-row__text">
        <span className="user-row__name">
          <strong>{user.name}</strong>
          {isMe && <span className="user-row__me">você</span>}
        </span>
        <span className="user-row__email">{user.email}</span>
      </span>
      <span className="user-row__role">
        {pending && <Spinner size={16} />}
        <Dropdown<Role>
          size="sm"
          value={user.role}
          disabled={isMe || pending}
          title={isMe ? "Você não pode mudar o seu próprio papel" : undefined}
          onChange={(role) => {
            if (role !== user.role) onRole(role);
          }}
          label={`Papel de ${user.name}`}
          options={[
            { value: "STUDENT", label: ROLE_LABEL.STUDENT, description: "Estuda as trilhas" },
            { value: "TEACHER", label: ROLE_LABEL.TEACHER, description: "Cria e publica conteúdo" },
          ]}
        />
      </span>
    </li>
  );
}
