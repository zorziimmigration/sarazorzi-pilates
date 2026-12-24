import type { ReactNode } from "react";
import { BodyMap } from "@/components/body-map";
import { ACTIVITY, ALLERGIES, BETTER, DOCTOR, EFFORT, EXAMS, IMPLANTS, PELVIC, WORSE, CLEARANCE, CONDITIONS, SLEEP, SMOKER, WORK, DURATION, GOALS, HISTORY, HISTORY_ANSWER, SIDE_LABEL, SYMPTOMS, WHEN, label, painBand, painColor, regionLabel, type IntakeAnswers } from "@/lib/intake";

const list = (opts: readonly (readonly [string, string])[], v?: string[], other?: string) =>
  (v ?? []).map((x) => (x === "outros" && other ? `Outros: ${other}` : label(opts, x))).join(", ");

/** Respostas da anamnese do aluno, só leitura. Usada na ficha (Sara) e em "Minha anamnese" (aluno). */
export function IntakeAnswersView({ a, own = false }: { a: IntakeAnswers; own?: boolean }) {
  return (
    <>
      <section className="card space-y-3 break-inside-avoid">
        <h3 className="font-serif text-xl">Mapa corporal</h3>
        {a.no_pain ? <p className="text-sm">{own ? "Você" : "O aluno"} informou que <b>não sente dores</b>.</p> : <>
          <div className="max-w-sm mx-auto"><BodyMap regions={a.regions ?? []} /></div>
          <ul className="space-y-1.5">
            {(a.regions ?? []).map((r) => (
              <li key={r.id} className="flex items-center gap-2 text-sm">
                <span className="size-8 rounded-full grid place-items-center text-white text-xs font-bold shrink-0" style={{ background: painColor(r.intensity ?? 0) }}>{r.intensity ?? "?"}</span>
                <span><b>{r.id === "outra" ? `Outra: ${a.other_region ?? ""}` : regionLabel(r.id)}</b>{r.side ? ` · ${SIDE_LABEL[r.side]}` : ""} <span className="text-muted">· {typeof r.intensity === "number" ? painBand(r.intensity) : ""}</span></span>
              </li>
            ))}
          </ul>
        </>}
      </section>
      <Group title="Dores e sintomas">
        {a.no_pain ? <Q q="Sente alguma dor?">Não</Q> : <>
          <Q q="Quando sente dor?">{list(WHEN, a.when, a.when_other)}</Q>
          <Q q="Há quanto tempo?">{label(DURATION, a.duration)}</Q>
          <Q q="Sintomas">{list(SYMPTOMS, a.symptoms, a.symptoms_other)}</Q>
          <Q q="O que melhora">{list(BETTER, a.better, a.better_other)}</Q>
          <Q q="O que piora">{list(WORSE, a.worse, a.worse_other)}</Q>
        </>}
      </Group>
      <Group title="Saúde e hábitos">
        <Q q="Pode praticar atividade física?" tone={a.clearance && a.clearance !== "sim" ? "text-danger" : ""}>{a.clearance ? `${label(CLEARANCE, a.clearance)}${a.clearance_note ? `: ${a.clearance_note}` : ""}` : ""}</Q>
        <Q q="Sinais ao fazer esforço" tone={a.effort?.some((x) => x !== "nenhuma") ? "text-danger" : ""}>{list(EFFORT, a.effort)}</Q>
        <Q q="Condições de saúde">{list(CONDITIONS, a.conditions, a.conditions_other)}</Q>
        <Q q="Alergias" tone={a.allergies?.includes("latex") ? "text-danger" : ""}>{list(ALLERGIES, a.allergies, a.allergies_other)}</Q>
        <Q q="Prótese, pino, placa ou marca-passo" tone={a.implants?.includes("marca_passo") ? "text-danger" : ""}>{list(IMPLANTS, a.implants, a.implants_other)}</Q>
        <Q q="Perda de urina ou desconforto pélvico">{label(PELVIC, a.pelvic)}</Q>
        <Q q="Atividade física">{label(ACTIVITY, a.activity)}</Q>
        <Q q="Sono">{label(SLEEP, a.sleep)}</Q>
        <Q q="Cigarro">{label(SMOKER, a.smoker)}</Q>
        <Q q="No dia a dia e no trabalho">{label(WORK, a.work)}</Q>
      </Group>
      <Group title="Histórico de saúde">
        {HISTORY.map(([k, q]) => {
          const h = a.history?.[k];
          return <Q key={k} q={q} tone={h?.answer === "sim" ? "text-danger" : h?.answer === "prefiro" ? "text-warn" : ""}>{h?.answer ? `${HISTORY_ANSWER[h.answer]}${h.detail ? `: ${h.detail}` : ""}` : ""}</Q>;
        })}
      </Group>
      <Group title="Exames e médico">
        <Q q="Exames recentes">{list(EXAMS, a.exams, a.exams_other)}</Q>
        <Q q="Médico que acompanha">{a.doctor === "sim" ? a.doctor_name || "Sim" : label(DOCTOR, a.doctor)}</Q>
      </Group>
      <Group title="Objetivos"><Q q="O que espera do Pilates">{list(GOALS, a.goals, a.goals_other)}</Q></Group>
    </>
  );
}

function Group({ title, children }: { title: string; children: ReactNode }) {
  return <section className="card"><h3 className="mb-2 font-serif text-xl">{title}</h3><dl className="divide-y divide-line">{children}</dl></section>;
}
/** Toda pergunta aparece, mesmo sem resposta, para a ficha ficar completa. */
function Q({ q, tone = "", children }: { q: string; tone?: string; children: ReactNode }) {
  return (
    <div className="break-inside-avoid py-3 sm:grid sm:grid-cols-[1fr_1.1fr] sm:gap-5">
      <dt className="text-sm leading-snug text-muted">{q}</dt>
      <dd className={`mt-0.5 break-words leading-snug sm:mt-0 ${children ? `font-medium ${tone}` : "text-sm text-muted"}`}>{children || "Não respondida"}</dd>
    </div>
  );
}
