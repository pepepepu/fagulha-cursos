import type { FormEvent } from "react";
import { adminApi, type ContainerKind } from "../../api/admin";
import { useQuery } from "../../hooks/useQuery";
import { cleanText } from "../../lib/sanitize";
import { CategoryPicker, MAX_CATEGORIES } from "./CategoryPicker";
import { Toggle } from "./Toggle";

export type ContainerFormValues = {
  title: string;
  description: string;
  categoryIds: string[];
  isPublished: boolean;
};

export function ContainerForm({
  kind,
  isNew,
  form,
  onChange,
  publishBlocked,
  onSubmit,
}: {
  kind: ContainerKind;
  isNew: boolean;
  form: ContainerFormValues;
  onChange: (patch: Partial<ContainerFormValues>) => void;
  publishBlocked: boolean;
  onSubmit: () => void;
}) {
  const categories = useQuery("admin:categories", () => adminApi.categories.list());

  const submit = (event: FormEvent) => {
    event.preventDefault();
    onSubmit();
  };

  return (
    <form className="card stack form-grid" onSubmit={submit}>
      <label className="field">
        <span className="field__label">Título</span>
        <input
          className="input"
          value={form.title}
          onChange={(e) => onChange({ title: e.target.value })}
          onBlur={() => onChange({ title: cleanText(form.title) })}
          minLength={2}
          maxLength={140}
          required
          autoFocus={isNew}
        />
      </label>

      <label className="field">
        <span className="field__label">Descrição (opcional)</span>
        <textarea
          className="input input--area"
          rows={3}
          value={form.description}
          onChange={(e) => onChange({ description: e.target.value })}
          maxLength={2000}
        />
      </label>

      <CategoryPicker
        categories={categories.data?.items ?? []}
        value={form.categoryIds}
        onChange={(categoryIds) => onChange({ categoryIds })}
        max={MAX_CATEGORIES[kind]}
      />

      <Toggle
        label="Publicado"
        checked={form.isPublished}
        disabled={publishBlocked}
        onChange={(isPublished) => onChange({ isPublished })}
        description={
          publishBlocked
            ? isNew
              ? "Crie o curso e adicione aulas antes de publicar"
              : "Adicione pelo menos uma aula para publicar"
            : "Visível para os alunos (se não estiver arquivado)"
        }
      />

      <button type="submit" hidden aria-hidden="true" tabIndex={-1} />
    </form>
  );
}
