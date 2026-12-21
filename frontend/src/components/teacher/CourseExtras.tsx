import { useState, type ReactNode } from "react";
import type { LessonRef } from "../../lib/bulkImport";
import { SegmentedTabs } from "../SegmentedTabs";
import { FlashcardsManager } from "./FlashcardsManager";
import { QuizzesManager } from "./QuizzesManager";

type Tab = "lessons" | "flashcards" | "quizzes";

export function CourseExtras({ courseId, lessons, children }: { courseId: string; lessons: LessonRef[]; children: ReactNode }) {
  const [tab, setTab] = useState<Tab>("lessons");

  return (
    <div className="course-extras">
      <SegmentedTabs<Tab>
        label="Conteúdo do curso"
        value={tab}
        onChange={setTab}
        options={[
          { value: "lessons", label: "Aulas", count: lessons.length },
          { value: "flashcards", label: "Flashcards" },
          { value: "quizzes", label: "Questionários" },
        ]}
      />
      {tab === "lessons" && children}
      {tab === "flashcards" && <FlashcardsManager courseId={courseId} lessons={lessons} />}
      {tab === "quizzes" && <QuizzesManager courseId={courseId} lessons={lessons} />}
    </div>
  );
}
