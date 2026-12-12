import { useEffect, useState } from "react";
import { healthDto, type HealthDto } from "@app/dto";

export function Health() {
  const [health, setHealth] = useState<HealthDto>();
  useEffect(() => {
    fetch(`${import.meta.env.VITE_API_URL}/health`)
      .then((r) => r.json())
      .then((j) => setHealth(healthDto.parse(j)));
  }, []);
  return (
    <section className="flex flex-col items-start gap-4">
      <pre className="font-mono text-sm text-ink">
        {JSON.stringify(health ?? "loading…", null, 2)}
      </pre>
    </section>
  );
}
