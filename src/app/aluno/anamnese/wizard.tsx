"use client";
import { useEffect, useRef, useState, useTransition } from "react";
import { Check, ChevronLeft, ChevronRight, Cloud, ShieldCheck } from "lucide-react";
import { BodyMap } from "@/components/body-map";
import {
  ACTIVITY, CLEARANCE, CONDITIONS, SLEEP, SMOKER, WORK, DURATION, GOALS, HISTORY, HISTORY_ANSWER, REGIONS, SIDE_LABEL, SYMPTOMS, WHEN, isSided, label, painBand, painColor, regionLabel,
  stepError, stepsFor, type HistoryAnswer, type IntakeAnswers, type RegionAnswer, type Side, type StepId,
} from "@/lib/intake";
import { saveIntakeDraft, submitIntake } from "./actions";

const TITLES: Record<StepId, string> = {
  regioes: "Onde você sente dor ou desconforto?",
  intensidade: "Qual a intensidade da dor?",
  quando: "Quando você sente dor?",
  sintomas: "Quais sintomas você apresenta?",
  saude: "Sua saúde e seus hábitos",
  historico: "Histórico de saúde",
  objetivos: "Qual é o seu objetivo com o Pilates?",
  revisao: "Revisar e enviar",
};

export function IntakeWizard({ initial, initialStep }: { initial: IntakeAnswers; initialStep: number }) {
  const [a, setA] = useState<IntakeAnswers>(initial);
  const steps = stepsFor(a);
  const [i, setI] = useState(Math.min(initialStep, steps.length - 1));
  const step = steps[Math.min(i, steps.length - 1)];
  const [err, setErr] = useState<string | null>(null);
  const [saved, setSaved] = useState<"idle" | "saving" | "ok" | "fail">("idle");
  const [consent, setConsent] = useState(false);
  const [pending, start] = useTransition();
  const first = useRef(true);

  // salvamento automático
  useEffect(() => {
    if (first.current) { first.current = false; return; }
    setSaved("saving");
    const t = setTimeout(async () => {
      const r = await saveIntakeDraft(a, i).catch(() => ({ error: "x" }));
      setSaved("error" in r ? "fail" : "ok");
    }, 700);
    return () => clearTimeout(t);
  }, [a, i]);

  const up = (p: Partial<IntakeAnswers>) => { setErr(null); setA((x) => ({ ...x, ...p })); };
  const next = () => {
    const e = stepError(step, a);
    if (e) { setErr(e); return; }
    setErr(null); setI((n) => Math.min(n + 1, steps.length - 1)); window.scrollTo({ top: 0, behavior: "smooth" });
  };
  const back = () => { setErr(null); setI((n) => Math.max(0, n - 1)); window.scrollTo({ top: 0 }); };
  const send = () => start(async () => {
    const r = await submitIntake(a, consent);
    if (r?.error) setErr(r.error);
  });
  const pct = Math.round(((i + 1) / steps.length) * 100);

  return (
    <div className="space-y-6">
      <header className="space-y-3">
        <p className="flex justify-between"><span className="eyebrow">Mini anamnese</span><span className="text-xs text-muted">Etapa {i + 1} de {steps.length}</span></p>
        <div className="h-1.5 rounded-full bg-[#dbe5f1] overflow-hidden" role="progressbar" aria-valuenow={pct} aria-valuemin={0} aria-valuemax={100} aria-label="Progresso">
          <div className="h-full bg-gradient-to-r from-brand via-[#7f8f88] to-gold transition-all duration-500" style={{ width: `${pct}%` }} />
        </div>
        <div className="flex items-center justify-between">
          <h1 className="font-serif text-4xl leading-[1.08]">{TITLES[step]}</h1>
        </div>
        <p className="text-xs text-muted flex items-center gap-1" aria-live="polite">
          <Cloud size={13} aria-hidden />
          {saved === "saving" ? "Salvando…" : saved === "ok" ? "Respostas salvas automaticamente" : saved === "fail" ? "Sem conexão: tentaremos de novo" : "Leva cerca de 2 minutos"}
        </p>
      </header>

      {step === "regioes" && <Regions a={a} up={up} />}
      {step === "intensidade" && <Intensity a={a} up={up} />}
      {step === "quando" && (
        <div className="space-y-8">
          <Multi options={WHEN} value={a.when} onChange={(when) => up({ when })} />
          {a.when?.includes("outros") && <Other v={a.when_other} on={(when_other) => up({ when_other })} ph="Em que outras situações?" />}
          <div className="space-y-3">
            <h2 className="font-serif text-xl">Há quanto tempo sente esses sintomas?</h2>
            <Single options={DURATION} value={a.duration} onChange={(duration) => up({ duration })} />
          </div>
        </div>
      )}
      {step === "sintomas" && (
        <div className="space-y-3">
          <Multi options={SYMPTOMS} value={a.symptoms} onChange={(symptoms) => up({ symptoms })} />
          {a.symptoms?.includes("outros") && <Other v={a.symptoms_other} on={(symptoms_other) => up({ symptoms_other })} ph="Quais outros sintomas?" />}
        </div>
      )}
      {step === "saude" && (
        <div className="space-y-8">
          <div className="space-y-3">
            <p className="font-serif text-xl leading-snug">Você tem alguma destas condições?</p>
            <Multi options={CONDITIONS} value={a.conditions} onChange={(v) => {
              const prev = a.conditions ?? [];
              const conditions = v.includes("nenhuma") && !prev.includes("nenhuma") ? ["nenhuma"] : v.filter((x) => x !== "nenhuma" || v.length === 1);
              up({ conditions });
            }} />
            {a.conditions?.includes("outros") && <Other v={a.conditions_other} on={(conditions_other) => up({ conditions_other })} ph="Quais outras condições?" />}
          </div>
          <div className="space-y-3">
            <p className="font-serif text-xl leading-snug">Você está liberado(a) pelo seu médico para praticar atividade física?</p>
            <Single options={CLEARANCE} value={a.clearance} onChange={(clearance) => up({ clearance })} />
            {a.clearance === "nao" && <p className="text-xs text-danger">Sem problema: a fisioterapeuta vai conversar com você antes das aulas.</p>}
          </div>
          {([["Atividade física", ACTIVITY, "activity"], ["Sono", SLEEP, "sleep"], ["Cigarro", SMOKER, "smoker"], ["No dia a dia / trabalho", WORK, "work"]] as const).map(([t, opts, k]) => (
            <div key={k} className="space-y-3">
              <p className="font-serif text-xl leading-snug">{t}</p>
              <Single options={opts} value={a[k]} onChange={(v) => up({ [k]: v })} />
            </div>
          ))}
        </div>
      )}
      {step === "historico" && <History a={a} up={up} />}
      {step === "objetivos" && (
        <div className="space-y-3">
          <Multi options={GOALS} value={a.goals} onChange={(goals) => up({ goals })} />
          {a.goals?.includes("outros") && <Other v={a.goals_other} on={(goals_other) => up({ goals_other })} ph="Qual o seu objetivo?" />}
        </div>
      )}
      {step === "revisao" && <Review a={a} consent={consent} setConsent={(v) => { setErr(null); setConsent(v); }} goTo={(s) => setI(steps.indexOf(s as never))} />}

      {err && <p className="card border-danger/50 bg-[#fdf3f1] text-sm text-danger" role="alert">{err}</p>}

      <div className="sticky bottom-[calc(4rem+env(safe-area-inset-bottom))] z-10 -mx-5 flex gap-2.5 border-t border-line bg-bg/90 px-5 py-3 backdrop-blur-lg md:bottom-0">
        {i > 0 && <button type="button" className="btn-soft flex-1" onClick={back}><ChevronLeft size={18} aria-hidden /> Voltar</button>}
        {step !== "revisao"
          ? <button type="button" className="btn-primary flex-[2]" onClick={next}>Continuar <ChevronRight size={18} aria-hidden /></button>
          : <button type="button" className="btn-primary flex-[2]" onClick={send} disabled={pending || !consent}><Check size={18} aria-hidden /> {pending ? "Enviando…" : "Concluir anamnese"}</button>}
      </div>
    </div>
  );
}

