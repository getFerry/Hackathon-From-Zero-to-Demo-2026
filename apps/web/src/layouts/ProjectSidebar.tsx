import { DownloadIcon, LayoutGridIcon, ListChecksIcon, TableIcon, UploadIcon, type LucideIcon } from "lucide-react";
import { useLocation, useParams } from "react-router";
import { NavSection } from "@app/ui/components/sidebar/NavSection";
import { authClient } from "../auth/auth-client";
import { ProjectSwitcher } from "./ProjectSwitcher";
import { SidebarNavButton } from "./SidebarNavButton";
import { UserMenu } from "./UserMenu";

const SIDEBAR_WIDTH = 256;

const WORKFLOW: { path: string; label: string; icon: LucideIcon }[] = [
  { path: "upload", label: "Upload", icon: UploadIcon },
  { path: "mapping", label: "Mapping", icon: TableIcon },
  { path: "review", label: "Review", icon: ListChecksIcon },
  { path: "export", label: "Export", icon: DownloadIcon },
];

export function ProjectSidebar() {
  const { data } = authClient.useSession();
  const { id = "" } = useParams();
  const { pathname } = useLocation();
  const base = `/projects/${id}`;
  return (
    <nav
      aria-label="Project"
      style={{ "--sidebar-width": `${SIDEBAR_WIDTH}px` } as React.CSSProperties}
      className="flex h-full items-center justify-between gap-4 border-b border-edge bg-surface px-4 py-2.5 md:w-(--sidebar-width) md:shrink-0 md:flex-col md:items-stretch md:justify-start md:gap-2 md:border-b-0 md:bg-transparent md:p-0 md:pr-2"
    >
      <div className="min-w-0 flex-1 md:flex-none">
        <ProjectSwitcher />
      </div>
      <div className="hidden min-h-0 flex-1 flex-col gap-5 overflow-y-auto md:flex md:p-2">
        <SidebarNavButton href={base} label="Overview" icon={LayoutGridIcon} current={pathname === base} />
        <NavSection title="Workflow">
          {WORKFLOW.map(({ path, label, icon }) => (
            <SidebarNavButton
              key={path}
              href={`${base}/${path}`}
              label={label}
              icon={icon}
              current={pathname === `${base}/${path}`}
            />
          ))}
        </NavSection>
      </div>
      <div className="flex items-center gap-2 md:flex-col md:items-stretch md:px-2">
        {data && <UserMenu name={data.user.name} email={data.user.email} image={data.user.image} />}
      </div>
    </nav>
  );
}
