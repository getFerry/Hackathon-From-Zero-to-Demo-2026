import { FolderIcon, FolderOpenIcon } from "lucide-react";
import { useLocation } from "react-router";
import { authClient } from "../auth/auth-client";
import { ProjectSwitcher } from "./ProjectSwitcher";
import { SidebarNavButton } from "./SidebarNavButton";
import { UserMenu } from "./UserMenu";

const SIDEBAR_WIDTH = 256;

export function HomeSidebar() {
  const { data } = authClient.useSession();
  const { pathname } = useLocation();
  return (
    <nav
      aria-label="Main"
      style={{ "--sidebar-width": `${SIDEBAR_WIDTH}px` } as React.CSSProperties}
      className="flex h-full items-center justify-between gap-4 border-b border-edge bg-surface px-4 py-2.5 md:w-(--sidebar-width) md:shrink-0 md:flex-col md:items-stretch md:justify-start md:gap-2 md:border-b-0 md:bg-transparent md:p-0 md:pr-2"
    >
      <div className="hidden md:block md:px-2">
        <ProjectSwitcher />
      </div>
      <div className="hidden min-h-0 flex-1 flex-col gap-0.5 overflow-y-auto md:flex md:p-2">
        <SidebarNavButton
          href="/projects"
          label="Projects"
          icon={FolderIcon}
          currentIcon={FolderOpenIcon}
          current={pathname.startsWith("/projects")}
        />
      </div>
      <div className="flex items-center gap-2 md:flex-col md:items-stretch md:px-2">
        {data && <UserMenu name={data.user.name} email={data.user.email} image={data.user.image} />}
      </div>
    </nav>
  );
}
