import { type ComponentProps, useState } from "react";
import { EyeIcon, EyeOffIcon } from "lucide-react";
import { Button } from "../button/Button";
import classNames from "../../classnames";
import { Input } from "./Input";

export function PasswordInput({
  className,
  ...props
}: Omit<ComponentProps<typeof Input>, "type">) {
  const [shown, setShown] = useState(false);
  return (
    <span className="relative block">
      <Input
        {...props}
        type={shown ? "text" : "password"}
        className={classNames("pr-11", className)}
      />
      <Button
        variant="ghost"
        size="icon-sm"
        onClick={() => setShown((value) => !value)}
        aria-pressed={shown}
        aria-label={shown ? "Hide password" : "Show password"}
        className="absolute top-1/2 right-1.5 -translate-y-1/2 text-subtle hover:text-ink"
      >
        {shown ? (
          <EyeOffIcon className="size-4" />
        ) : (
          <EyeIcon className="size-4" />
        )}
      </Button>
    </span>
  );
}
