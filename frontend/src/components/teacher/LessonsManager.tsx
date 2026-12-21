import { ArrowDown, ArrowUp, FileArrowUp, PencilSimple, Plus } from "@phosphor-icons/react";
import { useRef, useState, type ChangeEvent, type MouseEvent } from "react";
import { Link, useNavigate } from "react-router";
import { adminApi, type AdminContainerDetail, type ChildRef } from "../../api/admin";
import { readMarkdownFile } from "../../lib/markdownImport";
import { cleanText } from "../../lib/sanitize";
import { useToast } from "../../toast/ToastContext";
import { IconButton } from "../IconButton";
import { StatusPill } from "./StatusPill";
import { Spinner } from "../Spinner";

const titleFromFilename = (name: string) =>
  cleanText(name.replace(/\.(md|markdown|mdx?|txt)$/i, "").replace(/^\d+[\s._-]*/, "").replace(/[-_]+/g, " "));

const formatDate = (iso: string) =>
  new Date(iso).toLocaleDateString("pt-BR", { day: "2-digit", month: "short", year: "numeric" });

export function LessonsManager({
  courseId,
  order,
  onOrderChange,
  editable,
  onImported,
  needsLeaveConfirm,
  confirmLeave,
}: {
  courseId: string;
  order: ChildRef[];
  onOrderChange: (order: ChildRef[]) => void;
  editable: boolean;
  onImported: (detail: AdminContainerDetail) => void;
  needsLeaveConfirm: boolean;
  confirmLeave: () => Promise<boolean>;
}) {
  const toast = useToast();
  const navigate = useNavigate();
  const [importStatus, setImportStatus] = useState<string | null>(null);
  const fileRef = useRef<HTMLInputElement>(null);

  const move = (index: number, delta: -1 | 1) => {
    const next = [...order];
    const [item] = next.splice(index, 1);
    if (item) next.splice(index + delta, 0, item);
    onOrderChange(next);
  };

  const importFiles = async (event: ChangeEvent<HTMLInputElement>) => {
    const files = Array.from(event.target.files ?? []).sort((a, b) =>
      a.name.localeCompare(b.name, "pt-BR", { numeric: true }),
    );
    event.target.value = "";
    if (files.length === 0) return;

    const failures: string[] = [];
    for (const [index, file] of files.entries()) {
      setImportStatus(`Importando ${index + 1} de ${files.length}: ${file.name}`);
      try {
        const parsed = await readMarkdownFile(file);
        await adminApi.lesson.create({
          courseId,
          title: parsed.title || titleFromFilename(file.name) || "Sem título",
          contentMd: parsed.content,
        });
      } catch (err) {
        failures.push(`${file.name}: ${err instanceof Error ? err.message : "erro"}`);
      }
    }
    setImportStatus(null);

    try {
      onImported(await adminApi.get("courses", courseId));
    } catch (err) {
      toast.error(err);
    }

    const imported = files.length - failures.length;
    if (imported > 0) {
      toast.success(`${imported} ${imported === 1 ? "aula importada" : "aulas importadas"}`, {
        description: "Elas entram no fim da lista. Ajuste a ordem e salve.",
      });
    }
    if (failures.length > 0) {
      toast.error(`${failures.length} ${failures.length === 1 ? "arquivo falhou" : "arquivos falharam"}`, {
        description: failures.join(" · "),
        duration: 10000,
      });
    }
  };

  const guard = (event: MouseEvent<HTMLAnchorElement>) => {
    if (!needsLeaveConfirm || event.metaKey || event.ctrlKey || event.shiftKey) return;
    event.preventDefault();
    const href = event.currentTarget.getAttribute("href") ?? "";
    const to = href.startsWith("#") ? href.slice(1) : href;
    void confirmLeave().then((ok) => {
      if (ok) navigate(to);
    });
  };

  return (
    <section className="card stack">
      <header className="section-head">
        <div>
          <h2>Aulas deste curso</h2>
          <p className="muted">
            {editable
              ? "Reordene, crie ou importe aulas. A ordem é salva em “Salvar alterações”."
              : "O curso é concluído quando todas as aulas não arquivadas estiverem concluídas e, se houver questionários obrigatórios publicados, quando a nota mínima de cada um for atingida."}
          </p>
        </div>
      </header>

      {order.length === 0 ? (
        <p className="muted">
          Nenhuma aula ainda.{editable ? " Crie uma ou importe seus arquivos .md." : " Clique em Editar para adicionar."}
        </p>
      ) : (
        <ol className="order-list">
          {order.map((lesson, index) => (
            <li key={lesson.id} className="order-list__item">
              <span className="order-list__pos">{index + 1}</span>
              <span className="order-list__body">
                <Link
                  to={`/teacher/courses/${courseId}/lessons/${lesson.id}`}
                  className="order-list__title"
                  title={lesson.title}
                  onClick={guard}
                >
                  {lesson.title}
                </Link>
                {lesson.updatedAt && (
                  <span className="order-list__meta">Atualizada em {formatDate(lesson.updatedAt)}</span>
                )}
              </span>
              {lesson.isArchived && <StatusPill item={lesson} />}
              <span className="order-list__actions">
                {editable && (
                  <>
                    <IconButton label="Mover para cima" size="sm" disabled={index === 0} onClick={() => move(index, -1)}>
                      <ArrowUp size={16} />
                    </IconButton>
                    <IconButton
                      label="Mover para baixo"
                      size="sm"
                      disabled={index === order.length - 1}
                      onClick={() => move(index, 1)}
                    >
                      <ArrowDown size={16} />
                    </IconButton>
                  </>
                )}
                <Link
                  to={`/teacher/courses/${courseId}/lessons/${lesson.id}`}
                  className="icon-btn icon-btn--sm"
                  aria-label={`Editar conteúdo de ${lesson.title}`}
                  title="Editar conteúdo da aula"
                  onClick={guard}
                >
                  <PencilSimple size={16} />
                </Link>
              </span>
            </li>
          ))}
        </ol>
      )}

      {importStatus && (
        <p className="field__hint inline-loading" role="status">
          <Spinner size={14} /> {importStatus}
        </p>
      )}

      {editable && (
        <div className="form-actions" style={{ justifyContent: "flex-start" }}>
          <Link to={`/teacher/courses/${courseId}/lessons/new`} className="btn" onClick={guard}>
            <Plus size={18} /> Nova aula
          </Link>
          <button type="button" className="btn" onClick={() => fileRef.current?.click()} disabled={importStatus !== null}>
            <FileArrowUp size={18} /> Importar vários .md
          </button>
          <input
            ref={fileRef}
            type="file"
            accept=".md,.markdown,text/markdown"
            multiple
            hidden
            onChange={importFiles}
          />
        </div>
      )}
    </section>
  );
}
