"use client";
import { useEffect, useState } from "react";
import Link from "next/link";
import { CalendarHeart, ChevronLeft, ChevronRight, Plus, Trash2 } from "lucide-react";
import { ActionForm, Submit, type ActionResult } from "@/components/action-form";
import { ClosureLegend, YearCalendar } from "@/components/year-calendar";
import { EmptyState, PageHeader, Pill, SectionTitle } from "@/components/ui";
import { shortDate, listDate } from "@/lib/format";
import { bridgeOf, CLOSURE_KINDS, closureDates, type Closure } from "@/lib/studio";
import { useBackStep } from "@/lib/nav-memory";
import { closureImpact, deleteClosure, saveClosure } from "../manage-actions";

export function CalendarView({ year, today, closures, givesDefault }: { year: number; today: string; closures: Closure[]; givesDefault: boolean }) {
  const [edit, setEdit] = useState<Closure | "new" | null>(null);
  const [showPast, setShowPast] = useState(false);
  const [saved, setSaved] = useState<string | null>(null);
  const past = closures.filter((c) => c.ends_on < today), list = showPast ? closures : closures.filter((c) => c.ends_on >= today);
  const pending = closures.filter((c) => !c.blocks && c.ends_on >= today).length;
  useBackStep(edit ? () => setEdit(null) : null);
  if (edit) return <ClosureForm c={edit === "new" ? null : edit} today={today} givesDefault={givesDefault} onClose={(m) => { setEdit(null); setSaved(m ?? null); }} />;
  return (
    <div className="space-y-6">
      <PageHeader title="Calendário" sub="Feriados, emendas e férias. Os alunos veem estas datas." action={<button className="btn-primary" onClick={() => { setSaved(null); setEdit("new"); }}><Plus size={18} aria-hidden /> Data</button>} />
      {saved && <p role="status" className="rounded-2xl bg-ok/10 px-4 py-3 text-sm text-ok">{saved}</p>}
      <div className="flex items-center justify-between"><Link className="btn-soft size-12 px-0" aria-label="Ano anterior" href={`?ano=${year - 1}`}><ChevronLeft size={20} /></Link><p className="font-serif text-3xl">{year}</p><Link className="btn-soft size-12 px-0" aria-label="Próximo ano" href={`?ano=${year + 1}`}><ChevronRight size={20} /></Link></div>
      {pending > 0 && <p className="rounded-2xl border border-gold/45 bg-gold-soft px-4 py-3 text-sm">{pending === 1 ? "Uma data precisa" : `${pending} datas precisam`} da sua decisão. Enquanto isso, a agenda continua aberta nelas.</p>}
      <section>
        <SectionTitle icon={<CalendarHeart />}>Datas</SectionTitle>
        {list.length === 0 ? <EmptyState title="Nenhuma data cadastrada">Toque em Data para incluir feriados, emendas ou férias.</EmptyState> : (
          <ul className="card divide-y divide-line p-0">
            {list.map((c) => (
              <li key={c.id}><button className="flex min-h-16 w-full items-center gap-3.5 px-5 py-3.5 text-left transition active:bg-brand-soft/70" onClick={() => { setSaved(null); setEdit(c); }}>
                <span className={`h-10 w-1 shrink-0 rounded-full ${c.blocks ? CLOSURE_KINDS[c.kind].dot : "bg-line"}`} aria-hidden />
                <span className="min-w-0 flex-1"><span className="block font-medium leading-snug">{c.title}</span><span className="block text-sm text-muted">{c.ends_on > c.starts_on ? closureDates(c) : listDate(c.starts_on)}</span></span>
                {c.blocks ? <Pill tone={CLOSURE_KINDS[c.kind].tone}>Fechado</Pill> : <Pill tone="gold">Decidir</Pill>}
              </button></li>
            ))}
          </ul>
        )}
        {past.length > 0 && <button className="btn mt-2 w-full text-sm text-muted" onClick={() => setShowPast(!showPast)}>{showPast ? "Ocultar datas passadas" : `Ver ${past.length} ${past.length === 1 ? "data passada" : "datas passadas"}`}</button>}
      </section>
      <section className="space-y-3"><SectionTitle>Ano inteiro</SectionTitle><ClosureLegend closures={closures} /><YearCalendar year={year} today={today} closures={closures} /></section>
    </div>
  );
}

