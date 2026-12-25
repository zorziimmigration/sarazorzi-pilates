"use client";
import { useState, useTransition } from "react";
import { ChevronRight, Dumbbell, Plus, Search } from "lucide-react";
import { ExerciseThumb } from "@/components/exercise-video";
import { EmptyState, PageHeader, Pill } from "@/components/ui";
import { type Exercise } from "@/lib/exercises";
import { useBackStep, useKept } from "@/lib/nav-memory";
import { archiveExercise } from "./actions";
import { ExerciseForm } from "./exercise-form";

export const plain = (s: string) => s.normalize("NFD").replace(/[\u0300-\u036f]/g, "").toLowerCase();
export function LibraryView({ list, used }: { list: Exercise[]; used: Record<string, number> }) {
  const [edit, setEdit] = useState<string | "new" | null>(null);
  const [q, setQ] = useKept("busca", "");
  const [busy, start] = useTransition();
  useBackStep(edit ? () => setEdit(null) : null);
  if (edit) {
    const e = list.find((x) => x.id === edit) ?? null;
    return (
      <div className="space-y-4">
        <ExerciseForm e={e} onClose={() => setEdit(null)} />
        {e && <button type="button" disabled={busy} className="btn w-full text-muted" onClick={() => start(async () => { await archiveExercise(e.id, !e.active); setEdit(null); })}>{e.active ? "Arquivar exercício" : "Devolver à biblioteca"}</button>}
        {e?.active && <p className="px-2 text-center text-sm text-muted">Arquivado, ele sai das novas escolhas e continua no plano de quem já o recebeu.</p>}
      </div>
    );
  }
  const found = list.filter((e) => plain(`${e.title} ${e.area ?? ""}`).includes(plain(q.trim())));
  const on = found.filter((e) => e.active), off = found.filter((e) => !e.active);
  const row = (e: Exercise) => (
    <li key={e.id}><button type="button" onClick={() => setEdit(e.id)} className={`flex min-h-20 w-full items-center gap-4 px-5 py-3.5 text-left transition active:bg-brand-soft/70 ${e.active ? "" : "opacity-60"}`}>
      <ExerciseThumb poster={e.poster_path} />
      <span className="min-w-0 flex-1"><span className="block font-medium leading-snug">{e.title}</span><span className="block text-sm text-muted">{[e.area, used[e.id] ? `${used[e.id]} ${used[e.id] === 1 ? "aluno" : "alunos"}` : "Sem alunos"].filter(Boolean).join(" · ")}</span>{!e.video_path && <span className="mt-1.5 block"><Pill tone="gold">Sem vídeo</Pill></span>}</span>
      <ChevronRight size={18} className="shrink-0 text-muted/60" aria-hidden />
    </button></li>
  );
  return (
    <div className="space-y-6">
      <PageHeader title="Exercícios para casa" sub="Sua biblioteca de vídeos." action={list.length > 0 ? <button type="button" className="btn-primary" onClick={() => setEdit("new")}><Plus size={18} aria-hidden /> Novo</button> : undefined} />
      {list.length === 0 ? (
        <EmptyState icon={<Dumbbell />} title="Grave o primeiro exercício">
          <p>Um vídeo curto, do seu jeito. Depois, monte o plano na página de cada aluno, na aba Exercícios.</p>
          <button type="button" className="btn-primary mt-5" onClick={() => setEdit("new")}><Plus size={18} aria-hidden /> Novo exercício</button>
        </EmptyState>
      ) : (
        <>
          {list.length > 6 && <div className="relative"><Search size={18} className="pointer-events-none absolute left-4 top-1/2 -translate-y-1/2 text-muted" aria-hidden /><input type="search" className="input pl-11" placeholder="Buscar exercício" aria-label="Buscar exercício" value={q} onChange={(e) => setQ(e.target.value)} /></div>}
          {on.length > 0 ? <ul className="card divide-y divide-line p-0">{on.map(row)}</ul> : <p className="card text-sm text-muted">Nenhum exercício encontrado.</p>}
          {off.length > 0 && <details className="card sz-details p-0"><summary className="px-5 py-3 font-medium">Arquivados ({off.length})</summary><ul className="divide-y divide-line border-t border-line">{off.map(row)}</ul></details>}
        </>
      )}
    </div>
  );
}
