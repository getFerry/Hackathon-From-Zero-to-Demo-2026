import { ArrowLeftIcon, SlidersHorizontalIcon, UserIcon } from "lucide-react";
import { Link, useLocation, useParams } from "react-router";
import { BaseButton } from "@app/ui/components/button/BaseButton";
import { NavSection } from "@app/ui/components/sidebar/NavSection";
import { useProject } from "../projects/queries";
import { ProjectSwitcher } from "./ProjectSwitcher";
import { SidebarNavButton } from "./SidebarNavButton";

export function SettingsSidebar() {
  const { pathname } = useLocation();
  const { id } = useParams();
  const { data: project } = useProject(id ?? "");
  const general = `/projects/${id}/settings`;
  // inside a project, Account stays under it so the project section does not disappear
  const account = id ? `${general}/account` : "/settings/account";
  return (
    <nav aria-label="Settings" className="hidden h-full w-64 shrink-0 flex-col gap-5.5 p-2 pr-4 md:flex">
      <BaseButton asChild variant="ghost" size="sm" iconLeft={<ArrowLeftIcon />} className="w-fit">
        <Link to={id ? `/projects/${id}` : "/projects"}>{project?.name ?? "Projects"}</Link>
      </BaseButton>
      <NavSection title="Personal">
        <SidebarNavButton
          href={account}
          label="Account"
          icon={UserIcon}
          current={pathname === account}
        />
      </NavSection>
      {id && (
        <NavSection title="Project">
          <div className="pb-1.5">
            <ProjectSwitcher settings />
          </div>
          <SidebarNavButton href={general} label="General" icon={SlidersHorizontalIcon} current={pathname === general} />
        </NavSection>
      )}
    </nav>
  );
}
