import { FileArrowUp, PencilSimple, Plus } from "@phosphor-icons/react";
import { useRef, useState, type ChangeEvent } from "react";
import { Link } from "react-router";
import { adminApi, type AdminContainerDetail, type ChildRef } from "../../api/admin";
import { useAction } from "../../hooks/useAction";
import { readMarkdownFile } from "../../lib/markdownImport";
import { formatDate } from "../../lib/format";
import { moveItem } from "../../lib/order";
import { plural } from "../../lib/plural";
import { cleanText } from "../../lib/sanitize";
import { errorMessage, useToast } from "../../toast/ToastContext";
import { MoveButtons } from "../MoveButtons";
import { ManagerSection } from "./ManagerSection";
import { StatusPill } from "./StatusPill";
import { Spinner } from "../Spinner";

const titleFromFilename = (name: string) =>
  cleanText(name.replace(/\.(md|markdown|mdx?|txt)$/i, "").replace(/^\d+[\s._-]*/, "").replace(/[-_]+/g, " "));

export function LessonsManager({
  courseId,
  order,
  onOrderChange,
  editable,
  onImported,
}: {
  courseId: string;
  order: ChildRef[];
  onOrderChange: (order: ChildRef[]) => void;
  editable: boolean;
  onImported: (detail: AdminContainerDetail) => void;
}) {
  const toast = useToast();
  const [importStatus, setImportStatus] = useState<string | null>(null);
  const fileRef = useRef<HTMLInputElement>(null);

  const [importFiles, importing] = useAction(async (selected: File[]) => {
    const files = [...selected].sort((a, b) =>
      a.name.localeCompare(b.name, "pt-BR", { numeric: true }),
    );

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
        failures.push(`${file.name}: ${errorMessage(err)}`);
      }
    }
    setImportStatus(null);

    const imported = files.length - failures.length;
    if (imported > 0) {
      toast.success(`${plural(imported, "aula importada", "aulas importadas")}`, {
        description: "Elas entram no fim da lista. Ajuste a ordem e salve.",
      });
    }
    if (failures.length > 0) {
      toast.error(`${plural(failures.length, "arquivo falhou", "arquivos falharam")}`, {
        description: failures.join(" · "),
        duration: 10000,
      });
    }
    if (imported > 0) onImported(await adminApi.get("courses", courseId));
  });

  const pickFiles = (event: ChangeEvent<HTMLInputElement>) => {
    const files = Array.from(event.target.files ?? []);
    event.target.value = "";
    if (files.length > 0) void importFiles(files);
  };

  return (
    <ManagerSection
      title="Aulas deste curso"
      description={
        editable
          ? "Reordene, crie ou importe aulas. A ordem é salva em “Salvar alterações”."
          : "O curso é concluído quando todas as aulas não arquivadas estiverem concluídas e, se houver questionários obrigatórios publicados, quando a nota mínima de cada um for atingida."
      }
    >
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
                  <MoveButtons
                    index={index}
                    total={order.length}
                    onMove={(from, delta) => onOrderChange(moveItem(order, from, delta))}
                  />
                )}
                <Link
                  to={`/teacher/courses/${courseId}/lessons/${lesson.id}`}
                  className="icon-btn icon-btn--sm"
                  aria-label={`Editar conteúdo de ${lesson.title}`}
                  title="Editar conteúdo da aula"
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
        <div className="form-actions form-actions--start">
          <Link to={`/teacher/courses/${courseId}/lessons/new`} className="btn">
            <Plus size={18} /> Nova aula
          </Link>
          <button type="button" className="btn" onClick={() => fileRef.current?.click()} disabled={importing}>
            <FileArrowUp size={18} /> Importar vários .md
          </button>
          <input
            ref={fileRef}
            type="file"
            accept=".md,.markdown,text/markdown"
            multiple
            hidden
            onChange={pickFiles}
          />
        </div>
      )}
    </ManagerSection>
  );
}
