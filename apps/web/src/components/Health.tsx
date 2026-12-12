import { useEffect, useState } from "react";
import { Button } from "@app/ui/components/button/Button";
import { authClient } from "../auth/auth-client";
import { healthDto, type HealthDto } from "@app/dto";

export function Health() {
  const [health, setHealth] = useState<HealthDto>();
  useEffect(() => {
    fetch(`${import.meta.env.VITE_API_URL}/health`)
      .then((r) => r.json())
      .then((j) => setHealth(healthDto.parse(j)));
  }, []);
  return (
    <main className="flex flex-col items-start gap-4 p-6">
      <Button>Goedkeuren</Button>
      <Button variant="secondary" onClick={() => authClient.signOut()}>
        Uitloggen
      </Button>
      <pre className="font-mono text-sm text-ink">
        {JSON.stringify(health ?? "loading…", null, 2)}
      </pre>
    </main>
  );
}
