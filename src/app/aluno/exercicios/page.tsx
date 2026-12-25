import { Dumbbell } from "lucide-react";
import { requireRole } from "@/lib/supabase/server";
import { EmptyState, PageHeader, Ring } from "@/components/ui";
import { weekProgress, type HomeExercise } from "@/lib/exercises";
import { ExerciseCard } from "./exercise-card";

export default async function Exercicios() {
  const { sb } = await requireRole("student");
  const { data, error } = await sb.rpc("my_home_exercises");
  const list = (data ?? []) as HomeExercise[], p = weekProgress(list), left = p.goal - p.done;
  return (
    <div className="space-y-6">
      <PageHeader eyebrow="Preparados pela Sara" title="Exercícios para casa" />
      {error ? <p role="alert" className="card text-sm text-muted">Não foi possível abrir seus exercícios agora. Tente novamente.</p>
        : list.length === 0 ? <EmptyState icon={<Dumbbell />} title="Nenhum exercício por enquanto">Quando a Sara preparar um plano para você, ele aparece aqui.</EmptyState> : (
          <>
            <section className="card-hero flex items-center gap-6" aria-label="Sua semana">
              <Ring light value={p.value} size={108} stroke={7}><span className="block font-serif text-4xl leading-none">{p.done}</span><span className="text-xs text-white/75">de {p.goal}</span></Ring>
              <div className="min-w-0"><p className="text-[.7rem] font-semibold uppercase tracking-[.2em] text-[#f0dca9]">Sua semana</p><p className="mt-2 font-serif text-2xl leading-tight">{left <= 0 ? "Semana completa!" : p.done === 0 ? "Vamos começar?" : left === 1 ? "Falta só um" : `Faltam ${left}`}</p><p className="mt-1 text-sm text-white/80">{left <= 0 ? "Você fez tudo o que foi combinado." : "De segunda a domingo, no seu tempo."}</p></div>
            </section>
            <ul className="grid gap-5">{list.map((x) => <li key={x.id}><ExerciseCard x={x} /></li>)}</ul>
            <p className="px-2 text-center text-sm text-muted">Se sentir dor, pare o exercício e avise a Sara.</p>
          </>)}
    </div>
  );
}
