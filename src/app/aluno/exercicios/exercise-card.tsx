"use client";
import { useOptimistic, useState, useTransition } from "react";
import { Check, Quote } from "lucide-react";
import { ExerciseVideo } from "@/components/exercise-video";
import { Pill } from "@/components/ui";
import { doseText, FELT, weekText, type Felt, type HomeExercise } from "@/lib/exercises";
import { logExercise } from "./actions";

export function ExerciseCard({ x }: { x: HomeExercise }) {
  const [state, show] = useOptimistic({ today: x.today, felt: x.felt, week: x.week });
  const [busy, start] = useTransition();
  const [err, setErr] = useState(false);
  const mark = (today: boolean, felt: Felt | null) => start(async () => {
    show({ today, felt, week: x.week + Number(today) - Number(x.today) });
    setErr(!(await logExercise(x.id, today, felt).catch(() => false)));
  });
  const dose = doseText(x);
  return (
    <article className="card space-y-4">
      <ExerciseVideo src={x.video} poster={x.poster} title={x.title} seconds={x.video_s} ratio={x.ratio} />
      <div className="flex items-start justify-between gap-3">
        <div className="min-w-0"><h2 className="font-serif text-2xl leading-tight">{x.title}</h2>{dose && <p className="mt-1 font-medium text-brand-deep">{dose}</p>}<p className="text-sm text-muted">{weekText(x.per_week)}</p></div>
        {x.area && <Pill tone="brand">{x.area}</Pill>}
      </div>
      {x.note && <p className="flex gap-3 rounded-2xl bg-gold-soft p-4 ring-1 ring-inset ring-gold/35"><Quote size={17} className="mt-1 shrink-0 text-gold" aria-hidden /><span className="min-w-0 whitespace-pre-line">{x.note}</span></p>}
      {x.instructions && <details className="sz-details border-t border-line pt-1" open={!x.video}><summary className="font-medium">Como fazer</summary><p className="whitespace-pre-line pb-2 leading-relaxed">{x.instructions}</p></details>}
      <div className="flex items-center gap-2 border-t border-line pt-4" role="img" aria-label={`${state.week} de ${x.per_week} nesta semana`}>
        {Array.from({ length: x.per_week }, (_, i) => <span key={i} className={`h-2 flex-1 rounded-full ${i < state.week ? "bg-gradient-to-r from-[#c9a352] to-[#ecd59b]" : "bg-line"}`} />)}
        <span className="ml-1 whitespace-nowrap text-sm text-muted">{state.week} de {x.per_week}</span>
      </div>
      {!state.today ? <button type="button" disabled={busy} className="btn-primary h-14 w-full text-base" onClick={() => mark(true, null)}><Check size={20} aria-hidden /> Fiz hoje</button> : (
        <div className="rounded-2xl bg-ok/8 p-4">
          <div className="flex items-center justify-between gap-3"><p role="status" className="flex items-center gap-2 font-medium text-ok"><Check size={19} aria-hidden /> Feito hoje</p><button type="button" disabled={busy} className="-my-2 -mr-2 min-h-11 px-2 text-sm text-muted underline" onClick={() => mark(false, null)}>Desfazer</button></div>
          <p className="mb-2 mt-3 text-sm text-muted" id={`f-${x.id}`}>Como foi?</p>
          <div role="group" aria-labelledby={`f-${x.id}`} className="grid grid-cols-3 gap-2">{(Object.keys(FELT) as Felt[]).map((f) => <button key={f} type="button" disabled={busy} aria-pressed={state.felt === f} onClick={() => mark(true, state.felt === f ? null : f)} className="min-h-12 rounded-2xl border border-line bg-card px-1 text-sm font-medium leading-tight transition active:scale-[.98] aria-pressed:border-brand aria-pressed:bg-brand aria-pressed:text-white">{FELT[f].label}</button>)}</div>
          {state.felt === "dor" && <p className="mt-3 text-sm">Pare este exercício por enquanto. A Sara recebeu um aviso no app.</p>}
        </div>)}
      {err && <p role="alert" className="text-sm text-danger">Não foi possível salvar. Confira a conexão e tente de novo.</p>}
    </article>
  );
}
