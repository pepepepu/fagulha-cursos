import { CaretRight, Plus, X } from "@phosphor-icons/react";
import { useState } from "react";
import { Link } from "react-router";
import { adminApi, type ChildRef, type ContainerKind } from "../../api/admin";
import { useQuery } from "../../hooks/useQuery";
import { moveItem } from "../../lib/order";
import { plural } from "../../lib/plural";
import { IconButton } from "../IconButton";
import { MoveButtons } from "../MoveButtons";
import { Dropdown } from "../popover/Dropdown";
import { LevelShape } from "../LevelShape";
import { ManagerSection } from "./ManagerSection";
import { KIND_META, STATUS_LABEL, statusOf } from "./meta";
import { StatusPill } from "./StatusPill";

type ParentKind = Exclude<ContainerKind, "courses">;

const CHILD_KIND: Record<ParentKind, "modules" | "courses"> = { formations: "modules", modules: "courses" };

export function ChildrenManager({
  kind,
  order,
  onOrderChange,
  editable,
}: {
  kind: ParentKind;
  order: ChildRef[];
  onOrderChange: (order: ChildRef[]) => void;
  editable: boolean;
}) {
  const childKind = CHILD_KIND[kind];
  const childMeta = KIND_META[childKind];
  const all = useQuery(editable ? `admin:list:${childKind}` : null, () => adminApi.list(childKind));
  const [toAdd, setToAdd] = useState("");

  const candidates = (all.data?.items ?? []).filter((item) => !order.some((child) => child.id === item.id));

  const add = () => {
    const item = all.data?.items.find((i) => i.id === toAdd);
    if (!item) return;
    onOrderChange([...order, item]);
    setToAdd("");
  };

  const countLabel = (count: number | undefined) =>
    count === undefined ? null : plural(count, childMeta.childSingular, childMeta.childPlural);

  return (
    <ManagerSection
      title={KIND_META[kind].childTitle}
      description={
        editable
          ? `A ordem define a sequência de desbloqueio. Um mesmo ${childMeta.singular} pode estar em vários lugares.`
          : `${plural(order.length, childMeta.singular, KIND_META[kind].childPlural)}, na ordem da trilha.`
      }
    >
      {order.length === 0 ? (
        <p className="muted">Nenhum {childMeta.singular} vinculado ainda.</p>
      ) : (
        <ol className="order-list">
          {order.map((child, index) => (
            <li key={child.id} className="order-list__item">
              <span className="order-list__pos">{index + 1}</span>
              <LevelShape level={childMeta.level} size={36} />
              <span className="order-list__body">
                <Link to={`/teacher/${childKind}/${child.id}`} className="order-list__title" title={child.title}>
                  {child.title}
                </Link>
                {countLabel(child.childCount) && <span className="order-list__meta">{countLabel(child.childCount)}</span>}
              </span>
              {statusOf(child) !== "published" && <StatusPill item={child} />}
              {!editable && <CaretRight size={16} className="order-list__chevron" aria-hidden="true" />}
              {editable && (
                <span className="order-list__actions">
                  <MoveButtons
                    index={index}
                    total={order.length}
                    onMove={(from, delta) => onOrderChange(moveItem(order, from, delta))}
                  />
                  <IconButton
                    label={`Remover ${childMeta.singular} daqui`}
                    size="sm"
                    onClick={() => onOrderChange(order.filter((c) => c.id !== child.id))}
                  >
                    <X size={16} />
                  </IconButton>
                </span>
              )}
            </li>
          ))}
        </ol>
      )}

      {editable && (
        <div className="inline-form">
          <Dropdown
            className="inline-form__grow"
            value={toAdd || null}
            onChange={setToAdd}
            label={`Adicionar ${childMeta.singular}`}
            disabled={candidates.length === 0}
            searchable
            placeholder={
              all.loading && !all.data
                ? "Carregando…"
                : all.error !== null && !all.data
                  ? `Não foi possível carregar os ${childMeta.singular}s`
                  : candidates.length === 0
                  ? `Nenhum ${childMeta.singular} disponível para adicionar`
                  : `Adicionar ${childMeta.singular} existente…`
            }
            options={candidates.map((c) => ({
              value: c.id,
              label: c.title,
              description: [STATUS_LABEL[statusOf(c)], countLabel(c.childCount)].filter(Boolean).join(" · "),
              icon: <LevelShape level={childMeta.level} size={28} />,
            }))}
          />
          <button type="button" className="btn" onClick={add} disabled={!toAdd}>
            <Plus size={18} /> Adicionar
          </button>
        </div>
      )}
    </ManagerSection>
  );
}
