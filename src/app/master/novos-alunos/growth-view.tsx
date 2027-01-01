"use client";
import { useState, useTransition } from "react";
import Link from "next/link";
import { ExternalLink, HeartHandshake, Inbox, MessageCircle, Trash2, UserPlus } from "lucide-react";
import { ActionForm, Submit } from "@/components/action-form";
import { CopyButton } from "@/components/copy-button";
import { EmptyState, PageHeader, Pill, SectionTitle } from "@/components/ui";
import { firstName, phoneBR } from "@/lib/format";
import { useKept } from "@/lib/nav-memory";
import { dateTimeBR, TRIAL_PERIOD, TRIAL_STATUS, WEEKDAYS, type Trial } from "@/lib/studio";
import { waLink } from "@/lib/wa";
import { deleteTrial, saveGrowth, setTrialStatus } from "./actions";

export type GrowthSettings = { trial_enabled: boolean; trial_note: string | null; crefito: string | null; referral_note: string | null; google_review_url: string | null; review_milestone: number };

export function GrowthView({ settings: s, trials, url, qr }: { settings: GrowthSettings; trials: Trial[]; url: string; qr: string }) {
  const [tab, setTab] = useKept<"pedidos" | "pagina">("tab", "pedidos");
  const open = trials.filter((t) => !["aluno", "encerrado"].includes(t.status)), closed = trials.filter((t) => ["aluno", "encerrado"].includes(t.status));
  return (
    <div className="space-y-6">
      <PageHeader title="Novos alunos" sub="Aula experimental, indicações e avaliações." />
      <div className="seg" role="tablist"><button role="tab" aria-selected={tab === "pedidos"} className="seg-item" onClick={() => setTab("pedidos")}>Pedidos{open.length > 0 && ` (${open.length})`}</button><button role="tab" aria-selected={tab === "pagina"} className="seg-item" onClick={() => setTab("pagina")}>Página e convites</button></div>
      {tab === "pedidos" ? (
        <>
          {!s.trial_enabled && <button className="card w-full border-gold/45 bg-gold-soft text-left" onClick={() => setTab("pagina")}><span className="block font-medium">A página ainda está fechada</span><span className="block text-sm text-muted">Confira a prévia e abra em Página e convites.</span></button>}
          {open.length === 0 ? <EmptyState icon={<Inbox />} title="Nenhum pedido em aberto">Os pedidos de aula experimental aparecem aqui.</EmptyState> : <ul className="grid items-start gap-3 lg:grid-cols-2">{open.map((t) => <li key={t.id}><TrialCard t={t} /></li>)}</ul>}
          {closed.length > 0 && <section><SectionTitle>Finalizados</SectionTitle><ul className="grid items-start gap-3 lg:grid-cols-2">{closed.map((t) => <li key={t.id}><TrialCard t={t} /></li>)}</ul></section>}
        </>
      ) : <Page s={s} url={url} qr={qr} />}
    </div>
  );
}

function TrialCard({ t }: { t: Trial }) {
  const [pending, start] = useTransition();
  const [error, setError] = useState<string | null>(null);
  const [confirm, setConfirm] = useState(false);
  const run = (fn: () => Promise<{ error?: string }>) => start(async () => { const r = await fn(); setError(r.error ?? null); });
  const text = `Oi, ${firstName(t.name)}! Aqui é do Studio Sara Zorzi. Recebemos seu pedido de aula experimental. Vamos combinar o dia e o horário?`;
  return (
    <article className="card space-y-4" aria-busy={pending}>
      <div className="flex items-start justify-between gap-3"><div className="min-w-0"><p className="break-words font-serif text-2xl leading-tight">{t.name}</p><p className="mt-0.5 text-sm text-muted">{phoneBR(t.phone)} · {dateTimeBR(t.created_at)}</p></div><Pill tone={TRIAL_STATUS[t.status].tone}>{TRIAL_STATUS[t.status].label}</Pill></div>
      <p className="text-sm">{TRIAL_PERIOD[t.period]}{t.days.length > 0 && ` · ${t.days.map((d) => WEEKDAYS[d]).join(", ")}`}{t.experience && ` · ${t.experience === "nunca" ? "Nunca fez Pilates" : "Já fez Pilates"}`}</p>
      {t.referrer && <Link href={`/master/alunos/${t.referrer.id}`} className="flex min-h-11 items-center gap-2 rounded-2xl bg-gold-soft px-4 text-sm font-medium text-accent"><HeartHandshake size={17} aria-hidden /> Indicação de {t.referrer.full_name || t.referrer.email}</Link>}
      <div className="grid grid-cols-2 gap-2">
        <a className="btn-primary px-2" target="_blank" rel="noreferrer" href={waLink(t.phone, text)} onClick={() => { if (t.status === "novo") run(() => setTrialStatus(t.id, "contato")); }}><MessageCircle size={18} aria-hidden /> Chamar</a>
        <Link className="btn-soft px-2" href={`/master/alunos?novo=1&pedido=${t.id}`}><UserPlus size={18} aria-hidden /> Cadastrar</Link>
      </div>
      <div className="flex items-end gap-2">
        <div className="flex-1"><label className="label" htmlFor={`s-${t.id}`}>Situação</label><select id={`s-${t.id}`} className="input" value={t.status} disabled={pending} onChange={(e) => { const v = e.target.value; run(() => setTrialStatus(t.id, v)); }}>{Object.entries(TRIAL_STATUS).map(([k, v]) => <option key={k} value={k}>{v.label}</option>)}</select></div>
        {!confirm && <button type="button" className="grid size-12 place-items-center rounded-2xl text-muted" aria-label={`Apagar o pedido de ${t.name}`} onClick={() => setConfirm(true)}><Trash2 size={18} /></button>}
      </div>
      {confirm && <div className="flex items-center gap-2 rounded-2xl bg-bg p-2 pl-4 text-sm"><span className="flex-1">Apagar de vez?</span><button type="button" className="btn h-11 px-3" onClick={() => setConfirm(false)}>Não</button><button type="button" className="btn h-11 px-3 text-danger" disabled={pending} onClick={() => run(() => deleteTrial(t.id))}>Apagar</button></div>}
      {error && <p role="alert" className="text-sm text-danger">{error}</p>}
    </article>
  );
}

