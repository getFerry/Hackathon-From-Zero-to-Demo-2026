import { Spinner } from "@app/ui/components/spinner/Spinner";
import { Navigate, Outlet, Route, Routes, useLocation } from "react-router";
import { authClient } from "./auth/auth-client";
import { ForgotPasswordPage } from "./auth/ForgotPasswordPage";
import { LoginPage } from "./auth/LoginPage";
import { ExportPage } from "./export/ExportPage";
import { MappingPage } from "./mapping/MappingPage";
import { MatchingPage } from "./matching/MatchingPage";
import { RunPage } from "./matching/RunPage";
import { HomeLayout, SettingsLayout } from "./layouts/Layouts";
import { ProjectLayout } from "./layouts/Layouts";
import { ProjectSettingsPage } from "./projects/ProjectSettingsPage";
import { NewProjectPage } from "./projects/NewProjectPage";
import { ProjectsPage } from "./projects/ProjectsPage";
import { SourcesPage } from "./projects/SourcesPage";
import { WorkflowStepPage } from "./projects/WorkflowStepPage";
import { AccountSettingsPage } from "./settings/AccountSettingsPage";

function RequireAuth({ children }: { children: React.ReactNode }) {
  const { data, isPending } = authClient.useSession();
  const { pathname, search } = useLocation();
  if (isPending)
    return (
      <main className="flex min-h-screen items-center justify-center">
        <Spinner />
      </main>
    );
  if (data) return children;
  return (
    <Navigate
      to={`/login?next=${encodeURIComponent(pathname + search)}`}
      replace
    />
  );
}

export function App() {
  return (
    <Routes>
      <Route path="/login" element={<LoginPage />} />
      <Route path="/forgot-password" element={<ForgotPasswordPage />} />
      <Route
        element={
          <RequireAuth>
            <Outlet />
          </RequireAuth>
        }
      >
        <Route path="projects/new" element={<NewProjectPage />} />
        <Route element={<HomeLayout />}>
          <Route index element={<Navigate to="/projects" replace />} />
          <Route path="projects" element={<ProjectsPage />} />
          <Route path="projects/:id/matching" element={<MatchingPage />} />
          <Route path="projects/:id/matching/:runId" element={<RunPage />} />
        </Route>
        <Route path="projects/:id" element={<ProjectLayout />}>
          <Route index element={<Navigate to="sources" replace />} />
          <Route path="sources" element={<SourcesPage />} />
          <Route path="mapping" element={<MappingPage />} />
          <Route path="review" element={<WorkflowStepPage title="Review" />} />
          <Route path="export" element={<ExportPage />} />
        </Route>
        <Route path="projects/:id/settings" element={<SettingsLayout />}>
          <Route index element={<ProjectSettingsPage />} />
          <Route path="account" element={<AccountSettingsPage />} />
        </Route>
        <Route path="settings" element={<SettingsLayout />}>
          <Route index element={<Navigate to="account" replace />} />
          <Route path="account" element={<AccountSettingsPage />} />
        </Route>
      </Route>
      <Route path="*" element={<Navigate to="/" replace />} />
    </Routes>
  );
}
