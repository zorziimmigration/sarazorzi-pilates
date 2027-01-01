import { HeartPulse } from "lucide-react";
import { capital, checkinText, strongPain, type Checkin } from "@/lib/checkin";
import { painColor } from "@/lib/intake";

/** Nota de dor em destaque, na mesma escala de cores da anamnese. */
export function PainDot({ pain }: { pain: number }) {
  return <span aria-hidden className="grid size-10 shrink-0 place-items-center rounded-full border-[3px] bg-card font-serif text-lg leading-none text-ink" style={{ borderColor: painColor(pain) }}>{pain}</span>;
}

/** O que o aluno contou antes da aula, na página dele. */
export function CheckinCard({ c, time }: { c: Checkin; time?: string }) {
  const strong = strongPain(c);
  return (
    <section className={`rounded-3xl border p-5 break-inside-avoid ${strong ? "border-danger/45 bg-[#fdf3f1]" : "border-gold/45 bg-gold-soft"}`} aria-label="Como o aluno chega hoje">
      <h2 className={`flex items-center gap-2.5 font-serif text-xl ${strong ? "text-danger" : ""}`}><HeartPulse size={21} className={strong ? "" : "text-accent"} aria-hidden /> Como chega hoje{time && <span className="ml-auto font-sans text-sm text-muted">aula às {time}</span>}</h2>
      <div className="mt-3 flex items-center gap-3.5"><PainDot pain={c.pain} /><p className="font-medium leading-snug">{capital(checkinText(c))}</p></div>
      {c.note && <p className="mt-3 border-t border-line pt-3 leading-snug">“{c.note}”</p>}
    </section>
  );
}