function Page({ s, url, qr }: { s: GrowthSettings; url: string; qr: string }) {
  const [on, setOn] = useState(s.trial_enabled);
  return (
    <div className="grid items-start gap-6 lg:grid-cols-2">
      <ActionForm action={saveGrowth} className="space-y-6">
        <section className="card space-y-4">
          <h2 className="font-serif text-2xl">Página de aula experimental</h2>
          <label className="flex min-h-12 items-center gap-3.5"><input type="checkbox" name="trial_enabled" defaultChecked={s.trial_enabled} onChange={(e) => setOn(e.target.checked)} className="size-5 shrink-0 accent-brand" /><span><span className="block font-medium leading-snug">Aberta ao público</span><span className="block text-sm text-muted">Fechada, só você vê a prévia</span></span></label>
          <div><label className="label" htmlFor="crefito">CREFITO da Sara</label><input id="crefito" name="crefito" required={on} maxLength={30} className="input" placeholder="Ex.: 3/000000-F" defaultValue={s.crefito ?? ""} /><p className="mt-1.5 text-xs text-muted">O conselho exige o número em toda divulgação.</p></div>
          <Area l="Texto sobre a aula (opcional)" n="trial_note" d={s.trial_note} ph="Ex.: Venha com roupa confortável." hint="O código de ética limita a divulgação de preços. Prefira combinar o valor pelo WhatsApp." />
        </section>
        <section className="card space-y-4">
          <h2 className="font-serif text-2xl">Indique um amigo</h2>
          <Area l="Recado para quem indica (opcional)" n="referral_note" d={s.referral_note} hint="Vazio, o app não promete nada em troca." />
        </section>
        <section className="card space-y-4">
          <h2 className="font-serif text-2xl">Avaliação no Google</h2>
          <div><label className="label" htmlFor="google_review_url">Link de avaliação</label><input id="google_review_url" name="google_review_url" type="url" pattern="https://(g\.page|share\.google|maps\.app\.goo\.gl|([a-z]+\.)?google\.com(\.br)?)/.*" title="Link de avaliação copiado do Google" className="input" placeholder="https://g.page/r/…/review" defaultValue={s.google_review_url ?? ""} /><p className="mt-1.5 text-xs text-muted">No Perfil da Empresa no Google, toque em Pedir avaliações e copie o link. Sem ele, o convite não aparece.</p></div>
          <div><label className="label" htmlFor="review_milestone">Convidar depois de quantas aulas</label><input id="review_milestone" name="review_milestone" type="number" min={1} max={500} required className="input" defaultValue={s.review_milestone} /><p className="mt-1.5 text-xs text-muted">Todos que chegam ao marco recebem o convite, uma vez. O Google proíbe dar algo em troca.</p></div>
        </section>
        <Submit>Salvar</Submit>
      </ActionForm>
      <section className="card space-y-4 text-center">
        <h2 className="font-serif text-2xl">Link para o Instagram</h2>
        {/* eslint-disable-next-line @next/next/no-img-element */}
        <img src={qr} alt="QR Code da página de aula experimental" className="mx-auto size-48" />
        <p className="break-all text-sm text-muted">{url}</p>
        <CopyButton text={url} className="btn-soft w-full">Copiar link</CopyButton>
        <a href="/aula-experimental" target="_blank" className="btn w-full text-brand"><ExternalLink size={18} aria-hidden /> {s.trial_enabled ? "Abrir a página" : "Ver a prévia"}</a>
      </section>
    </div>
  );
}
function Area({ l, n, d, ph, hint }: { l: string; n: string; d: string | null; ph?: string; hint: string }) {
  return <div><label className="label" htmlFor={n}>{l}</label><textarea id={n} name={n} rows={3} maxLength={300} defaultValue={d ?? ""} placeholder={ph} className="input h-auto py-3" /><p className="mt-1.5 text-xs text-muted">{hint}</p></div>;
}