function Chip({ on, onClick, children, className = "" }: { on: boolean; onClick: () => void; children: React.ReactNode; className?: string }) {
  return (
    <button type="button" aria-pressed={on} onClick={onClick}
      className={`min-h-13 rounded-2xl border px-4 py-2.5 text-[.95rem] leading-snug text-left transition active:scale-[.98] focus-visible:outline-2 focus-visible:outline-brand ${on ? "border-brand bg-brand text-brand-ink shadow-[0_8px_18px_-10px_rgba(27,61,105,.7)]" : "bg-card border-line"} ${className}`}>
      {on && <Check size={14} className="inline -mt-0.5 mr-1" aria-hidden />}{children}
    </button>
  );
}
function Multi({ options, value = [], onChange }: { options: readonly (readonly [string, string])[]; value?: string[]; onChange: (v: string[]) => void }) {
  return (
    <div className="grid grid-cols-2 gap-2.5">
      {options.map(([id, l]) => <Chip key={id} on={value.includes(id)} onClick={() => onChange(value.includes(id) ? value.filter((x) => x !== id) : [...value, id])}>{l}</Chip>)}
    </div>
  );
}
function Single({ options, value, onChange }: { options: readonly (readonly [string, string])[]; value?: string; onChange: (v: string) => void }) {
  return (
    <div className="grid grid-cols-2 gap-2.5" role="radiogroup">
      {options.map(([id, l]) => <Chip key={id} on={value === id} onClick={() => onChange(id)}>{l}</Chip>)}
    </div>
  );
}
function Other({ v, on, ph, label: l }: { v?: string; on: (s: string) => void; ph: string; label?: string }) {
  return (
    <label className="block">
      {l && <span className="label">{l}</span>}
      <input className="input" maxLength={300} value={v ?? ""} placeholder={ph} onChange={(e) => on(e.target.value)} />
    </label>
  );
}

