import { Archive, Eye, PencilSimpleLine } from "@phosphor-icons/react";
import { STATUS_LABEL, statusOf } from "./meta";

const ICON = {
  published: <Eye size={13} weight="bold" />,
  draft: <PencilSimpleLine size={13} weight="bold" />,
  archived: <Archive size={13} weight="bold" />,
};

export function StatusPill({ item }: { item: { isPublished: boolean; isArchived: boolean } }) {
  const status = statusOf(item);
  return (
    <span className="status-pill" data-status={status}>
      {ICON[status]}
      {STATUS_LABEL[status]}
    </span>
  );
}
