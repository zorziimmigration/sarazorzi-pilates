"use client";
import { useState } from "react";

const TABS = [["resumo", "Resumo"], ["ano", "Ano"], ["gestao", "Gestão"], ["lancar", "Lançar"]] as const;
type Id = (typeof TABS)[number][0];

/** Divide o financeiro em quatro áreas para não virar uma página sem fim. O conteúdo vem pronto do servidor. */
export function FinanceTabs(panels: Record<Id, React.ReactNode>) {
  const [t, setT] = useState<Id>("resumo");
  return (
    <div className="space-y-5">
      <div role="tablist" aria-label="Áreas do financeiro" className="seg">
        {TABS.map(([id, l]) => <button key={id} type="button" role="tab" id={`tab-${id}`} aria-controls={`painel-${id}`} aria-selected={t === id} onClick={() => setT(id)} className="seg-item">{l}</button>)}
      </div>
      {TABS.map(([id]) => <div key={id} role="tabpanel" id={`painel-${id}`} aria-labelledby={`tab-${id}`} hidden={t !== id}>{panels[id]}</div>)}
    </div>
  );
}