function Regions({ a, up }: { a: IntakeAnswers; up: (p: Partial<IntakeAnswers>) => void }) {
  const regions = a.regions ?? [];
  const set = (r: RegionAnswer[]) => up({ regions: r, no_pain: false });
  const toggle = (id: string) => set(regions.some((r) => r.id === id) ? regions.filter((r) => r.id !== id) : [...regions, { id }]);
  const side = (id: string, s: Side) => set(regions.map((r) => (r.id === id ? { ...r, side: s } : r)));
  return (
    <div className="space-y-4">
      <p className="text-sm text-muted">Toque no corpo ou nas opções abaixo. Pode escolher mais de uma.</p>
      {!a.no_pain && <>
        <div className="flex gap-1 justify-center" role="radiogroup" aria-label="Boneco">
          {([["F", "Feminino"], ["M", "Masculino"]] as const).map(([v, l]) => (
            <button key={v} type="button" role="radio" aria-checked={(a.body ?? "F") === v} onClick={() => up({ body: v })}
              className={`h-11 px-5 rounded-full text-sm border ${(a.body ?? "F") === v ? "bg-brand text-brand-ink border-brand" : "bg-card border-line"}`}>{l}</button>
          ))}
        </div>
        <div className="card p-2"><BodyMap regions={regions} onChange={set} sex={a.body} /></div>
      </>}
      <Chip className="w-full" on={!!a.no_pain} onClick={() => up({ no_pain: !a.no_pain, regions: [] })}>Não sinto dores</Chip>
      {!a.no_pain && (
        <div className="grid grid-cols-2 gap-2.5">
          {REGIONS.map((r) => <Chip key={r.id} on={regions.some((x) => x.id === r.id)} onClick={() => toggle(r.id)}>{r.label}</Chip>)}
        </div>
      )}
      {regions.some((r) => r.id === "outra") && (
        <Other v={a.other_region} on={(other_region) => up({ other_region })} label="Descreva onde você sente dor ou desconforto. *" ph="Ex.: mandíbula, costelas…" />
      )}
      {regions.filter((r) => isSided(r.id)).length > 0 && (
        <div className="card space-y-3">
          <p className="font-serif text-xl leading-snug">Qual lado?</p>
          {regions.filter((r) => isSided(r.id)).map((r) => (
            <div key={r.id} className="flex items-center gap-2">
              <span className="text-sm w-24 shrink-0">{regionLabel(r.id)}</span>
              <div className="grid grid-cols-3 gap-1 flex-1">
                {(["D", "E", "A"] as Side[]).map((s) => <Chip key={s} on={r.side === s} onClick={() => side(r.id, s)} className="text-center px-1">{SIDE_LABEL[s]}</Chip>)}
              </div>
            </div>
          ))}
        </div>
      )}
    </div>
  );
}

function Intensity({ a, up }: { a: IntakeAnswers; up: (p: Partial<IntakeAnswers>) => void }) {
  const regions = a.regions ?? [];
  const set = (id: string, n: number) => up({ regions: regions.map((r) => (r.id === id ? { ...r, intensity: n } : r)) });
  return (
    <div className="space-y-3">
      <p className="text-sm text-muted">0 = sem dor · 10 = pior dor imaginável</p>
      {regions.map((r) => (
        <div key={r.id} className="card space-y-2">
          <p className="font-medium">{r.id === "outra" ? a.other_region || "Outra região" : regionLabel(r.id)}{r.side ? <span className="text-muted font-normal"> · {SIDE_LABEL[r.side]}</span> : null}</p>
          <div className="grid grid-cols-11 gap-1" role="radiogroup" aria-label={`Intensidade: ${regionLabel(r.id)}`}>
            {Array.from({ length: 11 }, (_, n) => {
              const on = r.intensity === n;
              return (
                <button key={n} type="button" role="radio" aria-checked={on} aria-label={`${n} – ${painBand(n)}`} onClick={() => set(r.id, n)}
                  className={`h-11 rounded-lg text-sm font-semibold transition active:scale-95 ${on ? "ring-2 ring-offset-2 ring-ink scale-110 text-white" : "text-white/95 opacity-60 hover:opacity-90"}`}
                  style={{ background: painColor(n) }}>{n}</button>
              );
            })}
          </div>
          <p className="text-sm h-5" style={{ color: typeof r.intensity === "number" ? painColor(r.intensity) : undefined }}>
            {typeof r.intensity === "number" ? painBand(r.intensity) : <span className="text-muted">Toque em um número</span>}
          </p>
        </div>
      ))}
    </div>
  );
}

