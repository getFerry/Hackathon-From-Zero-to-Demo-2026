import { useState } from "react";
import { Button } from "./components/Button";
import { Stepper } from "./components/Stepper";
import type { UploadInfo } from "./model";
import { MappingPage } from "./pages/MappingPage";
import { ResultsPage } from "./pages/ResultsPage";
import { UploadPage } from "./pages/UploadPage";

type Step =
  | { name: "upload" }
  | { name: "mapping"; old: UploadInfo; bc: UploadInfo }
  | { name: "results"; runId: string };

export function App() {
  const [step, setStep] = useState<Step>({ name: "upload" });
  return (
    <div className="mx-auto flex max-w-6xl flex-col gap-6 px-6 py-6">
      <header className="flex flex-wrap items-center justify-between gap-4">
        <h1 className="text-lg font-semibold">Artikelmatching</h1>
        <Stepper current={step.name} />
        {step.name === "results" && <Button onClick={() => setStep({ name: "upload" })}>Nieuwe run</Button>}
      </header>
      {step.name === "upload" && (
        <UploadPage onContinue={(old, bc) => setStep({ name: "mapping", old, bc })} />
      )}
      {step.name === "mapping" && (
        <MappingPage old={step.old} bc={step.bc} onBack={() => setStep({ name: "upload" })}
          onStarted={(runId) => setStep({ name: "results", runId })} />
      )}
      {step.name === "results" && <ResultsPage runId={step.runId} />}
    </div>
  );
}
