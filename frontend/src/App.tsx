import { lazy, Suspense } from "react";
import { Navigate, Route, Routes } from "react-router";
import { LoadingState } from "./components/StateViews";
import { ProtectedRoute } from "./auth/ProtectedRoute";
import { useAuth } from "./auth/useAuth";
import { AuthScreen } from "./pages/auth/AuthScreen";
import { CatalogPage } from "./pages/catalog/CatalogPage";
import { CoursePage } from "./pages/learn/CoursePage";
import { FormationPage } from "./pages/learn/FormationPage";
import { ModulePage } from "./pages/learn/ModulePage";
import { SearchPage } from "./pages/search/SearchPage";
import { NotFoundPage } from "./pages/NotFoundPage";
import { NotebooksPage } from "./pages/notebook/NotebooksPage";
import { HomePage } from "./pages/student/HomePage";
import { ShellFrame } from "./layout/AppShell";
import { TeacherRoutes } from "./pages/teacher/TeacherRoutes";

const NotebookPage = lazy(() => import("./pages/notebook/NotebookPage").then((m) => ({ default: m.NotebookPage })));

const notebookPage = (
  <Suspense fallback={<LoadingState label="Abrindo caderno…" />}>
    <NotebookPage />
  </Suspense>
);

function HomeRoute() {
  const { user } = useAuth();
  return user?.role === "TEACHER" ? <Navigate to="/teacher" replace /> : <HomePage />;
}

export default function App() {
  return (
    <Routes>
      <Route path="/login" element={<AuthScreen mode="login" />} />
      <Route path="/register" element={<AuthScreen mode="register" />} />

      {/* A moldura (menu lateral, trilha, dock) é montada uma vez; só a rota troca dentro dela. */}
      <Route element={<ProtectedRoute><ShellFrame /></ProtectedRoute>}>
        <Route path="/" element={<HomeRoute />} />
        <Route path="/formations" element={<CatalogPage key="formation" level="formation" />} />
        <Route path="/modules" element={<CatalogPage key="module" level="module" />} />
        <Route path="/courses" element={<CatalogPage key="course" level="course" />} />
        <Route path="/search" element={<SearchPage />} />
        <Route path="/learn/formations/:id" element={<FormationPage />} />
        <Route path="/learn/modules/:id" element={<ModulePage />} />
        <Route path="/learn/courses/:courseId" element={<CoursePage />} />
        <Route path="/learn/courses/:courseId/flashcards" element={<CoursePage section="flashcards" />} />
        <Route path="/learn/courses/:courseId/quizzes" element={<CoursePage section="quizzes" />} />
        <Route path="/learn/courses/:courseId/quizzes/:quizId" element={<CoursePage section="quizzes" />} />
        <Route path="/learn/courses/:courseId/:lessonId" element={<CoursePage />} />
        <Route path="/notebook" element={<NotebooksPage />} />
        <Route path="/notebook/:id" element={notebookPage} />
        <Route path="/notebook/:id/:noteId" element={notebookPage} />

        <Route path="/teacher/*" element={<ProtectedRoute roles={["TEACHER"]}><TeacherRoutes /></ProtectedRoute>} />
      </Route>

      <Route path="*" element={<NotFoundPage />} />
    </Routes>
  );
}
