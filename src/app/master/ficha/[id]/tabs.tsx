"use client";
import { useState } from "react";

export function FichaTabs({ ficha, intake, badge }: { ficha: React.ReactNode; intake: React.ReactNode; badge?: boolean }) {
  const [t, setT] = useState<"ficha" | "intake">("ficha");
  const tab = (id: typeof t, l: React.ReactNode) => (
    <button type="button" role="tab" aria-selected={t === id} onClick={() => setT(id)}
      className="seg-item leading-tight">{l}</button>
  );
  return (
    <div className="space-y-6">
      <div role="tablist" className="seg print:hidden">
        {tab("ficha", "Ficha clínica")}
        {tab("intake", <span>Anamnese Fisioterapêutica{badge && <span className="ml-1 inline-block size-2 rounded-full bg-accent align-middle" aria-label="nova" />}</span>)}
      </div>
      <div hidden={t !== "ficha"}>{ficha}</div>
      <div hidden={t !== "intake"}>{intake}</div>
    </div>
  );
}
