import Link from "next/link";
import { ShieldAlert } from "lucide-react";

/** Alerta antes da aula, a partir do que o aluno declarou. */
export function RiskAlert({ risks, href }: { risks: string[]; href?: string }) {
  if (!risks.length) return null;
  return (
    <section className="rounded-3xl border border-danger/45 bg-[#fdf3f1] p-5 break-inside-avoid" aria-label="Atenção antes da aula">
      <h2 className="flex items-center gap-2.5 font-serif text-xl text-danger"><ShieldAlert size={21} aria-hidden /> Atenção antes da aula</h2>
      <ul className="mt-2 space-y-1">{risks.map((r) => <li key={r} className="flex gap-2.5 leading-snug"><span className="mt-2 size-1.5 shrink-0 rounded-full bg-danger" aria-hidden />{r}</li>)}</ul>
      {href && <Link href={href} className="mt-1 inline-flex min-h-11 items-center text-sm font-medium text-brand print:hidden">Ver a anamnese</Link>}
    </section>
  );
}
