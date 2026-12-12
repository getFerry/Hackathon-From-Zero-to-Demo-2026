import { LoginShell } from "./LoginShell";
import { ResetPasswordForm } from "./ResetPasswordForm";

export function ForgotPasswordPage() {
  return (
    <LoginShell>
      <main className="relative z-10 m-auto w-full max-w-sm py-6">
        <ResetPasswordForm />
      </main>
    </LoginShell>
  );
}
