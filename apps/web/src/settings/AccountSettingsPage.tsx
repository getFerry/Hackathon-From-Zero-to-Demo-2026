import { SETTINGS_PAGE, SettingsRow, SettingsSection, SettingsTextRow } from "@app/ui/components/settings/SettingsSection";
import { authClient } from "../auth/auth-client";
import { ChangePasswordRow } from "./ChangePasswordRow";
import {PageTitle} from "../components/layout/PageTitle";

export function AccountSettingsPage() {
  const { data } = authClient.useSession();
  if (!data) return null;
  const { user } = data;
  return (
    <main className={SETTINGS_PAGE}>
      <PageTitle title="Account" />
      <SettingsSection>
        <SettingsTextRow
          label="Name"
          value={user.name}
          maxLength={100}
          onSave={async (name) => {
            await authClient.updateUser({ name });
          }}
        />
        <SettingsRow label="Email">
          <span className="truncate" title={user.email}>
            {user.email}
          </span>
        </SettingsRow>
        <ChangePasswordRow email={user.email} />
      </SettingsSection>
    </main>
  );
}
