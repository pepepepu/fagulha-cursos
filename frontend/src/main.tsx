import { StrictMode } from "react";
import { createRoot } from "react-dom/client";
import { createHashRouter, Outlet, RouterProvider } from "react-router";
import App from "./App";
import { RouteErrorBoundary } from "./components/ErrorBoundary";
import { AuthProvider } from "./auth/AuthContext";
import { SessionScope } from "./auth/SessionScope";
import { ExportProvider } from "./layout/ExportContext";
import { StudyModesProvider } from "./layout/StudyModesContext";
import "./lib/motion";
import { ThemeProvider } from "./theme/ThemeContext";
import { ToastProvider } from "./toast/ToastContext";
import { ConfirmProvider } from "./dialog/ConfirmContext";

import "./styles/tokens.css";
import "./styles/base.css";
import "./styles/shell.css";
import "./styles/components.css";
import "./styles/premium.css";
import "./styles/markdown.css";
import "./styles/notebook.css";
import "./styles/study.css";
import "./styles/print.css";

if (window.location.protocol.startsWith("http")) {
  const { pathname, search, hash } = window.location;
  if (pathname !== "/" && pathname !== "/index.html") {
    window.history.replaceState(null, "", `/${hash || `#${pathname}${search}`}`);
  }
}

const router = createHashRouter([
  {
    element: (
      <RouteErrorBoundary>
        <AuthProvider>
          <SessionScope>
            <StudyModesProvider>
              <ExportProvider>
                <Outlet />
              </ExportProvider>
            </StudyModesProvider>
          </SessionScope>
        </AuthProvider>
      </RouteErrorBoundary>
    ),
    children: [{ path: "*", element: <App /> }],
  },
]);

createRoot(document.getElementById("root")!).render(
  <StrictMode>
    <ThemeProvider>
      <ToastProvider>
        <ConfirmProvider>
          <RouterProvider router={router} />
        </ConfirmProvider>
      </ToastProvider>
    </ThemeProvider>
  </StrictMode>,
);
