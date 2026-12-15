"use client";
import { useState } from "react";

export function FichaTabs({ ficha, intake, badge }: { ficha: React.ReactNode; intake: React.ReactNode; badge?: boolean }) {
  const [t, setT] = useState<"ficha" | "intake">("ficha");
  const tab = (id: typeof t, l: React.ReactNode) => (
    <button role="tab" aria-selected={t === id} onClick={() => setT(id)}
      className={`flex-1 h-10 rounded-lg text-sm font-medium transition ${t === id ? "bg-card shadow-sm text-ink" : "text-muted"}`}>{l}</button>
  );
  return (
    <div className="space-y-4">
      <div role="tablist" className="flex gap-1 p-1 rounded-xl bg-brand-soft print:hidden">
        {tab("ficha", "Ficha clínica")}
        {tab("intake", <>Anamnese Fisioterapêutica{badge && <span className="ml-1 inline-block size-2 rounded-full bg-accent align-middle" aria-label="nova" />}</>)}
      </div>
      <div hidden={t !== "ficha"}>{ficha}</div>
      <div hidden={t !== "intake"}>{intake}</div>
    </div>
  );
}
