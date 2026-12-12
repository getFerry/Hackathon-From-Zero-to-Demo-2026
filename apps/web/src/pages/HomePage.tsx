import { LighthouseIcon } from "lucide-react";
import EmptyFallback from "@app/ui/components/empty-fallback/EmptyFallback";
import { firstName } from "@app/ui/labels";
import { authClient } from "../auth/auth-client";

export function HomePage() {
  const { data } = authClient.useSession();
  const name = firstName(data?.user.name ?? "");
  return (
    <main className="flex flex-1 flex-col gap-7 px-5 py-6 md:px-10">
      <EmptyFallback
        icon={<LighthouseIcon />}
        title={name ? `Welcome, ${name}` : "Welcome"}
        description="Nothing here yet. Your workspace will show up on this page."
      />
    </main>
  );
}
