import { ArrowLeftIcon, UserIcon } from "lucide-react";
import { Link, useLocation } from "react-router";
import { BaseButton } from "@app/ui/components/button/BaseButton";
import { NavSection } from "@app/ui/components/sidebar/NavSection";
import { SidebarNavButton } from "./SidebarNavButton";

export function SettingsSidebar() {
  const { pathname } = useLocation();
  return (
    <nav aria-label="Settings" className="hidden h-full w-64 shrink-0 flex-col gap-5.5 p-2 pr-4 md:flex">
      <BaseButton asChild variant="ghost" size="sm" iconLeft={<ArrowLeftIcon />} className="w-fit">
        <Link to="/projects">Projects</Link>
      </BaseButton>
      <NavSection title="Personal">
        <SidebarNavButton
          href="/settings/account"
          label="Account"
          icon={UserIcon}
          current={pathname === "/settings/account"}
        />
      </NavSection>
    </nav>
  );
}
