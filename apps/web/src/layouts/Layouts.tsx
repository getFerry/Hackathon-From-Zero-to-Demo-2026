import { Outlet } from "react-router";
import { AppShell } from "./AppShell";
import { HomeSidebar } from "./HomeSidebar";
import { SettingsSidebar } from "./SettingsSidebar";

export function HomeLayout() {
  return (
    <AppShell sidebar={<HomeSidebar />}>
      <Outlet />
    </AppShell>
  );
}

export function SettingsLayout() {
  return (
    <AppShell sidebar={<SettingsSidebar />}>
      <Outlet />
    </AppShell>
  );
}
