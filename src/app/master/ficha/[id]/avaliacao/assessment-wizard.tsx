"use client";
import Link from "next/link";
import { useEffect, useRef, useState, useTransition } from "react";
import { ArrowLeft, Check, ChevronLeft, ChevronRight, Cloud } from "lucide-react";
import { Chip, exclusive, Multi, Single } from "@/components/choice";
import { MapInput, PainButtons } from "@/components/pain-input";
import { RiskAlert } from "@/components/risk-alert";
import { SignaturePad, signedEnough } from "@/components/signature-pad";
import { AssessmentSummary } from "@/components/assessment-summary";
import { EQUIPMENT } from "@/lib/clinical";
import { shortDate } from "@/lib/format";
import { label, type RegionAnswer } from "@/lib/intake";
import {
  assessmentError, AVOID, BALANCE, BREATHING, FREQUENCY, MOBILITY, MOBILITY_LEVELS, POSTURE, REEVAL, STEPS, STRENGTH, STRENGTH_LEVELS, TESTS, TEST_RESULTS, type AssessmentData,
} from "@/lib/assessment";
import { saveAssessmentDraft, signAssessment } from "../../actions";

type Opts = readonly (readonly [string, string])[];

export function AssessmentWizard({ clientId, name, initial, initialStep, previous, fromIntake, intakeRegions, risks, signer, today }: {
  clientId: string; name: string; initial: AssessmentData; initialStep: number; previous: { on: string; data: AssessmentData } | null;
  fromIntake: boolean; intakeRegions: RegionAnswer[]; risks: string[]; signer: { name: string; crefito: string }; today: string;
}) {
  const [d, setD] = useState<AssessmentData>(initial);
  const [i, setI] = useState(Math.min(initialStep, STEPS.length - 1));
  const [step, title] = STEPS[i];
  const [err, setErr] = useState<string | null>(null);
  const [saved, setSaved] = useState<"idle" | "saving" | "ok" | "fail">("idle");
  const [sign, setSign] = useState({ ...signer, path: "" });
  const [pending, start] = useTransition();
  const first = useRef(true);
  const last = previous?.data;

  // salvamento automático, um por vez e sempre com a versão mais nova
  const queue = useRef(Promise.resolve());
  const done = useRef(false);
  useEffect(() => {
    if (first.current) { first.current = false; return; }
    setSaved("saving");
    const t = setTimeout(() => {
      queue.current = queue.current.then(async () => {
        if (done.current) return;
        const r = await saveAssessmentDraft(clientId, d, i).catch(() => ({ error: "x" }));
        setSaved("error" in r ? "fail" : "ok");
      });
    }, 700);
    return () => clearTimeout(t);
  }, [clientId, d, i]);

  const up = (p: Partial<AssessmentData>) => { setErr(null); setD((x) => ({ ...x, ...p })); };
  const go = (n: number) => { setErr(null); setI(n); window.scrollTo({ top: 0, behavior: "smooth" }); };
  const next = () => { const e = assessmentError(step, d); if (e) setErr(e); else go(i + 1); };
  const ready = sign.name.trim().length >= 5 && sign.crefito.trim().length >= 3 && signedEnough(sign.path);
  const finish = () => {
    const bad = STEPS.findIndex(([s]) => assessmentError(s, d));
    if (bad >= 0) { setI(bad); setErr(assessmentError(STEPS[bad][0], d)); window.scrollTo({ top: 0 }); return; }
    start(async () => {
      await queue.current;
      done.current = true;
      const r = await signAssessment(clientId, d, { name: sign.name, crefito: sign.crefito, path: sign.path.trim() });
      if (r?.error) { done.current = false; setErr(r.error); }
    });
  };
  const text = (k: keyof AssessmentData & string, l: string, ph = "", rows = 2) => (
    <div><label className="label" htmlFor={k}>{l}</label><textarea id={k} rows={rows} maxLength={3000} className="input h-auto py-3" placeholder={ph} value={(d[k] as string | undefined) ?? ""} onChange={(e) => up({ [k]: e.target.value })} /></div>
  );
  const scale = (k: "mobility" | "strength" | "tests", items: Opts, levels: Opts) => (
    <div className="card divide-y divide-line py-2">
      {items.map(([id, l]) => <Scale key={id} label={l} levels={levels} value={d[k]?.[id]} before={last?.[k]?.[id]} onChange={(v) => { const { [id]: _old, ...rest } = d[k] ?? {}; void _old; up({ [k]: v ? { ...rest, [id]: v } : rest }); }} />)}
    </div>
  );
  const pct = Math.round(((i + 1) / STEPS.length) * 100);

  return (
    <div className="space-y-6">
      <header className="space-y-3">
        <Link href={`/master/ficha/${clientId}`} className="btn -ml-2 h-11 px-2 text-muted"><ArrowLeft size={18} aria-hidden /> {name}</Link>
        <p className="flex justify-between gap-3"><span className="eyebrow">{previous ? "Reavaliação" : "Avaliação"}</span><span className="text-xs text-muted">Etapa {i + 1} de {STEPS.length}</span></p>
        <div className="h-1.5 overflow-hidden rounded-full bg-[#dbe5f1]" role="progressbar" aria-valuenow={pct} aria-valuemin={0} aria-valuemax={100} aria-label="Progresso"><div className="h-full bg-gradient-to-r from-brand via-[#7f8f88] to-gold transition-all duration-500" style={{ width: `${pct}%` }} /></div>
        <h1 className="font-serif text-4xl leading-[1.08]">{title}</h1>
        <p className="flex items-center gap-1 text-xs text-muted" aria-live="polite"><Cloud size={13} aria-hidden />{saved === "saving" ? "Salvando…" : saved === "ok" ? "Salvo automaticamente" : saved === "fail" ? "Sem conexão: tentaremos de novo" : "Só a queixa, a dor e o diagnóstico são obrigatórios"}</p>
      </header>

      {i === 0 && <RiskAlert risks={risks} />}
      {i === 0 && fromIntake && <p className="card bg-brand-soft text-sm">Já trouxemos as respostas do aluno. Confira e ajuste o que precisar.</p>}
      {previous && i >= 1 && i <= 5 && <p className="text-sm text-muted">O resultado de {shortDate(previous.on)} aparece ao lado de cada item.</p>}

      {step === "queixa" && <div className="space-y-5">
        {text("chief", "Queixa principal", "Ex.: dor lombar ao ficar sentada")}
        {text("injuries", "Lesões e cirurgias")}
        {text("conditions", "Condições de saúde")}
        {text("medications", "Medicamentos em uso")}
        {text("goals", "Objetivos")}
        <Ask q="Tem liberação médica?"><Single options={[["sim", "Sim"], ["nao", "Não"]]} value={d.clearance} onChange={(clearance) => up({ clearance })} /></Ask>
        {text("clearance_notes", "Observações da liberação", "Ex.: liberada sem impacto")}
      </div>}
      {step === "dor" && <div className="space-y-6">
        <div className="card"><PainButtons name="pain" label="Dor hoje, de 0 a 10" defaultValue={d.pain} onChange={(pain) => up({ pain: pain ?? undefined })} />{last?.pain != null && <p className="mt-2 text-sm text-muted">Antes: {last.pain}</p>}</div>
        <MapInput name="pain_map" label="Toque no corpo onde dói" withIntensity defaultValue={d.pain_map} prefill={{ label: "Usar o mapa do aluno", regions: intakeRegions }} onChange={(pain_map) => up({ pain_map })} />
      </div>}
      {step === "postura" && <div className="space-y-8">
        {!Object.keys(d.posture ?? {}).length && <button type="button" className="btn-soft w-full" onClick={() => up({ posture: Object.fromEntries(POSTURE.map((p) => [p.id, ["ok"]])) })}>Tudo alinhado, ajustar só o que muda</button>}
        {POSTURE.map((p) => (
          <Ask key={p.id} q={p.label} before={(last?.posture?.[p.id] ?? []).map((x) => label(p.options, x)).join(", ")}>
            <Multi options={p.options} value={d.posture?.[p.id]} onChange={(v) => up({ posture: { ...d.posture, [p.id]: exclusive(d.posture?.[p.id], v, "ok") } })} />
          </Ask>
        ))}
        {text("posture_notes", "Observações")}
      </div>}
      {step === "mobilidade" && <div className="space-y-5">{scale("mobility", MOBILITY, MOBILITY_LEVELS)}{text("mobility_notes", "Observações")}</div>}
      {step === "forca" && <div className="space-y-8">
        <Ask q="Força">{scale("strength", STRENGTH, STRENGTH_LEVELS)}</Ask>
        <div className="card py-2"><Scale label="Equilíbrio" levels={BALANCE} value={d.balance} before={last?.balance} onChange={(balance) => up({ balance })} /></div>
        <Ask q="Respiração" before={last?.breathing ? label(BREATHING, last.breathing) : ""}><Single options={BREATHING} value={d.breathing} onChange={(breathing) => up({ breathing })} /></Ask>
        {text("strength_notes", "Observações")}
      </div>}
      {step === "testes" && <div className="space-y-5">
        <p className="text-sm text-muted">Marque só os testes que você fez.</p>
        {scale("tests", TESTS, TEST_RESULTS)}
        <div><label className="label" htmlFor="floor">Dedos ao chão, em cm{last?.floor_cm ? ` (antes: ${last.floor_cm})` : ""}</label><input id="floor" className="input" inputMode="decimal" maxLength={5} placeholder="Ex.: 12" value={d.floor_cm ?? ""} onChange={(e) => up({ floor_cm: e.target.value.replace(/[^\d,.]/g, "") })} /></div>
        {text("tests_notes", "Outros testes e resultados", "", 4)}
      </div>}
      {step === "diagnostico" && text("diagnosis", "Diagnóstico fisioterapêutico", "Ex.: lombalgia mecânica com encurtamento de cadeia posterior", 6)}
      {step === "plano" && <div className="space-y-8">
        <Ask q="Frequência"><Single options={FREQUENCY} value={d.frequency} onChange={(frequency) => up({ frequency })} /></Ask>
        <Ask q="Aparelhos"><Multi options={EQUIPMENT.map((x) => [x, x] as const)} value={d.equipment} onChange={(equipment) => up({ equipment })} /></Ask>
        <Ask q="Exercícios a evitar"><Multi options={AVOID} value={d.avoid} onChange={(avoid) => up({ avoid })} />{text("avoid_notes", "Outros a evitar")}</Ask>
        {text("care", "Cuidados durante a aula", "Ex.: apoio lombar, pausas curtas")}
        {text("plan_notes", "Condutas e progressão", "", 4)}
        {text("student_goal", "Objetivo que o aluno pode ver (opcional)", "Ex.: fortalecer o core e aliviar a lombar")}
        <Ask q="Reavaliar em"><div className="grid grid-cols-3 gap-2.5">{REEVAL.map((n) => <Chip key={n} on={(d.reeval_days ?? 60) === n} onClick={() => up({ reeval_days: n })}>{n} dias</Chip>)}</div></Ask>
      </div>}
      {step === "assinar" && <div className="space-y-6">
        <AssessmentSummary d={d} first={null} />
        <section className="card space-y-5 ring-1 ring-gold/50">
          <h2 className="font-serif text-2xl">Assinatura da fisioterapeuta</h2>
          <div><label className="label" htmlFor="on">Data da avaliação</label><input id="on" type="date" max={today} className="input" value={d.evaluated_on ?? today} onChange={(e) => up({ evaluated_on: e.target.value })} /></div>
          <div><label className="label" htmlFor="signer">Nome completo</label><input id="signer" className="input" autoComplete="name" maxLength={200} value={sign.name} onChange={(e) => setSign({ ...sign, name: e.target.value })} /></div>
          <div><label className="label" htmlFor="crefito">CREFITO</label><input id="crefito" className="input" maxLength={30} placeholder="Ex.: 3/000000-F" value={sign.crefito} onChange={(e) => setSign({ ...sign, crefito: e.target.value })} /></div>
          <SignaturePad path={sign.path} onChange={(path) => { setErr(null); setSign((x) => ({ ...x, path })); }} />
          <p className="text-sm text-muted">Depois de assinada, a avaliação não muda. Para atualizar, faça uma nova.</p>
        </section>
      </div>}

      {err && <p className="card border-danger/50 bg-[#fdf3f1] text-sm text-danger" role="alert">{err}</p>}
      <div className="sticky bottom-[calc(4rem+env(safe-area-inset-bottom))] z-10 -mx-5 flex gap-2.5 border-t border-line bg-bg/90 px-5 py-3 backdrop-blur-lg md:bottom-0">
        {i > 0 && <button type="button" className="btn-soft flex-1" onClick={() => go(i - 1)}><ChevronLeft size={18} aria-hidden /> Voltar</button>}
        {step !== "assinar" ? <button type="button" className="btn-primary flex-[2]" onClick={next}>Continuar <ChevronRight size={18} aria-hidden /></button>
          : <button type="button" className="btn-primary flex-[2]" disabled={pending || !ready} onClick={finish}><Check size={18} aria-hidden /> {pending ? "Assinando…" : "Assinar avaliação"}</button>}
      </div>
    </div>
  );
}

function Ask({ q, before, children }: { q: string; before?: string; children: React.ReactNode }) {
  return <section className="space-y-3"><div><h2 className="font-serif text-xl leading-snug">{q}</h2>{before && <p className="text-sm text-muted">Antes: {before}</p>}</div>{children}</section>;
}
/** Uma linha, um toque. Tocar de novo limpa. */
function Scale({ label: l, levels, value, before, onChange }: { label: string; levels: Opts; value?: string; before?: string; onChange: (v?: string) => void }) {
  return (
    <div className="space-y-2 py-3.5" role="group" aria-label={l}>
      <p className="flex justify-between gap-3 font-medium leading-snug">{l}{before && <span className="shrink-0 text-sm font-normal text-muted">Antes: {label(levels, before)}</span>}</p>
      <div className="flex gap-2">
        {levels.map(([id, t]) => (
          <button key={id} type="button" aria-pressed={value === id} onClick={() => onChange(value === id ? undefined : id)}
            className={`min-h-11 flex-1 rounded-xl border px-1.5 text-sm leading-tight transition active:scale-[.98] ${value === id ? "border-brand bg-brand font-medium text-brand-ink" : "border-line bg-card"}`}>{t}</button>
        ))}
      </div>
    </div>
  );
}
