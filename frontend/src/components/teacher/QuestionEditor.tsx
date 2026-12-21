import { Plus, Trash, X } from "@phosphor-icons/react";
import { useId } from "react";
import type { QuizQuestionInput, QuizQuestionType } from "../../api/quizzes";
import { IconButton } from "../IconButton";
import { MoveButtons } from "../MoveButtons";
import { SegmentedTabs } from "../SegmentedTabs";
import { MarkdownField } from "./MarkdownField";
import { blankOptions } from "./quizForm";

export function QuestionEditor({
  index,
  total,
  question,
  onChange,
  onMove,
  onRemove,
}: {
  index: number;
  total: number;
  question: QuizQuestionInput;
  onChange: (patch: Partial<QuizQuestionInput>) => void;
  onMove: (index: number, delta: number) => void;
  onRemove: () => void;
}) {
  const groupId = useId();

  const setType = (type: QuizQuestionType) => {
    if (type === question.type) return;
    onChange({ type, options: blankOptions(type) });
  };

  const setCorrect = (i: number) => onChange({ options: question.options.map((o, j) => ({ ...o, isCorrect: j === i })) });
  const setText = (i: number, text: string) =>
    onChange({ options: question.options.map((o, j) => (j === i ? { ...o, text } : o)) });
  const removeOption = (i: number) => {
    const options = question.options.filter((_, j) => j !== i);
    if (!options.some((o) => o.isCorrect) && options[0]) options[0] = { ...options[0], isCorrect: true };
    onChange({ options });
  };

  return (
    <li className="quiz-question">
      <div className="quiz-question__head">
        <strong>Questão {index + 1}</strong>
        <span className="order-list__actions">
          <MoveButtons
            index={index}
            total={total}
            onMove={onMove}
            upLabel="Mover questão para cima"
            downLabel="Mover questão para baixo"
          />
          <IconButton label="Remover questão" size="sm" onClick={onRemove}>
            <Trash size={16} />
          </IconButton>
        </span>
      </div>
      <SegmentedTabs<QuizQuestionType>
        label={`Tipo da questão ${index + 1}`}
        value={question.type}
        onChange={setType}
        options={[
          { value: "MULTIPLE_CHOICE", label: "Múltipla escolha" },
          { value: "TRUE_FALSE", label: "Verdadeiro ou falso" },
        ]}
      />
      <MarkdownField label="Enunciado" value={question.promptMd} rows={3} onChange={(promptMd) => onChange({ promptMd })} />

      <fieldset className="quiz-options">
        <legend className="field__label">Alternativas · marque a correta</legend>
        {question.options.map((option, i) => (
          <div key={i} className="quiz-option" data-correct={option.isCorrect}>
            <input
              type="radio"
              name={groupId}
              className="quiz-option__radio"
              checked={option.isCorrect}
              aria-label={`Alternativa ${i + 1} é a correta`}
              onChange={() => setCorrect(i)}
            />
            {question.type === "TRUE_FALSE" ? (
              <span className="quiz-option__fixed">{option.text}</span>
            ) : (
              <input
                className="input quiz-option__text"
                value={option.text}
                placeholder={`Alternativa ${i + 1} (aceita $LaTeX$ e \`código\`)`}
                aria-label={`Texto da alternativa ${i + 1}`}
                onChange={(e) => setText(i, e.target.value)}
              />
            )}
            {question.type === "MULTIPLE_CHOICE" && question.options.length > 2 && (
              <IconButton label={`Remover alternativa ${i + 1}`} size="sm" onClick={() => removeOption(i)}>
                <X size={16} />
              </IconButton>
            )}
          </div>
        ))}
        {question.type === "MULTIPLE_CHOICE" && question.options.length < 10 && (
          <button
            type="button"
            className="btn btn--ghost btn--sm quiz-options__add"
            onClick={() => onChange({ options: [...question.options, { text: "", isCorrect: false }] })}
          >
            <Plus size={16} /> Alternativa
          </button>
        )}
      </fieldset>

      <MarkdownField
        label="Explicação"
        hint="opcional, aparece no resultado"
        value={question.explanationMd ?? ""}
        rows={2}
        onChange={(v) => onChange({ explanationMd: v || null })}
      />
    </li>
  );
}