function History({ a, up }: { a: IntakeAnswers; up: (p: Partial<IntakeAnswers>) => void }) {
  const h = a.history ?? {};
  const set = (k: string, p: Partial<HistoryAnswer>) => up({ history: { ...h, [k]: { ...h[k], ...p } } });
  return (
    <div className="space-y-3">
      {HISTORY.map(([k, q]) => (
        <div key={k} className="card space-y-2">
          <p className="font-serif text-xl leading-snug">{q}</p>
          <div className="grid grid-cols-3 gap-1">
            {(Object.keys(HISTORY_ANSWER) as (keyof typeof HISTORY_ANSWER)[]).map((v) => (
              <Chip key={v} on={h[k]?.answer === v} onClick={() => set(k, { answer: v })} className="text-center text-sm px-1">{v === "prefiro" ? "Falar com a fisio" : HISTORY_ANSWER[v]}</Chip>
            ))}
          </div>
          {h[k]?.answer === "sim" && <Other v={h[k]?.detail} on={(detail) => set(k, { detail })} ph="Conte um pouco mais (opcional)" />}
        </div>
      ))}
    </div>
  );
}

function Row({ t, s, goTo, children }: { t: string; s: StepId; goTo: (s: StepId) => void; children: React.ReactNode }) {
  return (
    <div className="py-3.5 border-b border-line last:border-0">
      <div className="flex justify-between gap-2"><p className="text-xs text-muted">{t}</p><button type="button" className="-my-3 min-h-11 px-1 text-sm font-medium text-brand" onClick={() => goTo(s)}>Editar</button></div>
      <div className="text-sm">{children}</div>
    </div>
  );
}

function Review({ a, consent, setConsent, goTo }: { a: IntakeAnswers; consent: boolean; setConsent: (v: boolean) => void; goTo: (s: StepId) => void }) {
  const list = (opts: readonly (readonly [string, string])[], v?: string[], other?: string) =>
    (v ?? []).map((x) => (x === "outros" && other ? `Outros: ${other}` : label(opts, x))).join(", ");
  return (
    <div className="space-y-3">
      <div className="card">
        <Row goTo={goTo} t="Dores" s="regioes">
          {a.no_pain ? "Não sinto dores" : (a.regions ?? []).map((r) => `${r.id === "outra" ? a.other_region : regionLabel(r.id)}${r.side ? ` (${SIDE_LABEL[r.side].toLowerCase()})` : ""}${typeof r.intensity === "number" ? ` · ${r.intensity}/10` : ""}`).join("; ")}
        </Row>
        {!a.no_pain && <>
          <Row goTo={goTo} t="Quando" s="quando">{list(WHEN, a.when, a.when_other)} · {label(DURATION, a.duration)}</Row>
          <Row goTo={goTo} t="Sintomas" s="sintomas">{list(SYMPTOMS, a.symptoms, a.symptoms_other)}</Row>
        </>}
        <Row goTo={goTo} t="Saúde e hábitos" s="saude">{list(CONDITIONS, a.conditions, a.conditions_other)} · {[label(CLEARANCE, a.clearance), label(ACTIVITY, a.activity), label(SLEEP, a.sleep), label(SMOKER, a.smoker), label(WORK, a.work)].filter(Boolean).join(" · ")}</Row>
        <Row goTo={goTo} t="Histórico" s="historico">{HISTORY.filter(([k]) => a.history?.[k]?.answer === "sim").map(([k, q]) => a.history?.[k]?.detail || q.replace(/^(Possui|Já realizou|Já sofreu|Sofreu|Fez|Usa|Está) /, "").replace(/\?.*$/, "")).join(", ") || "Nada a declarar"}</Row>
        <Row goTo={goTo} t="Objetivos" s="objetivos">{list(GOALS, a.goals, a.goals_other)}</Row>
      </div>
      <label className="card flex gap-3 items-start text-sm cursor-pointer">
        <input type="checkbox" className="mt-1 size-5 accent-[var(--brand)]" checked={consent} onChange={(e) => setConsent(e.target.checked)} />
        <span><ShieldCheck size={15} className="inline -mt-0.5 text-accent" aria-hidden /> Autorizo o uso destas informações de saúde exclusivamente pela fisioterapeuta para planejar minhas aulas (LGPD). Elas não são compartilhadas com terceiros e posso pedir a exclusão a qualquer momento.</span>
      </label>
      <p className="text-xs text-muted">Este questionário não é um diagnóstico. A avaliação completa é feita pela fisioterapeuta.</p>
    </div>
  );
}
