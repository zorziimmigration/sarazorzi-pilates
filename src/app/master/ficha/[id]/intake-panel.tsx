"use client";
import { useState, useTransition } from "react";
import { History, RefreshCw, Save, Stethoscope } from "lucide-react";
import { BodyMap } from "@/components/body-map";
import { ACTIVITY, CLEARANCE, CONDITIONS, SLEEP, SMOKER, WORK, DURATION, GOALS, HISTORY, HISTORY_ANSWER, SIDE_LABEL, SYMPTOMS, WHEN, label, painBand, painColor, regionLabel, type Intake } from "@/lib/intake";
import { requestNewIntake, saveIntakeNotes } from "../actions";
import { shortDate } from "@/lib/format";

const list = (opts: readonly (readonly [string, string])[], v?: string[], other?: string) =>
  (v ?? []).map((x) => (x === "outros" && other ? `Outros: ${other}` : label(opts, x))).join(", ") || "—";

export function IntakePanel({ clientId, intakes, missing }: { clientId: string; intakes: Intake[]; missing: boolean }) {
  const done = intakes.filter((x) => x.status === "completed");
  const pending = intakes.find((x) => x.status === "draft");
  const [sel, setSel] = useState(done[0]?.id);
  const it = done.find((x) => x.id === sel);
  const [msg, setMsg] = useState<string | null>(null);
  const [busy, start] = useTransition();

  if (missing) return <p className="card border-danger text-sm" role="alert">Rode a migração <b>0012_student_intake.sql</b> no Supabase para ativar a mini anamnese.</p>;

  return (
    <div className="space-y-4">
      <div className="flex items-center justify-between gap-2 flex-wrap">
        <h2 className="font-serif text-2xl flex items-center gap-2.5"><Stethoscope size={20} className="text-accent" aria-hidden /> Anamnese Fisioterapêutica</h2>
        {!pending && <button className="btn-soft h-11 text-sm print:hidden" disabled={busy}
          onClick={() => start(async () => { const r = await requestNewIntake(clientId); setMsg(r.error ?? "Nova anamnese solicitada. O aluno preencherá no próximo acesso."); })}>
          <RefreshCw size={15} aria-hidden /> Pedir reavaliação</button>}
      </div>
      {pending && <p className="card text-sm bg-brand-soft">O aluno ainda não concluiu {done.length ? "a nova anamnese solicitada" : "a mini anamnese"}{pending.answers && Object.keys(pending.answers).length ? " (rascunho em andamento)" : ""}.</p>}
      {msg && <p className="text-sm text-muted" role="status">{msg}</p>}

      {done.length > 1 && (
        <div className="flex gap-2 overflow-x-auto pb-1 print:hidden" aria-label="Histórico de avaliações">
          <History size={16} className="text-muted shrink-0 mt-2" aria-hidden />
          {done.map((x) => (
            <button key={x.id} onClick={() => setSel(x.id)} className={`shrink-0 rounded-full px-4 h-11 text-sm border ${x.id === sel ? "bg-brand text-brand-ink border-brand" : "bg-card border-line"}`}>
              {shortDate((x.completed_at ?? x.created_at).slice(0, 10))}
            </button>
          ))}
        </div>
      )}

      {!it ? <p className="card text-sm text-muted">Nenhuma mini anamnese concluída ainda.</p> : <IntakeDetail key={it.id} it={it} clientId={clientId} />}
    </div>
  );
}

function IntakeDetail({ it, clientId }: { it: Intake; clientId: string }) {
  const a = it.answers ?? {};
  const [notes, setNotes] = useState(it.physio_notes ?? "");
  const [st, setSt] = useState<string | null>(null);
  const [busy, start] = useTransition();
  const yes = HISTORY.filter(([k]) => a.history?.[k]?.answer);
  return (
    <div className="space-y-4">
      <p className="text-xs text-muted">Respondida pelo aluno em {shortDate((it.completed_at ?? it.created_at).slice(0, 10))} · consentimento LGPD {it.consent ? "registrado" : "não registrado"}</p>
      <section className="card space-y-3 break-inside-avoid">
        <h3 className="font-serif text-xl">Mapa corporal</h3>
        {a.no_pain ? <p className="text-sm">O aluno informou que <b>não sente dores</b>.</p> : <>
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
      {!a.no_pain && (
        <section className="card text-sm space-y-2 break-inside-avoid">
          <p><span className="text-muted">Quando sente dor:</span> {list(WHEN, a.when, a.when_other)}</p>
          <p><span className="text-muted">Há quanto tempo:</span> {label(DURATION, a.duration) || "—"}</p>
          <p><span className="text-muted">Sintomas:</span> {list(SYMPTOMS, a.symptoms, a.symptoms_other)}</p>
        </section>
      )}
      {a.conditions && (
        <section className="card text-sm space-y-2 break-inside-avoid">
          {a.clearance && <p><span className="text-muted">Liberação médica para atividade física:</span> <b className={a.clearance === "sim" ? "text-ok" : "text-danger"}>{label(CLEARANCE, a.clearance)}</b></p>}
          <p><span className="text-muted">Condições de saúde:</span> <b>{list(CONDITIONS, a.conditions, a.conditions_other)}</b></p>
          <p><span className="text-muted">Hábitos:</span> {[label(ACTIVITY, a.activity), label(SLEEP, a.sleep), label(SMOKER, a.smoker), label(WORK, a.work)].filter(Boolean).join(" · ")}</p>
        </section>
      )}
      <section className="card text-sm space-y-2.5 break-inside-avoid">
        <h3 className="font-serif text-xl mb-1">Histórico de saúde</h3>
        {yes.map(([k, q]) => {
          const h = a.history![k]!;
          return (
            <p key={k}><span className="text-muted">{q}</span>{" "}
              <b className={h.answer === "sim" ? "text-danger" : h.answer === "prefiro" ? "text-warn" : ""}>{HISTORY_ANSWER[h.answer!]}</b>
              {h.detail ? <> — {h.detail}</> : null}</p>
          );
        })}
      </section>
      <section className="card text-sm break-inside-avoid"><span className="text-muted">Objetivos:</span> {list(GOALS, a.goals, a.goals_other)}</section>
      <section className="card space-y-2 break-inside-avoid">
        <label className="label" htmlFor={`n-${it.id}`}>Observações profissionais (privado, só a equipe vê)</label>
        <textarea id={`n-${it.id}`} className="input h-auto py-3" rows={4} maxLength={8000} value={notes} onChange={(e) => { setNotes(e.target.value); setSt(null); }} />
        <div className="flex items-center gap-3">
          <button className="btn-primary h-11 print:hidden" disabled={busy}
            onClick={() => start(async () => { const r = await saveIntakeNotes(it.id, clientId, notes); setSt(r.error ?? "Salvo."); })}>
            <Save size={15} aria-hidden /> Salvar observações</button>
          {st && <span className="text-sm text-muted" role="status">{st}</span>}
        </div>
      </section>
      <p className="text-xs text-muted">Informações autodeclaradas pelo aluno. Não constituem diagnóstico.</p>
    </div>
  );
}
