import { type FormEvent, useState, useTransition } from "react";
import { Link } from "react-router";
import { BaseButton } from "@app/ui/components/button/BaseButton";
import { Button } from "@app/ui/components/button/Button";
import { Field } from "@app/ui/components/input/Field";
import { Input } from "@app/ui/components/input/Input";
import { PasswordInput } from "@app/ui/components/input/PasswordInput";
import { Spinner } from "@app/ui/components/spinner/Spinner";
import { useToast } from "@app/ui/components/toast/Toast";
import { authClient } from "./auth-client";
import { formText } from "./form";

export function LoginForm() {
  const [error, setError] = useState<string | null>(null);
  const [pending, startTransition] = useTransition();
  const toast = useToast();

  function onSubmit(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    const form = new FormData(event.currentTarget);
    setError(null);
    startTransition(async () => {
      const { error } = await authClient.signIn.email({
        email: formText(form, "email"),
        password: formText(form, "password"),
      });
      if (error) {
        setError(error.message ?? "Sign-in failed");
        toast.error(error.message ?? "");
      }
      // success: useSession() refreshes and AuthGate swaps to the app
    });
  }

  const invalid = error ? true : undefined;

  return (
    <form onSubmit={onSubmit} className="space-y-3.5">
      <Field label="Email">
        {() => (
          <Input
            name="email"
            type="email"
            required
            autoComplete="email"
            placeholder="Enter your email"
            aria-invalid={invalid}
          />
        )}
      </Field>
      <div className="space-y-1.5">
        <Field label="Password">
          {() => (
            <PasswordInput
              name="password"
              required
              autoComplete="current-password"
              aria-invalid={invalid}
            />
          )}
        </Field>
        <BaseButton
          asChild
          variant="link"
          size="inline"
          className="ml-auto flex w-fit"
        >
          <Link to="/forgot-password">Forgot password?</Link>
        </BaseButton>
      </div>
      <Button
        type="submit"
        size="lg"
        loading={pending}
        className="w-full"
        iconLeft={pending && <Spinner variant={"orbit"} />}
      >
        {pending ? "Signing in…" : "Sign in"}
      </Button>
    </form>
  );
}
