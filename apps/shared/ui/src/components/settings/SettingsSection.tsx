import { PencilIcon } from "lucide-react";
import { type KeyboardEvent, type ReactNode, useId, useState } from "react";
import { Button } from "../button/Button";
import Card from "../card/Card";
import { Input } from "../input/Input";
import classNames from "../../classnames";

export const SETTINGS_PAGE = "mx-auto flex w-full max-w-3xl flex-col gap-5.5 px-5 py-6 md:px-10";

export const SettingsSection: React.FC<{ title?: string; children: ReactNode; tone?: "default" | "danger" }> = ({
  title,
  children,
  tone = "default",
}) => {
  const titleId = useId();
  return (
    <div className="flex w-full flex-col">
      {title && (
        <h2
          id={titleId}
          className={classNames("px-5 py-3.5 text-[12px] font-semibold", tone === "danger" && "text-danger-ink")}
        >
          {title}
        </h2>
      )}
      <Card
        as="section"
        padding="none"
        aria-labelledby={title ? titleId : undefined}
        className={classNames("overflow-hidden rounded-3xl", tone === "danger" && "border-danger-line")}
      >
        <dl className="divide-y divide-line">{children}</dl>
      </Card>
    </div>
  );
};

SettingsSection.displayName = "SettingsSection";

export const SettingsRow: React.FC<{ label: string; description?: string; children: ReactNode }> = ({
  label,
  description,
  children,
}) => (
  <div className="flex min-h-12 flex-wrap items-center justify-between gap-x-4 gap-y-2 py-2.5 pr-2.5 pl-5 text-[12px]">
    <dt className="min-w-0 flex-1 text-body">
      {label}
      {description && <span className="mt-0.5 block text-[12px] text-subtle">{description}</span>}
    </dt>
    <dd className="flex h-7 w-full min-w-0 items-center justify-end gap-1 font-medium text-ink sm:w-56">{children}</dd>
  </div>
);

SettingsRow.displayName = "SettingsRow";

interface ISettingsTextRowProps {
  label: string;
  value: string;
  onSave: (value: string) => Promise<void> | void;
  mode?: "pencil" | "input";
  type?: "text" | "email";
  maxLength?: number;
  placeholder?: string;
}

export const SettingsTextRow: React.FC<ISettingsTextRowProps> = ({
  label,
  value,
  onSave,
  mode = "pencil",
  type = "text",
  maxLength = 200,
  placeholder,
}) => {
  const [editing, setEditing] = useState(false);
  const [saving, setSaving] = useState(false);

  async function commit(input: HTMLInputElement) {
    const next = input.value.trim();
    if ((!next && !placeholder) || next === value) {
      input.value = value;
      return setEditing(false);
    }
    if (!input.checkValidity()) return input.reportValidity();
    setSaving(true);
    await onSave(next);
    setSaving(false);
    setEditing(false);
  }

  function onKeyDown(event: KeyboardEvent<HTMLInputElement>) {
    if (event.key === "Enter") event.currentTarget.blur();
    if (event.key === "Escape") {
      event.currentTarget.value = value;
      setEditing(false);
    }
  }

  return (
    <SettingsRow label={label}>
      {mode === "input" || editing ? (
        <Input
          key={value}
          variant="card"
          type={type}
          aria-label={label}
          defaultValue={value}
          maxLength={maxLength}
          required={!placeholder}
          placeholder={placeholder}
          autoFocus={editing}
          disabled={saving}
          onKeyDown={onKeyDown}
          onBlur={(event) => void commit(event.currentTarget)}
        />
      ) : (
        <>
          <span className={classNames("truncate", !value && "font-normal text-faint")} title={value}>
            {value || placeholder}
          </span>
          <Button
            variant="ghost"
            size="icon-sm"
            className="size-7 shrink-0 text-subtle hover:text-ink"
            aria-label={`Edit ${label}`}
            iconLeft={<PencilIcon className="size-4" />}
            onClick={() => setEditing(true)}
          />
        </>
      )}
    </SettingsRow>
  );
};

SettingsTextRow.displayName = "SettingsTextRow";
