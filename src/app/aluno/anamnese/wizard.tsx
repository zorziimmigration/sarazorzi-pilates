"use client";
import { useEffect, useRef, useState, useTransition } from "react";
import { Check, ChevronLeft, ChevronRight, Cloud, ShieldCheck } from "lucide-react";
import { BodyMap } from "@/components/body-map";
import { Chip, exclusive, Multi, Other, Single } from "@/components/choice";
import {
  ACTIVITY, ALLERGIES, BETTER, CLEARANCE, DOCTOR, EFFORT, EXAMS, HISTORY_STEPS, IMPLANTS, PELVIC, WORSE, CONDITIONS, SLEEP, SMOKER, WORK, DURATION, GOALS, HISTORY, HISTORY_ANSWER, REGIONS, SIDE_LABEL, SYMPTOMS, WHEN, isSided, label, painBand, painColor, regionLabel,
  stepError, stepsFor, type HistoryAnswer, type IntakeAnswers, type RegionAnswer, type Side, type StepId,
} from "@/lib/intake";
import { useBackStep } from "@/lib/nav-memory";
import { saveIntakeDraft, submitIntake, type IntakeSignature } from "./actions";
import { SignatureFields, signatureReady } from "./signature-fields";

const TITLES: Record<StepId, string> = {
  regioes: "Onde você sente dor ou desconforto?",
  intensidade: "Qual a intensidade da dor?",
  quando: "Quando você sente dor?",
  sintomas: "Quais sintomas você apresenta?",
  melhora: "O que muda a sua dor?",
  atividade: "Você pode praticar atividade física?",
  saude: "Sua saúde",
  alergias: "Alergias e implantes",
  habitos: "Seus hábitos",
  historico: "Histórico de saúde",
  historico2: "Só mais algumas perguntas",
  exames: "Exames e médico",
  objetivos: "Qual é o seu objetivo com o Pilates?",
  revisao: "Revisar e assinar",
};

