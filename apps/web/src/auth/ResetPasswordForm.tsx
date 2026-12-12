import { type FormEvent, useState, useTransition } from "react";
import { Link, useNavigate } from "react-router";
import { BaseButton } from "@app/ui/components/button/BaseButton";
import { Button } from "@app/ui/components/button/Button";
import { Field } from "@app/ui/components/input/Field";
import { Input } from "@app/ui/components/input/Input";
import NumberInput from "@app/ui/components/input/NumberInput";
import { PasswordInput } from "@app/ui/components/input/PasswordInput";
import { Spinner } from "@app/ui/components/spinner/Spinner";
import { useToast } from "@app/ui/components/toast/Toast";
import { authClient } from "./auth-client";
import { formText } from "./form";

const CODE_LENGTH = 6;
const MIN_PASSWORD_LENGTH = 8;

type Step = "email" | "code" | "password";

const COPY = {
  email: {
    title: "Forgot password",
    subtitle: () => "Enter your email address. Portus sends you a 6-digit code.",
    submit: "Send code",
  },
  code: {
    title: "Enter your code",
    subtitle: (email: string) =>
      `If ${email} has a Portus account, a code is now in that mailbox. It works for 5 minutes.`,
    submit: "Continue",
  },
  password: {
    title: "Choose a new password",
    subtitle: (email: string) => `From now on you sign in with it as ${email}.`,
    submit: "Save password",
  },
} as const;

export function ResetPasswordForm({
  account,
  onDone,
  onCancel,
}: {
  account?: string;
  onDone?: () => void;
  onCancel?: () => void;
}) {
  const navigate = useNavigate();
  const toast = useToast();
  const [step, setStep] = useState<Step>("email");
  const [email, setEmail] = useState(account ?? "");
  const [code, setCode] = useState("");
  const [codeError, setCodeError] = useState<string | null>(null);
  const [pending, startTransition] = useTransition();

  function codeRejected(errorCode: string | undefined) {
    if (errorCode === "INVALID_OTP")
      setCodeError("This code is not right. Check it and try again.");
    else if (errorCode === "OTP_EXPIRED" || errorCode === "TOO_MANY_ATTEMPTS")
      setCodeError("This code no longer works. Ask for a new code.");
    else return false;
    setStep("code");
    return true;
  }

  function sendCode(address: string) {
    startTransition(async () => {
      const { error } = await authClient.emailOtp.requestPasswordReset({
        email: address,
      });
      if (error) {
        toast.error(
          "Portus could not send a code. Check your connection and try again.",
        );
        return;
      }
      setEmail(address);
      setCode("");
      setCodeError(null);
      setStep("code");
    });
  }

  function checkCode(otp: string) {
    startTransition(async () => {
      const { error } = await authClient.emailOtp.checkVerificationOtp({
        email,
        otp,
        type: "forget-password",
      });
      if (!error) setStep("password");
      else if (!codeRejected(error.code))
        toast.error("Portus could not save your password. Try again.");
    });
  }

  function onRequest(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    sendCode(formText(new FormData(event.currentTarget), "email"));
  }

  function onCheck(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    checkCode(code);
  }

  function onReset(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    const password = formText(new FormData(event.currentTarget), "password");
    startTransition(async () => {
      const { error } = await authClient.emailOtp.resetPassword({
        email,
        otp: code,
        password,
      });
      if (!error) (onDone ? onDone() : navigate("/login?reason=password-reset"));
      else if (!codeRejected(error.code))
        toast.error("Portus could not save your password. Try again.");
    });
  }

  return (
    <div className="space-y-6">
      <div className="space-y-1.5">
        <h1 className="text-[26px] font-semibold tracking-tight">
          {COPY[step].title}
        </h1>
        <p className="text-sm text-muted">{COPY[step].subtitle(email)}</p>
      </div>

      {step === "email" && (
        <form key="email" onSubmit={onRequest} className="space-y-3.5">
          <Field label="Email">
            {() => (
              <Input
                name="email"
                type="email"
                required
                autoComplete="email"
                defaultValue={email}
                readOnly={!!account}
                placeholder="Enter your email"
                autoFocus
              />
            )}
          </Field>
          <Button
            type="submit"
            size="lg"
            loading={pending}
            className="w-full"
            iconLeft={pending && <Spinner variant={"orbit"} />}
          >
            {COPY.email.submit}
          </Button>
        </form>
      )}

      {step === "code" && (
        <form key="code" onSubmit={onCheck} className="space-y-3.5">
          <Field label="Code" error={codeError ?? undefined}>
            {(field) => (
              <NumberInput
                length={CODE_LENGTH}
                value={code}
                onChange={(value) => {
                  setCode(value);
                  setCodeError(null);
                  if (value.length === CODE_LENGTH) checkCode(value);
                }}
                invalid={!!codeError}
                aria-describedby={field["aria-describedby"]}
                autoFocus
              />
            )}
          </Field>
          <Button
            type="submit"
            size="lg"
            loading={pending}
            disabled={code.length < CODE_LENGTH}
            className="w-full"
            iconLeft={pending && <Spinner variant={"orbit"} />}
          >
            {COPY.code.submit}
          </Button>
        </form>
      )}

      {step === "password" && (
        <form key="password" onSubmit={onReset} className="space-y-3.5">
          <Field label="New password" hint="At least 8 characters.">
            {(field) => (
              <PasswordInput
                name="password"
                required
                minLength={MIN_PASSWORD_LENGTH}
                autoComplete="new-password"
                autoFocus
                {...field}
              />
            )}
          </Field>
          <Button
            type="submit"
            size="lg"
            loading={pending}
            className="w-full"
            iconLeft={pending && <Spinner variant={"orbit"} />}
          >
            {COPY.password.submit}
          </Button>
        </form>
      )}

      <div className="flex items-center justify-between gap-3">
        {onCancel ? (
          <Button variant="link" size="inline" onClick={onCancel}>
            Cancel
          </Button>
        ) : (
          <BaseButton asChild variant="link" size="inline">
            <Link to="/login">Back to sign in</Link>
          </BaseButton>
        )}
        {step === "code" && (
          <Button
            variant="link"
            size="inline"
            disabled={pending}
            onClick={() => sendCode(email)}
          >
            Send a new code
          </Button>
        )}
      </div>
    </div>
  );
}
