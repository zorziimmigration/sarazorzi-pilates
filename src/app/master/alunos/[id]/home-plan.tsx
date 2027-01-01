"use client";
import { useState, useTransition } from "react";
import Link from "next/link";
import { ChevronRight, Dumbbell, Plus } from "lucide-react";
import { ActionForm, Submit, type ActionResult } from "@/components/action-form";
import { ExerciseThumb, ExerciseVideo } from "@/components/exercise-video";
import { EmptyState, Pill, SectionTitle } from "@/components/ui";
import { doseText, FELT, weekText, type Dose, type Exercise, type Felt } from "@/lib/exercises";
import { listDate } from "@/lib/format";
import { useBackStep } from "@/lib/nav-memory";
import { plain } from "../../exercicios/library-view";
import { assignExercise, retireExercise } from "../../exercicios/actions";

export type PlanItem = Dose & { id: string; note: string | null; exercise: Exercise; week: number; month: number; last: { on: string; felt: Felt | null } | null };

/** Plano de exercícios do aluno, montado pela Sara, com o que ele registrou. */
export function HomePlan({ clientId, first, items, library }: { clientId: string; first: string; items: PlanItem[]; library: Exercise[] }) {
  const [open, setOpen] = useState<Exercise | "pick" | null>(null);
  const [q, setQ] = useState("");
  const [busy, start] = useTransition();
  const item = open && open !== "pick" ? items.find((i) => i.exercise.id === open.id) : undefined;
  useBackStep(open ? () => setOpen(open !== "pick" && !item ? "pick" : null) : null);

  if (open === "pick") {
    const free = library.filter((e) => !items.some((i) => i.exercise.id === e.id)), found = free.filter((e) => plain(`${e.title} ${e.area ?? ""}`).includes(plain(q.trim())));
    return (
      <section className="space-y-4">
        <SectionTitle>Escolha o exercício</SectionTitle>
        {free.length > 6 && <input type="search" className="input" placeholder="Buscar exercício" aria-label="Buscar exercício" value={q} onChange={(e) => setQ(e.target.value)} />}
        {found.length === 0 ? <p className="card text-sm text-muted">{free.length ? "Nenhum exercício encontrado." : "Todos os exercícios da biblioteca já estão no plano."}</p> : (
          <ul className="card divide-y divide-line p-0">{found.map((e) => (
            <li key={e.id}><button type="button" onClick={() => setOpen(e)} className="flex min-h-20 w-full items-center gap-4 px-5 py-3.5 text-left transition active:bg-brand-soft/70"><ExerciseThumb poster={e.poster_path} /><span className="min-w-0 flex-1"><span className="block font-medium leading-snug">{e.title}</span>{e.area && <span className="block text-sm text-muted">{e.area}</span>}{!e.video_path && <span className="mt-1.5 block"><Pill tone="gold">Sem vídeo</Pill></span>}</span><ChevronRight size={18} className="shrink-0 text-muted/60" aria-hidden /></button></li>))}</ul>)}
        <Link href="/master/exercicios" className="btn-soft w-full">Gravar um exercício novo</Link>
      </section>
    );
  }
  if (open) {
    const save = async (p: ActionResult, fd: FormData) => { const r = await assignExercise(p, fd); if (r?.ok) setOpen(null); return r; };
    const n = (l: string, name: string, v: number | null | undefined, max: number) => <div><label className="label" htmlFor={name}>{l}</label><input id={name} name={name} type="number" inputMode="numeric" min={1} max={max} className="input px-3" defaultValue={v ?? ""} /></div>;
    return (
      <section className="space-y-4">
        <SectionTitle>{open.title}</SectionTitle>
        <div className="grid gap-5 lg:grid-cols-2 lg:items-start">
          {open.video_path && <ExerciseVideo src={open.video_path} poster={open.poster_path} title={open.title} seconds={open.video_s} ratio={open.video_ratio} />}
          <ActionForm action={save} className="card space-y-4">
            <input type="hidden" name="client" value={clientId} /><input type="hidden" name="exercise" value={open.id} />
            <div className="grid grid-cols-3 items-end gap-3">{n("Séries", "sets", item?.sets, 20)}{n("Repetições", "reps", item?.reps, 200)}{n("Segurar (s)", "hold", item?.hold_s, 600)}</div>
            <fieldset><legend className="label">Vezes por semana</legend><div className="grid grid-cols-7 gap-1.5">{[1, 2, 3, 4, 5, 6, 7].map((d) => <label key={d} className="cursor-pointer"><input type="radio" name="per_week" value={d} defaultChecked={(item?.per_week ?? 3) === d} className="peer sr-only" /><span className="grid h-12 place-items-center rounded-2xl bg-brand-soft font-medium text-brand-deep transition peer-checked:bg-brand peer-checked:text-white peer-focus-visible:outline-2 peer-focus-visible:outline-offset-2 peer-focus-visible:outline-brand">{d}</span></label>)}</div></fieldset>
            <div><label className="label" htmlFor="note">Recado para {first} (opcional)</label><textarea id="note" name="note" rows={3} maxLength={500} className="input h-auto py-3" defaultValue={item?.note ?? ""} /></div>
            <Submit>{item ? "Salvar" : "Colocar no plano"}</Submit>
            {item && <button type="button" disabled={busy} className="btn w-full text-danger" onClick={() => start(async () => { await retireExercise(item.id); setOpen(null); })}>{busy ? "Retirando…" : "Retirar do plano"}</button>}
          </ActionForm>
        </div>
      </section>
    );
  }
  if (items.length === 0) return (
    <EmptyState icon={<Dumbbell />} title="Nenhum exercício para casa">
      {library.length ? <><p>Escolha da sua biblioteca. {first} recebe um aviso no app.</p><button type="button" className="btn-primary mt-5" onClick={() => setOpen("pick")}><Plus size={18} aria-hidden /> Montar plano</button></>
        : <><p>Primeiro, grave um exercício na sua biblioteca.</p><Link href="/master/exercicios" className="btn-primary mt-5">Abrir biblioteca</Link></>}
    </EmptyState>
  );
  return (
    <section>
      <SectionTitle icon={<Dumbbell />} action={<button type="button" className="btn-primary" onClick={() => setOpen("pick")}><Plus size={18} aria-hidden /> Incluir</button>}>Plano para casa</SectionTitle>
      <ul className="card divide-y divide-line p-0">{items.map((i) => (
        <li key={i.id}><button type="button" onClick={() => setOpen(i.exercise)} className="flex w-full items-start gap-4 px-5 py-4 text-left transition active:bg-brand-soft/70">
          <ExerciseThumb poster={i.exercise.poster_path} className="size-16" />
          <span className="min-w-0 flex-1">
            <span className="block font-medium leading-snug">{i.exercise.title}</span>
            <span className="block text-sm text-muted">{[doseText(i), weekText(i.per_week)].filter(Boolean).join(" · ")}</span>
            <span className="mt-2 flex flex-wrap gap-1.5"><Pill tone={i.week >= i.per_week ? "ok" : "brand"}>{Math.min(i.week, i.per_week)} de {i.per_week} nesta semana</Pill>{i.last?.felt && <Pill tone={FELT[i.last.felt].tone}>{FELT[i.last.felt].label}</Pill>}</span>
            <span className="mt-2 block text-xs text-muted">{i.last ? `Última vez: ${listDate(i.last.on)} · ${i.month} ${i.month === 1 ? "vez" : "vezes"} em 30 dias` : "Ainda não marcou nenhuma vez"}</span>
          </span>
          <ChevronRight size={18} className="mt-1 shrink-0 text-muted/60" aria-hidden />
        </button></li>))}</ul>
      <p className="mt-3 px-2 text-sm text-muted">Quem marca é o próprio aluno. Se ele disser que sentiu dor, você recebe um aviso.</p>
    </section>
  );
}
