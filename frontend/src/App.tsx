import { lazy, Suspense, type ReactNode } from "react";
import { Navigate, Route, Routes } from "react-router";
import { LoadingState } from "./components/StateViews";
import { ProtectedRoute } from "./auth/ProtectedRoute";
import { useAuth } from "./auth/useAuth";
import type { CourseSection } from "./lib/paths";
import { AuthScreen } from "./pages/auth/AuthScreen";
import { CatalogPage } from "./pages/catalog/CatalogPage";
import { FormationPage } from "./pages/learn/FormationPage";
import { ModulePage } from "./pages/learn/ModulePage";
import { SearchPage } from "./pages/search/SearchPage";
import { NotFoundPage } from "./pages/NotFoundPage";
import { NotebooksPage } from "./pages/notebook/NotebooksPage";
import { HomePage } from "./pages/student/HomePage";
import { ShellFrame } from "./layout/AppShell";

const CoursePage = lazy(() => import("./pages/learn/CoursePage").then((m) => ({ default: m.CoursePage })));
const NotebookPage = lazy(() => import("./pages/notebook/NotebookPage").then((m) => ({ default: m.NotebookPage })));
const TeacherRoutes = lazy(() => import("./pages/teacher/TeacherRoutes").then((m) => ({ default: m.TeacherRoutes })));

const deferred = (page: ReactNode, label: string) => (
  <Suspense fallback={<LoadingState label={label} />}>{page}</Suspense>
);

const coursePage = (section?: CourseSection) => deferred(<CoursePage section={section} />, "Abrindo curso…");
const notebookPage = deferred(<NotebookPage />, "Abrindo caderno…");

function HomeRoute() {
  const { user } = useAuth();
  return user?.role === "TEACHER" ? <Navigate to="/teacher" replace /> : <HomePage />;
}

export default function App() {
  return (
    <Routes>
      <Route path="/login" element={<AuthScreen mode="login" />} />
      <Route path="/register" element={<AuthScreen mode="register" />} />

      <Route element={<ProtectedRoute><ShellFrame /></ProtectedRoute>}>
        <Route path="/" element={<HomeRoute />} />
        <Route path="/formations" element={<CatalogPage key="formation" level="formation" />} />
        <Route path="/modules" element={<CatalogPage key="module" level="module" />} />
        <Route path="/courses" element={<CatalogPage key="course" level="course" />} />
        <Route path="/search" element={<SearchPage />} />
        <Route path="/learn/formations/:id" element={<FormationPage />} />
        <Route path="/learn/modules/:id" element={<ModulePage />} />
        <Route path="/learn/courses/:courseId" element={coursePage()} />
        <Route path="/learn/courses/:courseId/flashcards" element={coursePage("flashcards")} />
        <Route path="/learn/courses/:courseId/quizzes" element={coursePage("quizzes")} />
        <Route path="/learn/courses/:courseId/quizzes/:quizId" element={coursePage("quizzes")} />
        <Route path="/learn/courses/:courseId/:lessonId" element={coursePage()} />
        <Route path="/notebook" element={<NotebooksPage />} />
        <Route path="/notebook/:id" element={notebookPage} />
        <Route path="/notebook/:id/:noteId" element={notebookPage} />

        <Route
          path="/teacher/*"
          element={<ProtectedRoute roles={["TEACHER"]}>{deferred(<TeacherRoutes />, "Abrindo o painel…")}</ProtectedRoute>}
        />
      </Route>

      <Route path="*" element={<NotFoundPage />} />
    </Routes>
  );
}
