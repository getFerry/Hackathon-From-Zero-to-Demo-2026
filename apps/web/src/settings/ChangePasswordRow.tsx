import { useState } from "react";
import { Button } from "@app/ui/components/button/Button";
import { Dialog, DialogContent, DialogTitle, DialogTrigger } from "@app/ui/components/dialog/Dialog";
import { SettingsRow } from "@app/ui/components/settings/SettingsSection";
import { ResetPasswordForm } from "../auth/ResetPasswordForm";

export function ChangePasswordRow({ email }: { email: string }) {
  const [open, setOpen] = useState(false);
  return (
    <SettingsRow label="Password">
      <Dialog open={open} onOpenChange={setOpen}>
        <DialogTrigger asChild>
          <Button variant="secondary" size="sm">
            Change password
          </Button>
        </DialogTrigger>
        <DialogContent size="sm" className="px-6 pt-5.5 pb-5">
          <DialogTitle className="sr-only">Change password</DialogTitle>
          <ResetPasswordForm account={email} onDone={() => setOpen(false)} onCancel={() => setOpen(false)} />
        </DialogContent>
      </Dialog>
    </SettingsRow>
  );
}
