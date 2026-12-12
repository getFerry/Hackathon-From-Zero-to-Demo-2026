import { Spinner } from "@app/ui/components/spinner/Spinner";
import { Navigate, Route, Routes, useLocation } from "react-router";
import { authClient } from "./auth/auth-client";
import { ForgotPasswordPage } from "./auth/ForgotPasswordPage";
import { LoginPage } from "./auth/LoginPage";
import { Health } from "./components/Health";

/** Sends visitors without a session to /login, remembering where they were going. */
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
        path="/"
        element={
          <RequireAuth>
            <Health />
          </RequireAuth>
        }
      />
      <Route path="*" element={<Navigate to="/" replace />} />
    </Routes>
  );
}
