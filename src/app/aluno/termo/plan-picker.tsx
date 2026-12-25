"use client";
import { useState } from "react";
import { useRouter } from "next/navigation";
import { ArrowRight, Check } from "lucide-react";
import { supabaseBrowser } from "@/lib/supabase/client";
import { scrollToTop } from "@/lib/page-scroll";
import { brl, friendlyError } from "@/lib/format";
import type { PlanOptions } from "@/lib/contract";

export function PlanPicker({ plans }: { plans: PlanOptions }) {
  const [pick, setPick] = useState<number | null | undefined>(plans.atual ? plans.atual.semanal : undefined);
  const [busy, setBusy] = useState(false);
  const [err, setErr] = useState<string | null>(null);
  const router = useRouter();
  const chosen = plans.opcoes.find((o) => o.semanal === pick);
  const submit = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!chosen || busy) return;
    setBusy(true); setErr(null);
    const { error } = await supabaseBrowser().rpc("choose_my_plan", { p_weekly: chosen.semanal, p_price: chosen.preco });
    if (error) { setErr(friendlyError(error.message)); setBusy(false); router.refresh(); return; }
    router.replace("/aluno/termo");
    router.refresh();
    scrollToTop("smooth");
  };
  return (
    <form onSubmit={submit} className="space-y-5">
      <fieldset className="space-y-3">
        <legend className="sr-only">Quantas aulas por semana?</legend>
        {plans.opcoes.map((o) => { const on = o === chosen; return (
          <label key={o.semanal ?? "combinado"} className={`card flex cursor-pointer items-center gap-4 transition has-focus-visible:outline-2 has-focus-visible:outline-brand ${on ? "ring-2 ring-brand" : ""}`}>
            <input type="radio" name="plano" className="sr-only" checked={on} onChange={() => setPick(o.semanal)} />
            <span className={`grid size-7 shrink-0 place-items-center rounded-full border transition ${on ? "border-brand bg-brand text-white" : "border-line"}`} aria-hidden>{on && <Check size={16} />}</span>
            <span className="min-w-0 flex-1">
              <span className="block font-serif text-2xl leading-tight">{o.semanal ? `${o.semanal}x por semana` : "Plano combinado"}</span>
              <span className="mt-1 flex flex-wrap items-baseline justify-between gap-x-3"><span className="text-muted">{o.semanal ? `${o.semanal * 4} aulas por mês` : "Aulas a combinar"}</span><span className="font-serif text-xl">{o.preco != null ? <>{brl(o.preco)}<span className="sr-only"> por mês</span></> : "A combinar"}</span></span>
              {o.combinado && <span className="mt-1 block text-sm font-medium text-brand">Combinado com a Sara</span>}
            </span>
          </label>); })}
      </fieldset>
      {err && <p role="alert" className="text-sm text-danger">{err}</p>}
      <button className="btn-primary h-14 w-full text-base" disabled={!chosen || busy}>{busy ? "Preparando…" : <>Continuar para o contrato <ArrowRight size={18} aria-hidden /></>}</button>
      <p className="text-sm text-muted">O contrato sai com o plano que você escolher. Dá para trocar até a hora de assinar.</p>
    </form>
  );
}
