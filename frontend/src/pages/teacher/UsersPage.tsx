import { adminApi } from "../../api/admin";
import { SplitPage } from "../../components/ScrollPane";
import type { Role } from "../../api/auth";
import { useAuth } from "../../auth/useAuth";
import { FormErrors } from "../../components/FormErrors";
import { ROLE_LABEL, RoleIcon } from "../../components/RoleIcon";
import { EmptyState, LoadingState } from "../../components/StateViews";
import { useQuery } from "../../hooks/useQuery";
import { AppShell } from "../../layout/AppShell";
import { useToast } from "../../toast/ToastContext";
import { Dropdown } from "../../components/popover/Dropdown";
import { Spinner } from "../../components/Spinner";
import { useState } from "react";

export function UsersPage() {
  const { user: me } = useAuth();
  const list = useQuery("admin:users", () => adminApi.users.list());
  const toast = useToast();

  const [pendingId, setPendingId] = useState<string | null>(null);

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
        head={
          <header className="hero">
            <span className="eyebrow">Painel do professor</span>
            <h1>Usuários</h1>
            <p className="muted">Todo cadastro entra como aluno. Promova aqui quem vai criar conteúdo.</p>
          </header>
        }
      >

        {list.error !== null && !list.data && <FormErrors error={list.error} onRetry={() => void list.reload()} />}

        {list.loading && !list.data && <LoadingState label="Carregando usuários…" />}
        {list.data && list.data.users.length === 0 && <EmptyState title="Nenhum usuário ainda" />}

        <ul className="status-list">
          {(list.data?.users ?? []).map((u) => (
            <li key={u.id}>
              <span className="stat" style={{ gap: 12, minWidth: 0 }}>
                <RoleIcon role={u.role} />
                <span style={{ minWidth: 0 }}>
                  <strong>{u.name}</strong>
                  {u.id === me?.id && <span className="muted"> (você)</span>}
                  <br />
                  <span className="muted" style={{ fontSize: "0.85rem" }}>
                    {u.email}
                  </span>
                </span>
              </span>
              {pendingId === u.id && <Spinner className="users__pending" />}
              <Dropdown<Role>
                size="sm"
                className="users__role"
                value={u.role}
                disabled={u.id === me?.id || pendingId === u.id}
                title={u.id === me?.id ? "Você não pode mudar o seu próprio papel" : undefined}
                onChange={(role) => {
                  if (role !== u.role) void setRole(u.id, role);
                }}
                label={`Papel de ${u.name}`}
                options={[
                  { value: "STUDENT", label: ROLE_LABEL.STUDENT, description: "Estuda as trilhas" },
                  { value: "TEACHER", label: ROLE_LABEL.TEACHER, description: "Cria e publica conteúdo" },
                ]}
              />
            </li>
          ))}
        </ul>
      </SplitPage>
    </AppShell>
  );
}