export function IntakeWizard({ name, initial, initialStep }: { name: string; initial: IntakeAnswers; initialStep: number }) {
  const [a, setA] = useState<IntakeAnswers>(initial);
  const steps = stepsFor(a);
  const [i, setI] = useState(() => {
    const open = steps.findIndex((s) => stepError(s, initial)); // rascunho antigo volta na primeira pergunta sem resposta
    return Math.min(initialStep, open < 0 ? steps.length - 1 : open);
  });
  const step = steps[Math.min(i, steps.length - 1)];
  const [err, setErr] = useState<string | null>(null);
  const [saved, setSaved] = useState<"idle" | "saving" | "ok" | "fail">("idle");
  const [consent, setConsent] = useState(false);
  const [sign, setSign] = useState<IntakeSignature>({ name, guardian: false, path: "" });
  const [pending, start] = useTransition();
  const first = useRef(true);
  const timer = useRef<ReturnType<typeof setTimeout>>(undefined);

  // salvamento automático
  useEffect(() => {
    if (first.current) { first.current = false; return; }
    setSaved("saving");
    timer.current = setTimeout(async () => {
      const r = await saveIntakeDraft(a, i).catch(() => ({ error: "x" }));
      setSaved("error" in r ? "fail" : "ok");
    }, 700);
    return () => clearTimeout(timer.current);
  }, [a, i]);

  const up = (p: Partial<IntakeAnswers>) => { setErr(null); setA((x) => ({ ...x, ...p })); };
  const next = () => {
    const e = stepError(step, a);
    if (e) { setErr(e); return; }
    setErr(null); setI((n) => Math.min(n + 1, steps.length - 1)); window.scrollTo({ top: 0, behavior: "smooth" });
  };
  const back = () => { setErr(null); setI((n) => Math.max(0, n - 1)); window.scrollTo({ top: 0 }); };
  useBackStep(i > 0 ? back : "hide");
  const send = () => start(async () => {
    clearTimeout(timer.current); // o envio já leva a versão mais nova
    const r = await submitIntake(a, consent, sign);
    if (r?.error) setErr(r.error);
  });
  const pct = Math.round(((i + 1) / steps.length) * 100);

  return (
    <div className="space-y-6" data-autosave>
      <header className="space-y-3">
        <p className="flex justify-between"><span className="eyebrow">Anamnese</span><span className="text-xs text-muted">Etapa {i + 1} de {steps.length}</span></p>
        <div className="h-1.5 rounded-full bg-[#dbe5f1] overflow-hidden" role="progressbar" aria-valuenow={pct} aria-valuemin={0} aria-valuemax={100} aria-label="Progresso">
          <div className="h-full bg-gradient-to-r from-brand via-[#7f8f88] to-gold transition-all duration-500" style={{ width: `${pct}%` }} />
        </div>
        <div className="flex items-center justify-between">
          <h1 className="font-serif text-4xl leading-[1.08]">{TITLES[step]}</h1>
        </div>
        <p className="text-xs text-muted flex items-center gap-1" aria-live="polite">
          <Cloud size={13} aria-hidden />
          {saved === "saving" ? "Salvando…" : saved === "ok" ? "Respostas salvas automaticamente" : saved === "fail" ? "Sem conexão: tentaremos de novo" : "Leva poucos minutos. Você pode parar e voltar depois"}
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
      {step === "melhora" && <div className="space-y-8">
        <Ask q="O que melhora?">
          <Multi options={BETTER} value={a.better} onChange={(v) => up({ better: exclusive(a.better, v, "nada") })} />
          {a.better?.includes("outros") && <Other v={a.better_other} on={(better_other) => up({ better_other })} ph="O que mais melhora?" />}
        </Ask>
        <Ask q="O que piora?">
          <Multi options={WORSE} value={a.worse} onChange={(v) => up({ worse: exclusive(a.worse, v, "nada") })} />
          {a.worse?.includes("outros") && <Other v={a.worse_other} on={(worse_other) => up({ worse_other })} ph="O que mais piora?" />}
        </Ask>
      </div>}
      {step === "atividade" && <div className="space-y-8">
        <div className="card space-y-3 ring-1 ring-gold/50">
          <p className="text-sm text-muted">Considere a orientação do seu médico.</p>
          <Single options={CLEARANCE} value={a.clearance} onChange={(clearance) => up({ clearance })} />
          {a.clearance && a.clearance !== "sim" && <p className="text-sm text-danger">A Sara vai conversar com você antes das aulas.</p>}
          {a.clearance && <Other v={a.clearance_note} on={(clearance_note) => up({ clearance_note })} label="Restrição ou orientação médica (opcional)" ph="Ex.: evitar impacto" />}
        </div>
        <Ask q="Ao fazer esforço, você sente algum destes sinais?">
          <Multi options={EFFORT} value={a.effort} onChange={(v) => up({ effort: exclusive(a.effort, v, "nenhuma") })} />
        </Ask>
        {a.effort?.some((x) => x !== "nenhuma") && <p className="text-sm text-danger">A Sara será avisada. Se isso acontecer agora ou for novo, procure atendimento médico.</p>}
      </div>}
      {step === "saude" && <div className="space-y-8">
        <Ask q="Tem alguma destas condições?">
          <Multi options={CONDITIONS} value={a.conditions} onChange={(v) => up({ conditions: exclusive(a.conditions, v, "nenhuma") })} />
          {a.conditions?.includes("outros") && <Other v={a.conditions_other} on={(conditions_other) => up({ conditions_other })} ph="Quais outras condições?" />}
        </Ask>
      </div>}
      {step === "alergias" && <div className="space-y-8">
        <Ask q="Tem alergia?">
          <Multi options={ALLERGIES} value={a.allergies} onChange={(v) => up({ allergies: exclusive(a.allergies, v, "nenhuma") })} />
          {a.allergies?.includes("outros") && <Other v={a.allergies_other} on={(allergies_other) => up({ allergies_other })} ph="A que você tem alergia?" />}
        </Ask>
        <Ask q="Tem algum implante no corpo?">
          <Multi options={IMPLANTS} value={a.implants} onChange={(v) => up({ implants: exclusive(a.implants, v, "nenhuma") })} />
          {a.implants?.includes("outros") && <Other v={a.implants_other} on={(implants_other) => up({ implants_other })} ph="Qual implante?" />}
        </Ask>
        <Ask q="Tem perda de urina ou desconforto pélvico?" sub="É comum e ajuda a Sara a escolher os exercícios. Só a equipe do estúdio vê.">
          <Single options={PELVIC} value={a.pelvic} onChange={(pelvic) => up({ pelvic })} />
        </Ask>
      </div>}
      {step === "habitos" && <div className="space-y-8">
        {([["Atividade física", ACTIVITY, "activity"], ["Sono", SLEEP, "sleep"], ["Cigarro", SMOKER, "smoker"], ["No dia a dia e no trabalho", WORK, "work"]] as const).map(([t, opts, k]) => (
          <Ask key={k} q={t}><Single options={opts} value={a[k]} onChange={(v) => up({ [k]: v })} /></Ask>
        ))}
      </div>}
      {(step === "historico" || step === "historico2") && <History list={HISTORY_STEPS[step]} a={a} up={up} />}
      {step === "exames" && <div className="space-y-8">
        <Ask q="Fez algum exame no último ano?">
          <Multi options={EXAMS} value={a.exams} onChange={(v) => up({ exams: exclusive(a.exams, v, "nenhuma") })} />
          {a.exams?.includes("outros") && <Other v={a.exams_other} on={(exams_other) => up({ exams_other })} ph="Qual exame?" />}
        </Ask>
        <Ask q="Algum médico acompanha você?">
          <Single options={DOCTOR} value={a.doctor} onChange={(doctor) => up({ doctor })} />
          {a.doctor === "sim" && <Other v={a.doctor_name} on={(doctor_name) => up({ doctor_name })} label="Nome ou especialidade (opcional)" ph="Ex.: Dra. Ana, ortopedista" />}
        </Ask>
      </div>}
      {step === "objetivos" && (
        <div className="space-y-3">
          <Multi options={GOALS} value={a.goals} onChange={(goals) => up({ goals })} />
          {a.goals?.includes("outros") && <Other v={a.goals_other} on={(goals_other) => up({ goals_other })} ph="Qual o seu objetivo?" />}
        </div>
      )}
      {step === "revisao" && <Review a={a} consent={consent} setConsent={(v) => { setErr(null); setConsent(v); }} goTo={(s) => setI(steps.indexOf(s as never))} />}
      {step === "revisao" && <SignatureFields value={sign} onChange={(s) => { setErr(null); setSign(s); }} />}

      {err && <p className="card border-danger/50 bg-[#fdf3f1] text-sm text-danger" role="alert">{err}</p>}

      <div className="sticky bottom-[calc(4rem+env(safe-area-inset-bottom))] z-10 -mx-5 flex gap-2.5 border-t border-line bg-bg/90 px-5 py-3 backdrop-blur-lg md:bottom-0">
        {i > 0 && <button type="button" className="btn-soft flex-1" onClick={back}><ChevronLeft size={18} aria-hidden /> Voltar</button>}
        {step !== "revisao"
          ? <button type="button" className="btn-primary flex-[2]" onClick={next}>Continuar <ChevronRight size={18} aria-hidden /></button>
          : <button type="button" className="btn-primary flex-[2]" onClick={send} disabled={pending || !consent || !signatureReady(sign)}><Check size={18} aria-hidden /> {pending ? "Enviando…" : "Assinar e enviar"}</button>}
      </div>
    </div>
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

function Ask({ q, sub, children }: { q: string; sub?: string; children: React.ReactNode }) {
  return <section className="space-y-3"><div><h2 className="font-serif text-xl leading-snug">{q}</h2>{sub && <p className="mt-1 text-sm text-muted">{sub}</p>}</div>{children}</section>;
}

function History({ list, a, up }: { list: typeof HISTORY_STEPS[keyof typeof HISTORY_STEPS]; a: IntakeAnswers; up: (p: Partial<IntakeAnswers>) => void }) {
  const h = a.history ?? {};
  const set = (k: string, p: Partial<HistoryAnswer>) => up({ history: { ...h, [k]: { ...h[k], ...p } } });
  return (
    <div className="space-y-3">
      {list.map(([k, q]) => (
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
          <Row goTo={goTo} t="Melhora e piora" s="melhora">Melhora: {list(BETTER, a.better, a.better_other)}. Piora: {list(WORSE, a.worse, a.worse_other)}</Row>
        </>}
        <Row goTo={goTo} t="Atividade física" s="atividade">{label(CLEARANCE, a.clearance)}{a.clearance_note ? `: ${a.clearance_note}` : ""}. Ao fazer esforço: {list(EFFORT, a.effort).toLowerCase()}</Row>
        <Row goTo={goTo} t="Saúde" s="saude">Condições: {list(CONDITIONS, a.conditions, a.conditions_other)}</Row>
        <Row goTo={goTo} t="Alergias e implantes" s="alergias">Alergias: {list(ALLERGIES, a.allergies, a.allergies_other)}. Implantes: {list(IMPLANTS, a.implants, a.implants_other)}. Perda de urina ou desconforto pélvico: {label(PELVIC, a.pelvic)}</Row>
        <Row goTo={goTo} t="Hábitos" s="habitos">{[label(ACTIVITY, a.activity), label(SLEEP, a.sleep), label(SMOKER, a.smoker), label(WORK, a.work)].filter(Boolean).join(" · ")}</Row>
        <Row goTo={goTo} t="Histórico" s="historico">{HISTORY.filter(([k]) => a.history?.[k]?.answer === "sim").map(([k, q]) => a.history?.[k]?.detail || q.replace(/^(Possui|Já realizou|Já sofreu|Sofreu|Fez|Usa|Está) /, "").replace(/\?.*$/, "")).join(", ") || "Nada a declarar"}</Row>
        <Row goTo={goTo} t="Exames e médico" s="exames">{list(EXAMS, a.exams, a.exams_other)}. Médico: {a.doctor === "sim" ? a.doctor_name || "Sim" : label(DOCTOR, a.doctor)}</Row>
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
