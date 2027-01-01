"use client";
import { scrollToTop } from "@/lib/page-scroll";
import { useState, useTransition } from "react";
import { Eye, EyeOff, FileText, Trash2 } from "lucide-react";
import { ReportButtons } from "@/components/report-buttons";
import { SignaturePad } from "@/components/signature-pad";
import { Pill } from "@/components/ui";
import { addDays, shortDate } from "@/lib/format";
import { useUnsaved } from "@/lib/nav-memory";
import { datesOf, viewLabel, VIEWS, type PosturePhoto } from "@/lib/posture";
import { SECTIONS, type Report, type Section } from "@/lib/report";
import { dateTimeBR } from "@/lib/studio";
import { createReport, deleteReport, shareReport } from "../../actions";

const ABOUT: Record<Section, string> = {
  goal: "O objetivo que o aluno já vê no app", attendance: "Presenças por mês no período", pain: "Gráfico e regiões de todas as sessões do período",
  measures: "Postura, mobilidade, força e testes das avaliações assinadas", photos: "Antes e depois, só das datas já liberadas ao aluno",
  notes: "Só os que você marcou para o aluno ver", diagnosis: "O texto da última avaliação assinada no período",
};

export function ReportList({ clientId, reports }: { clientId: string; reports: Report[] }) {
  return <section className="space-y-3"><h2 className="font-serif text-2xl">Relatórios guardados</h2><ul className="space-y-3">{reports.map((r) => <Item key={r.id} clientId={clientId} r={r} />)}</ul></section>;
}
function Item({ clientId, r }: { clientId: string; r: Report }) {
  const [ask, setAsk] = useState(false);
  const [err, setErr] = useState<string | null>(null);
  const [busy, start] = useTransition();
  const run = (fn: () => Promise<{ error?: string }>) => start(async () => { const x = await fn().catch(() => ({ error: "Sem conexão. Tente novamente." })); setErr(x.error ?? null); setAsk(false); });
  const inside = SECTIONS.filter(([k]) => r.data[k]).map(([, t]) => t.toLowerCase()).concat(r.data.message ? ["mensagem"] : []).join(", ");
  return (
    <li className="card space-y-4">
      <div className="flex items-start justify-between gap-3"><div><p className="font-serif text-xl leading-tight">{shortDate(r.starts_on)} a {shortDate(r.ends_on)}</p><p className="mt-1 text-sm text-muted">Criado em {dateTimeBR(r.created_at)}</p></div>{r.shared_at ? <Pill tone="ok">Aluno vê</Pill> : <Pill>Só o estúdio</Pill>}</div>
      <p className="text-sm text-muted">Inclui {inside || "só a identificação: não havia registros no período"}.</p>
      <ReportButtons report={r} main={r.shared_at ? "btn-soft" : "btn-primary"} />
      {ask ? <div className="space-y-3 rounded-2xl bg-bg p-4"><p className="text-sm">Apagar este relatório? Ele também some para o aluno.</p><div className="flex gap-2"><button type="button" className="btn flex-1" onClick={() => setAsk(false)}>Voltar</button><button type="button" className="btn flex-1 bg-danger text-white" disabled={busy} onClick={() => run(() => deleteReport(r.id, clientId))}>{busy ? "Apagando…" : "Apagar"}</button></div></div>
        : <div className="flex gap-2 border-t border-line pt-3"><button type="button" className="btn flex-1 text-sm text-brand" disabled={busy} onClick={() => run(() => shareReport(r.id, clientId, !r.shared_at))}>{r.shared_at ? <><EyeOff size={17} aria-hidden /> Esconder do aluno</> : <><Eye size={17} aria-hidden /> Mostrar ao aluno</>}</button><button type="button" className="btn size-12 px-0 text-danger" aria-label="Apagar relatório" onClick={() => setAsk(true)}><Trash2 size={17} aria-hidden /></button></div>}
      {err && <p role="alert" className="text-sm text-danger">{err}</p>}
    </li>
  );
}

