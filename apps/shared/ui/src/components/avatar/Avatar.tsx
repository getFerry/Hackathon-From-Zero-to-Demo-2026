import { useState, type ReactNode } from "react";
import { hashIndex, initials } from "../../labels";
import classNames from "../../classnames";

const SIZE = {
  xs: { box: "size-5 text-[9px]", name: "text-[12px]", email: "text-[12px]", status: "size-2.5" },
  sm: { box: "size-6 text-[10px]", name: "text-[12px]", email: "text-[12px]", status: "size-3" },
  md: { box: "size-8 text-[12px]", name: "text-[12px]", email: "text-[12px]", status: "size-3.5" },
  lg: { box: "size-10 text-[13px]", name: "text-[13px]", email: "text-[12px]", status: "size-4" },
} as const;

const TONES = [
  "bg-sky-100 text-sky-800",
  "bg-emerald-100 text-emerald-800",
  "bg-amber-100 text-amber-800",
  "bg-rose-100 text-rose-800",
  "bg-violet-100 text-violet-800",
  "bg-teal-100 text-teal-800",
  "bg-orange-100 text-orange-800",
  "bg-indigo-100 text-indigo-800",
] as const;

export type AvatarSize = keyof typeof SIZE;

interface IAvatarProps {
  name: string;
  email?: string;
  image?: string | null;
  size?: AvatarSize;
  details?: boolean;
  status?: ReactNode;
  className?: string;
}

const Avatar: React.FC<IAvatarProps> = (props) => {
  const { name, email, image, size = "md", details = false, status, className } = props;
  const [broken, setBroken] = useState<string | null>(null);
  const style = SIZE[size];
  const seed = email || name;

  const avatar = (
    <span className="relative inline-flex shrink-0">
      <span
        aria-hidden="true"
        className={classNames(
          "flex items-center justify-center overflow-hidden rounded-full font-semibold",
          style.box,
          TONES[hashIndex(seed, TONES.length)],
        )}
      >
        {image && broken !== image ? (
          <img src={image} alt="" className="size-full object-cover" onError={() => setBroken(image)} />
        ) : (
          initials(name || email || "")
        )}
      </span>

      {status && (
        <span
          className={classNames(
            "absolute -right-0.5 -bottom-0.5 flex items-center justify-center rounded-full bg-white [&>svg]:size-[60%]",
            style.status,
          )}
        >
          {status}
        </span>
      )}
    </span>
  );

  if (!details) return <span className={classNames("inline-flex", className)}>{avatar}</span>;

  return (
    <span className={classNames("flex min-w-0 items-center gap-2.5", className)}>
      {avatar}
      <span className="flex min-w-0 flex-col">
        <span className={classNames("truncate font-medium text-ink", style.name)}>{name || email}</span>
        {email && name && <span className={classNames("truncate text-subtle", style.email)}>{email}</span>}
      </span>
    </span>
  );
};

Avatar.displayName = "Avatar";
export default Avatar;
