import type { AdminContainer } from "../../api/admin";
import { CategoryBadges } from "../CategoryBadge";

export function ContainerDetails({ item }: { item: AdminContainer }) {
  return (
    <section className="card">
      <dl className="detail-grid">
        <div>
          <dt>Descrição</dt>
          <dd className={item.description ? undefined : "muted"}>{item.description || "Sem descrição."}</dd>
        </div>
        <div>
          <dt>Categorias</dt>
          <dd>
            {item.categories.length > 0 ? (
              <CategoryBadges categories={item.categories} />
            ) : (
              <span className="muted">Nenhuma categoria.</span>
            )}
          </dd>
        </div>
      </dl>
    </section>
  );
}
