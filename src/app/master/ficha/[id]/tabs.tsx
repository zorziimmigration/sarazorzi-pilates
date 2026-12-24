"use client";
import { useKept } from "@/lib/nav-memory";

export function FichaTabs({ header, ficha, intake, badge, initial }: { header: React.ReactNode; initial: "ficha" | "intake"; ficha: React.ReactNode; intake: React.ReactNode; badge?: boolean }) {
  const [t, setT] = useKept<"ficha" | "intake">("aba", initial);
  const tab = (id: typeof t, l: React.ReactNode) => (
    <button type="button" role="tab" aria-selected={t === id} onClick={() => setT(id)}
      className="seg-item leading-tight">{l}</button>
  );
  return (
    <div className="space-y-6">
      {header}
      <div role="tablist" className="seg print:hidden">
        {tab("ficha", "Avaliação da Sara")}
        {tab("intake", <span>Anamnese do aluno{badge && <span className="ml-1 inline-block size-2 rounded-full bg-accent align-middle" role="img" aria-label="nova" />}</span>)}
      </div>
      <div hidden={t !== "ficha"}>{ficha}</div>
      <div hidden={t !== "intake"}>{intake}</div>
    </div>
  );
}
