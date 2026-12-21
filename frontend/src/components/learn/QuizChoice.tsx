import type { QuizQuestionType } from "../../api/quizzes";
import { InlineMarkdown } from "../MarkdownRenderer";

const LETTERS = "ABCDEFGHIJ";

const letterFor = (type: QuizQuestionType, index: number) => (type === "TRUE_FALSE" ? "VF" : LETTERS)[index];

export function QuizChoiceContent({ type, index, text }: { type: QuizQuestionType; index: number; text: string }) {
  return (
    <>
      <span className="quiz-choice__letter">{letterFor(type, index)}</span>
      <span className="quiz-choice__text">
        <InlineMarkdown markdown={text} />
      </span>
    </>
  );
}
