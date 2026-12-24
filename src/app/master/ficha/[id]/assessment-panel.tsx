"use client";
import Link from "next/link";
import { useState } from "react";
import { ClipboardPlus, Stethoscope } from "lucide-react";
import { AssessmentSummary } from "@/components/assessment-summary";
import { SignatureView } from "@/components/signature-view";
import { shortDate } from "@/lib/format";
import { dateTimeBR } from "@/lib/studio";
import type { Assessment } from "@/lib/assessment";

/** Avaliações assinadas da Sara, da mais nova para a mais antiga. */
export function AssessmentPanel({ clientId, list, children }: { clientId: string; list: Assessment[]; children?: React.ReactNode }) {
  const signed = list.filter((x) => x.status === "signed"), draft = list.some((x) => x.status === "draft");
  const [sel, setSel] = useState(signed[0]?.id);
  const it = signed.find((x) => x.id === sel), first = signed[signed.length - 1];
  return (
    <section className="space-y-4">
      <h2 className="flex items-center gap-2.5 font-serif text-2xl"><Stethoscope size={20} className="text-accent" aria-hidden /> Avaliação da Sara</h2>
      <Link href={`/master/ficha/${clientId}/avaliacao`} className={`${signed.length && !draft ? "btn-soft" : "btn-primary"} h-14 w-full text-base print:hidden`}><ClipboardPlus size={19} aria-hidden /> {draft ? "Continuar avaliação" : signed.length ? "Nova avaliação" : "Começar avaliação"}</Link>
      {!signed.length && !children && <p className="text-sm text-muted">Um passo por vez e quase tudo por toque. Salva sozinha, você pode parar e voltar.</p>}
      {signed.length > 1 && <div className="flex gap-2 overflow-x-auto pb-1 print:hidden" aria-label="Avaliações anteriores">
        {signed.map((x) => <button key={x.id} type="button" aria-pressed={x.id === sel} onClick={() => setSel(x.id)} className={`h-11 shrink-0 rounded-full border px-4 text-sm ${x.id === sel ? "border-brand bg-brand text-brand-ink" : "border-line bg-card"}`}>{shortDate(x.evaluated_on)}{x === first ? ", primeira" : ""}</button>)}
      </div>}
      {it ? <>
        <AssessmentSummary d={it.data} first={it !== first ? { on: first.evaluated_on, data: first.data } : null} />
        <section className="card space-y-3 break-inside-avoid">
          <SignatureView path={it.signature!} name={it.signer_name!} guardian={false} />
          <p className="text-center text-sm text-muted">CREFITO {it.crefito}<br />Avaliação de {shortDate(it.evaluated_on)}, assinada em {dateTimeBR(it.signed_at!)}</p>
        </section>
      </> : children}
    </section>
  );
}
