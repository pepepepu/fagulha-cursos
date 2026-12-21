import { Plus } from "@phosphor-icons/react";
import { Link, useNavigate, useParams } from "react-router";
import { adminApi, type ContainerKind } from "../../api/admin";
import { EmptyState } from "../../components/StateViews";
import { ContainerList } from "../../components/teacher/ContainerList";
import { KIND_META } from "../../components/teacher/meta";
import { useQuery } from "../../hooks/useQuery";
import { AppShell } from "../../layout/AppShell";
import { ContainerEditor } from "./ContainerEditor";

export function ContainerPage({ kind }: { kind: ContainerKind }) {
  const { id } = useParams();
  const navigate = useNavigate();
  const list = useQuery(`admin:list:${kind}`, () => adminApi.list(kind));

  return (
    <AppShell
      key={kind}
      initialMobilePane={id ? "content" : "list"}
      listScroll="content"
      list={
        <ContainerList
          kind={kind}
          items={list.data?.items ?? null}
          loading={list.loading}
          error={list.error}
          selectedId={id}
          onReload={() => void list.reload()}
        />
      }
    >
      {id ? (
        <ContainerEditor
          key={id}
          kind={kind}
          id={id}
          onSaved={(saved) => {
            if (id === "new") navigate(`/teacher/${kind}/${saved.id}`, { replace: true });
          }}
          onDeleted={() => navigate(`/teacher/${kind}`, { replace: true })}
          onCancelNew={() => navigate(`/teacher/${kind}`, { replace: true })}
        />
      ) : (
        <NothingSelected kind={kind} total={list.data?.items.length ?? null} />
      )}
    </AppShell>
  );
}

function NothingSelected({ kind, total }: { kind: ContainerKind; total: number | null }) {
  const meta = KIND_META[kind];
  const feminine = meta.article === "a";
  if (total === null) return <div className="page page--fill" />;

  return (
    <div className="page page--fill">
      {total === 0 ? (
        <EmptyState
          level={meta.level}
          icon={meta.icon}
          title={`Crie ${feminine ? "sua primeira" : "seu primeiro"} ${meta.singular}`}
          description="O que estiver em rascunho não aparece para os alunos."
          action={
            <Link to={`/teacher/${kind}/new`} className="btn btn--primary">
              <Plus size={18} weight="bold" /> {meta.newLabel}
            </Link>
          }
        />
      ) : (
        <EmptyState
          level={meta.level}
          icon={meta.icon}
          title={`Escolha ${feminine ? "uma" : "um"} ${meta.singular}`}
          description={`Selecione na lista à esquerda ou clique no + acima dela para criar ${feminine ? "outra" : "outro"}.`}
        />
      )}
    </div>
  );
}
