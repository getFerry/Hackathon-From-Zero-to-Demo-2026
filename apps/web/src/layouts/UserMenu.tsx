import { LogOutIcon, SettingsIcon } from "lucide-react";
import { useTransition } from "react";
import { Link, useNavigate } from "react-router";
import Avatar from "@app/ui/components/avatar/Avatar";
import { DropdownMenu, DropdownMenuItem, DropdownMenuSeparator } from "@app/ui/components/dropdown-menu/DropdownMenu";
import { Spinner } from "@app/ui/components/spinner/Spinner";
import { firstName } from "@app/ui/labels";
import { authClient } from "../auth/auth-client";

/** The signed-in user at the foot of the sidebar; opens to settings and sign-out. */
export function UserMenu({ name, email, image }: { name: string; email: string; image?: string | null }) {
  const navigate = useNavigate();
  const [pending, startTransition] = useTransition();

  function signOut() {
    startTransition(async () => {
      await authClient.signOut();
      navigate("/login?reason=signed-out");
    });
  }

  return (
    <DropdownMenu
      trigger={
        <button className="flex h-8 w-full cursor-pointer items-center gap-2 rounded-full pr-2.5 pl-1 text-left hover:bg-surface-hover">
          <Avatar name={name} email={email} image={image} size="sm" />
          <span className="hidden min-w-0 flex-col md:flex">
            <span className="truncate text-[12px] font-medium">Welcome, {firstName(name) || email}</span>
          </span>
        </button>
      }
      side="top"
      align="start"
      className="t-dropdown rounded-2xl"
    >
      <Avatar name={name} email={email} image={image} details className="p-2.5" />
      <DropdownMenuSeparator />
      <DropdownMenuItem asChild>
        <Link to="/settings/account">
          <SettingsIcon className="size-[15px] text-muted" />
          Settings
        </Link>
      </DropdownMenuItem>
      <DropdownMenuItem
        disabled={pending}
        onSelect={(event) => {
          event.preventDefault();
          signOut();
        }}
      >
        {pending ? <Spinner /> : <LogOutIcon className="size-[15px] text-muted" />}
        {pending ? "Signing out…" : "Sign out"}
      </DropdownMenuItem>
    </DropdownMenu>
  );
}