export function ReportForm({ clientId, today, joined, start, goal, photos, signer }: { clientId: string; today: string; joined: string; start: string; goal: boolean; photos: PosturePhoto[]; signer: { name: string; crefito: string } }) {
  const dates = datesOf(photos);
  const [f, setF] = useState({ starts: start, ends: today, before: dates[0] ?? "", after: dates[dates.length - 1] ?? "", message: "", ...signer, path: "" });
  const [on, setOn] = useState<string[]>(["goal", "attendance", "pain", "measures", "notes"]);
  const [res, setRes] = useState<{ error?: string; ok?: boolean } | null>(null);
  const [dirty, setDirty] = useState(false);
  const [busy, run] = useTransition();
  const [made, setMade] = useState(0); // recomeça o quadro de assinatura a cada relatório
  useUnsaved(dirty);
  const set = (x: Partial<typeof f>) => { setF({ ...f, ...x }); setDirty(true); setRes(null); };
  const pairs = VIEWS.filter(([v]) => f.before !== f.after && [f.before, f.after].every((d) => photos.some((p) => p.taken_on === d && p.view === v)));
  const off: Partial<Record<Section, string>> = { goal: goal ? undefined : "Nenhum objetivo escrito para o aluno", photos: dates.length > 1 ? undefined : "Libere ao aluno fotos de duas datas" };
  const period = (n: number) => { const s = n ? addDays(today, -n) : joined; set({ starts: s > today ? today : s, ends: today }); };
  const submit = () => run(async () => {
    const r = await createReport(clientId, { ...f, path: f.path.trim(), sections: on.filter((x) => !off[x as Section]) }).catch(() => ({ error: "Sem conexão. Tente novamente." }));
    setRes(r);
    if (!r.error) { setF({ ...f, message: "", path: "" }); setDirty(false); setMade((n) => n + 1); scrollToTop("smooth"); }
  });
  return (
    <section className="card space-y-6">
      <div><h2 className="font-serif text-2xl">Novo relatório</h2><p className="mt-1 text-sm text-muted">Reúne só o que já está registrado. O aluno não vê até você liberar.</p>
        {res?.ok && <p role="status" className="mt-3 text-sm text-ok">Relatório guardado no topo desta tela. Confira o PDF antes de mostrar ao aluno.</p>}</div>
      <fieldset className="space-y-3"><legend className="label">Período</legend>
        <div className="grid grid-cols-3 gap-2">{([[30, "30 dias"], [90, "90 dias"], [0, "Desde o início"]] as const).map(([n, t]) => <button key={n} type="button" className="btn-soft px-2 text-sm" onClick={() => period(n)}>{t}</button>)}</div>
        <div className="grid gap-3 sm:grid-cols-2"><div><label className="label" htmlFor="starts">De</label><input id="starts" type="date" className="input" max={f.ends} value={f.starts} onChange={(e) => set({ starts: e.target.value })} /></div><div><label className="label" htmlFor="ends">Até</label><input id="ends" type="date" className="input" max={today} value={f.ends} onChange={(e) => set({ ends: e.target.value })} /></div></div>
      </fieldset>
      <fieldset><legend className="label">O que incluir</legend>
        <ul className="divide-y divide-line rounded-2xl border border-line">{SECTIONS.map(([k, t]) => (
          <li key={k}><label className={`flex min-h-14 items-center gap-3.5 px-4 py-3 ${off[k] ? "opacity-55" : "cursor-pointer"}`}><input type="checkbox" className="size-5 shrink-0 accent-brand" disabled={!!off[k]} checked={!off[k] && on.includes(k)} onChange={(e) => { setOn(e.target.checked ? [...on, k] : on.filter((x) => x !== k)); setDirty(true); setRes(null); }} /><span><span className="block font-medium leading-snug">{t}</span><span className="block text-sm leading-snug text-muted">{off[k] ?? ABOUT[k]}</span></span></label></li>))}</ul>
      </fieldset>
      {on.includes("photos") && !off.photos && <div className="space-y-2"><div className="grid grid-cols-2 gap-3">{([["before", "Antes"], ["after", "Depois"]] as const).map(([k, t]) => <div key={k}><label className="label" htmlFor={k}>{t}</label><select id={k} className="input px-2" value={f[k]} onChange={(e) => set({ [k]: e.target.value })}>{dates.map((d) => <option key={d} value={d}>{shortDate(d)}</option>)}</select></div>)}</div>
        <p className={`text-sm ${pairs.length ? "text-muted" : "text-danger"}`}>{pairs.length ? `Entram: ${pairs.map(([v]) => viewLabel(v).toLowerCase()).join(", ")}.` : "Essas datas não têm fotos na mesma posição."}</p></div>}
      <div><label className="label" htmlFor="message">Mensagem da Sara (opcional)</label><textarea id="message" rows={4} maxLength={4000} className="input h-auto py-3" value={f.message} onChange={(e) => set({ message: e.target.value })} placeholder="Escreva com suas palavras para o aluno ou para o médico" /></div>
      <div className="grid gap-3 sm:grid-cols-2"><div><label className="label" htmlFor="r-name">Seu nome completo</label><input id="r-name" className="input" maxLength={200} value={f.name} onChange={(e) => set({ name: e.target.value })} /></div><div><label className="label" htmlFor="r-crefito">CREFITO</label><input id="r-crefito" className="input" maxLength={30} placeholder="Ex.: 3/000000-F" value={f.crefito} onChange={(e) => set({ crefito: e.target.value })} /></div></div>
      <div className="max-w-md"><p className="label">Assinatura (opcional)</p><SignaturePad key={made} path={f.path} onChange={(path) => set({ path })} /></div>
      {res?.error && <p role="alert" className="text-sm text-danger">{res.error}</p>}
      <button type="button" className="btn-primary h-14 w-full text-base" disabled={busy} onClick={submit}><FileText size={19} aria-hidden /> {busy ? "Montando…" : "Criar relatório"}</button>
    </section>
  );
}
