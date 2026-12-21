import type { ReactNode } from "react";

export function ManagerSection({
  title,
  description,
  children,
}: {
  title: string;
  description: ReactNode;
  children: ReactNode;
}) {
  return (
    <section className="card stack">
      <header className="section-head">
        <div>
          <h2>{title}</h2>
          <p className="muted">{description}</p>
        </div>
      </header>
      {children}
    </section>
  );
}
