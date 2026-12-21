export type CourseStatus = "COMPLETED" | "AVAILABLE" | "LOCKED";

export type TrackCourseInput = { courseId: string; lessonIds: string[]; requiredQuizIds?: string[] };

export type QuizRequirement = { requiredIds: string[]; passed: ReadonlySet<string> };

const NO_QUIZZES: QuizRequirement = { requiredIds: [], passed: new Set() };

export type TrackCourseResult = {
  courseId: string;
  position: number;
  totalLessons: number;
  completedLessons: number;
  requiredQuizzes: number;
  passedQuizzes: number;
  isCompleted: boolean;
  isUnlocked: boolean;
  isAccessible: boolean;
  status: CourseStatus;
};

export function courseCompletion(lessonIds: string[], done: ReadonlySet<string>, quizzes: QuizRequirement = NO_QUIZZES) {
  const totalLessons = lessonIds.length;
  const completedLessons = lessonIds.filter((id) => done.has(id)).length;
  const requiredQuizzes = quizzes.requiredIds.length;
  const passedQuizzes = quizzes.requiredIds.filter((id) => quizzes.passed.has(id)).length;
  return {
    totalLessons,
    completedLessons,
    requiredQuizzes,
    passedQuizzes,
    isCompleted: totalLessons > 0 && completedLessons === totalLessons && passedQuizzes === requiredQuizzes,
  };
}

type CourseCompletion = ReturnType<typeof courseCompletion>;

const canStudy = (completion: Pick<CourseCompletion, "isCompleted" | "completedLessons">, isUnlocked: boolean) =>
  isUnlocked || completion.isCompleted || completion.completedLessons > 0;

export function evaluateTrack(
  courses: TrackCourseInput[],
  done: ReadonlySet<string>,
  passedQuizzes: ReadonlySet<string> = NO_QUIZZES.passed,
): TrackCourseResult[] {
  let allPreviousCompleted = true;

  return courses.map((course, index) => {
    const completion = courseCompletion(course.lessonIds, done, {
      requiredIds: course.requiredQuizIds ?? [],
      passed: passedQuizzes,
    });
    const isUnlocked = allPreviousCompleted;
    allPreviousCompleted &&= completion.isCompleted;

    const isAccessible = canStudy(completion, isUnlocked);
    const status: CourseStatus = completion.isCompleted ? "COMPLETED" : isAccessible ? "AVAILABLE" : "LOCKED";

    return {
      courseId: course.courseId,
      position: index + 1,
      ...completion,
      isUnlocked,
      isAccessible,
      status,
    };
  });
}

export type ProgressSummary = {
  totalCourses: number;
  completedCourses: number;
  totalLessons: number;
  completedLessons: number;
  ratio: number;
};

export function summarize(
  courses: { courseId: string; totalLessons: number; completedLessons: number; isCompleted: boolean }[],
): ProgressSummary {
  const unique = new Map(courses.map((c) => [c.courseId, c]));
  let totalLessons = 0;
  let completedLessons = 0;
  let completedCourses = 0;
  for (const c of unique.values()) {
    totalLessons += c.totalLessons;
    completedLessons += c.completedLessons;
    if (c.isCompleted) completedCourses += 1;
  }
  return {
    totalCourses: unique.size,
    completedCourses,
    totalLessons,
    completedLessons,
    ratio: totalLessons === 0 ? 0 : completedLessons / totalLessons,
  };
}

export function courseAccess(
  completion: Pick<CourseCompletion, "isCompleted" | "completedLessons">,
  unlockedInModules: boolean[],
) {
  const isUnlocked = unlockedInModules.length === 0 || unlockedInModules.some(Boolean);
  return { isUnlocked, isAccessible: canStudy(completion, isUnlocked) };
}

export function nextPendingLesson(lessonIds: string[], done: ReadonlySet<string>): string | null {
  return lessonIds.find((id) => !done.has(id)) ?? null;
}
