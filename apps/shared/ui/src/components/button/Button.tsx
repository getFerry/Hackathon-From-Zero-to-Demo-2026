import { BaseButton, type BaseButtonProps } from "./BaseButton";
import { Spinner } from "../spinner/Spinner";

export type ButtonProps = Omit<BaseButtonProps, "asChild"> & {
  loading?: boolean;
};

export function Button({ loading = false, type = "button", disabled, iconLeft, ...props }: ButtonProps) {
  return (
    <BaseButton
      type={type}
      disabled={disabled || loading}
      aria-busy={loading || undefined}
      iconLeft={loading ? <Spinner /> : iconLeft}
      {...props}
    />
  );
}