function ClosureForm({ c, today, givesDefault, onClose }: { c: Closure | null; today: string; givesDefault: boolean; onClose: (msg?: string) => void }) {
  const [title, setTitle] = useState(c?.title ?? "");
  const [starts, setStarts] = useState(c?.starts_on ?? "");
  const [ends, setEnds] = useState(c?.ends_on ?? "");
  const [blocks, setBlocks] = useState(c?.blocks ?? true);
  const [kind, setKind] = useState(c?.kind ?? "emenda");
  const [withBridge, setWithBridge] = useState(true);
  const [announce, setAnnounce] = useState(false);
  const [msg, setMsg] = useState<string | null>(null);
  const [impact, setImpact] = useState(0);
  const [ask, setAsk] = useState(false);
  const end = ends >= starts ? ends : starts;
  // Feriado na quinta ou na terça: a emenda fecha junto, em uma data própria do calendário.
  const bridge = !c && blocks && starts ? bridgeOf(kind, starts, end) : null, on = bridge && withBridge ? bridge : null;
  const first = on && on < starts ? on : starts, last = on && on > end ? on : end;
  useEffect(() => {
    let live = true;
    const id = setTimeout(() => { if (first) closureImpact(first, last).then((n) => live && setImpact(n)).catch(() => {}); }, 250);
    return () => { live = false; clearTimeout(id); };
  }, [first, last]);
  const auto = starts ? `Informamos que não haverá aula de Pilates ${last > first ? `de ${shortDate(first).slice(0, 5)} a ${shortDate(last).slice(0, 5)}` : `no dia ${shortDate(starts).slice(0, 5)}`}${title ? `, ${title}` : ""}. Bom descanso!` : "";
  const save = async (p: ActionResult, fd: FormData) => { const r = await saveClosure(p, fd); if (r?.ok) onClose(r.ok); return r; };
  return (
    <div className="space-y-5">
      <PageHeader title={c ? "Editar data" : "Nova data"} />
      <ActionForm action={save} className="card space-y-4">
        {c && <input type="hidden" name="id" value={c.id} />}
        <div><label className="label" htmlFor="title">Nome</label><input id="title" name="title" required maxLength={120} className="input" value={title} onChange={(e) => setTitle(e.target.value)} placeholder="Ex.: Férias de janeiro" /></div>
        <div><label className="label" htmlFor="kind">Tipo</label><select id="kind" name="kind" className="input" value={kind} onChange={(e) => setKind(e.target.value)}>{Object.entries(CLOSURE_KINDS).map(([k, v]) => <option key={k} value={k}>{v.label}</option>)}</select></div>
        <div className="grid grid-cols-2 gap-3"><div><label className="label" htmlFor="starts">De</label><input id="starts" name="starts" type="date" required min={c ? undefined : today} className="input" value={starts} onChange={(e) => setStarts(e.target.value)} /></div><div><label className="label" htmlFor="ends">Até</label><input id="ends" name="ends" type="date" min={starts} className="input" value={ends} onChange={(e) => setEnds(e.target.value)} /></div></div>
        <Check name="blocks" checked={blocks} onChange={setBlocks} title="Estúdio fechado" sub="Bloqueia agendamentos e reposições nestas datas" />
        {bridge && <Check name="bridge" checked={withBridge} onChange={setWithBridge} title={`Fechar também a emenda, ${listDate(bridge).toLowerCase()}`} sub="Sem aulas e sem reposição nos dois dias" />}
        {blocks && impact > 0 && <p className="rounded-2xl bg-gold-soft px-4 py-3 text-sm text-accent">{impact} {impact === 1 ? "aula marcada sairá" : "aulas marcadas sairão"} da agenda e os alunos serão avisados. Se você reabrir a data, elas voltam.</p>}
        {blocks && <Check name="gives" defaultChecked={c?.gives_makeup ?? givesDefault} title="Dar reposição destas aulas" sub="Cada aluno afetado ganha uma reposição" />}
        <Check name="announce" checked={announce} onChange={setAnnounce} title="Publicar comunicado" sub="Todos os alunos recebem o aviso agora" />
        {announce && <div><label className="label" htmlFor="message">Mensagem</label><textarea id="message" name="message" rows={4} maxLength={2000} required className="input h-auto py-3" value={msg ?? auto} onChange={(e) => setMsg(e.target.value)} /></div>}
        <div><label className="label" htmlFor="note">Observação para os alunos (opcional)</label><input id="note" name="note" maxLength={500} className="input" defaultValue={c?.note ?? ""} placeholder="Ex.: voltamos na segunda, dia 10" /></div>
        <div className="flex gap-2"><button type="button" className="btn flex-1" onClick={() => onClose()}>Voltar</button><Submit className="btn-primary flex-1">Salvar</Submit></div>
      </ActionForm>
      {c && (ask ? <div className="card flex items-center gap-2"><p className="flex-1 text-sm">Remover esta data? As aulas canceladas por ela voltam para a agenda.</p><button className="btn" onClick={() => setAsk(false)}>Não</button><button className="btn bg-danger text-white" onClick={async () => { const r = await deleteClosure(c.id); onClose(r?.ok); }}>Remover</button></div>
        : <button className="btn w-full text-danger" onClick={() => setAsk(true)}><Trash2 size={17} aria-hidden /> Remover do calendário</button>)}
    </div>
  );
}
function Check({ name, title, sub, checked, defaultChecked, onChange }: { name: string; title: string; sub: string; checked?: boolean; defaultChecked?: boolean; onChange?: (v: boolean) => void }) {
  return <label className="flex min-h-12 cursor-pointer items-center gap-3.5"><input type="checkbox" name={name} className="size-5 shrink-0 accent-brand" checked={checked} defaultChecked={defaultChecked} onChange={onChange ? (e) => onChange(e.target.checked) : undefined} /><span><span className="block font-medium leading-snug">{title}</span><span className="block text-sm text-muted">{sub}</span></span></label>;
}
