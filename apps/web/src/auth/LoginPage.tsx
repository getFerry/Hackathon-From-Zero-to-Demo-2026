import { CheckIcon, LogOutIcon } from "lucide-react";
import { Navigate, useSearchParams } from "react-router";
import { Alert } from "@app/ui/components/alert/Alert";
import { authClient } from "./auth-client";
import { LoginForm } from "./LoginForm";
import { LoginShell } from "./LoginShell";
import { nextPath } from "./next-path";

export function LoginPage() {
  const [params] = useSearchParams();
  const reason = params.get("reason");
  const { data } = authClient.useSession();
  if (data) return <Navigate to={nextPath(params.get("next"))} replace />;
  return (
    <LoginShell>
      <main className="relative z-10 m-auto w-full max-w-sm space-y-6 py-6">
        <div className="space-y-1.5">
          <h1 className="text-[26px] font-semibold tracking-tight">
            Sign in to Portus
          </h1>
        </div>
        {reason === "password-reset" && (
          <Alert tone="success" icon={<CheckIcon className="size-4" />}>
            Your password was changed. Sign in with your new password.
          </Alert>
        )}
        {reason === "signed-out" && (
          <Alert tone="neutral" icon={<LogOutIcon className="size-4" />}>
            You are signed out. See you next time.
          </Alert>
        )}
        <LoginForm />
      </main>
    </LoginShell>
  );
}
