import { ArrowLeft } from "@phosphor-icons/react";
import type { ReactNode } from "react";
import { Link } from "react-router";

type Props = {
  to: string;
  label: string;
  children?: ReactNode;
};

export function BackButton({ to, label, children }: Props) {
  return (
    <div className="page-topbar no-print">
      <Link to={to} className="back-button">
        <ArrowLeft size={16} weight="bold" aria-hidden="true" />
        {label}
      </Link>
      {children}
    </div>
  );
}
