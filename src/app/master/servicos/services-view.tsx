"use client";
import { useState } from "react";
import Link from "next/link";
import { ChevronRight, Inbox, Plus } from "lucide-react";
import { ActionForm, Submit, type ActionResult } from "@/components/action-form";
import { Avatar, EmptyState, PageHeader, Pill, SectionTitle } from "@/components/ui";
import { brl, hhmm, shortDate } from "@/lib/format";
import { dateTimeBR, REQUEST_STATUS, SERVICE_COLORS, serviceColor, type Service } from "@/lib/studio";
import { useBackStep, useKept } from "@/lib/nav-memory";
import { answerRequest, savePlans, saveService } from "../manage-actions";

export type Req = { id: string; client_id: string; service_name: string; color: string; message: string | null; status: string; class_date: string | null; start_time: string | null; reply: string | null; created_at: string; studio_services: { kind: string } | null; clients: { full_name: string | null; email: string; phone: string | null; photo_path: string | null } | null };
const nameOf = (r: Req) => r.clients?.full_name || r.clients?.email || "Aluno";

export function ServicesView({ services, requests, plans }: { services: Service[]; requests: Req[]; plans: { weekly_sessions: number; price_cents: number }[] }) {
  const [edit, setEdit] = useState<Service | "new" | null>(null);
  const [tab, setTab] = useKept<"pedidos" | "servicos">("tab", "pedidos");
  useBackStep(edit ? () => setEdit(null) : null);
  if (edit) return <ServiceForm s={edit === "new" ? null : edit} onClose={() => setEdit(null)} />;
  const open = requests.filter((r) => r.status === "pendente"), rest = requests.filter((r) => r.status !== "pendente");
  return (
    <div className="space-y-6">
      <PageHeader title="Serviços" sub="Pedidos dos alunos, valores e divulgação." action={tab === "servicos" ? <button className="btn-primary" onClick={() => setEdit("new")}><Plus size={18} aria-hidden /> Novo</button> : undefined} />
      <div className="seg" role="tablist"><button role="tab" aria-selected={tab === "pedidos"} className="seg-item" onClick={() => setTab("pedidos")}>Pedidos{open.length > 0 && ` (${open.length})`}</button><button role="tab" aria-selected={tab === "servicos"} className="seg-item" onClick={() => setTab("servicos")}>Serviços e valores</button></div>
      {tab === "pedidos" ? (
        <>
          {open.length === 0 ? <EmptyState icon={<Inbox />} title="Nenhum pedido em aberto">Quando um aluno pedir uma sessão, ela aparece aqui.</EmptyState> : <ul className="space-y-3">{open.map((r) => <li key={r.id}><RequestCard r={r} /></li>)}</ul>}
          {rest.length > 0 && <section><SectionTitle>Respondidos</SectionTitle><ul className="card divide-y divide-line p-0">{rest.map((r) => (
            <li key={r.id} className="px-5 py-3.5"><div className="flex items-center gap-3"><span className={`h-9 w-1 rounded-full ${serviceColor(r.color).bg}`} aria-hidden /><Link href={`/master/alunos/${r.client_id}`} className="min-w-0 flex-1"><span className="block font-medium">{nameOf(r)}</span><span className="block text-sm text-muted">{r.service_name}{r.class_date && ` · ${shortDate(r.class_date).slice(0, 5)} às ${hhmm(r.start_time!)}`}</span></Link><Pill tone={REQUEST_STATUS[r.status].tone}>{REQUEST_STATUS[r.status].label}</Pill></div>
              {r.status === "confirmado" && <div className="mt-1 flex gap-1 pl-4">{(["concluido", "cancelado"] as const).map((s) => <ActionForm key={s} action={answerRequest} className=""><input type="hidden" name="id" value={r.id} /><input type="hidden" name="status" value={s} /><Submit className={`btn h-11 px-3 text-sm ${s === "concluido" ? "text-brand" : "text-muted"}`} pendingText="…">{s === "concluido" ? "Concluir" : "Cancelar"}</Submit></ActionForm>)}</div>}</li>))}</ul></section>}
        </>
      ) : (
        <>
          <ActionForm action={savePlans} className="card space-y-4">
            <div><h2 className="font-serif text-2xl">Mensalidades do Pilates</h2><p className="text-sm text-muted">Usadas no cadastro, no contrato e mostradas aos alunos.</p></div>
            <div className="grid grid-cols-3 gap-3">{plans.map((p) => <div key={p.weekly_sessions}><label className="label" htmlFor={`p${p.weekly_sessions}`}>{p.weekly_sessions}x semana</label><input id={`p${p.weekly_sessions}`} name={`p${p.weekly_sessions}`} inputMode="decimal" required className="input px-3" defaultValue={(p.price_cents / 100).toFixed(2).replace(".", ",")} /></div>)}</div>
            <Submit className="btn-soft w-full">Salvar valores</Submit>
          </ActionForm>
          <ul className="card divide-y divide-line p-0">{services.map((s) => (
            <li key={s.id}><button className={`flex min-h-16 w-full items-center gap-3.5 px-5 py-3.5 text-left ${s.active ? "" : "opacity-60"}`} onClick={() => setEdit(s)}><span className={`size-10 shrink-0 rounded-2xl ${serviceColor(s.color).bg}`} aria-hidden /><span className="min-w-0 flex-1"><span className="block font-medium">{s.name}</span><span className="block text-sm text-muted">{s.name === "Pilates" ? "Planos mensais" : s.price_cents != null ? brl(s.price_cents) : "Sob consulta"}{s.duration_min && ` · ${s.duration_min} min`}</span></span>{!s.active && <Pill>Oculto</Pill>}<ChevronRight size={18} className="text-muted/60" aria-hidden /></button></li>))}</ul>
        </>
      )}
    </div>
  );
}
function RequestCard({ r }: { r: Req }) {
  const [mode, setMode] = useState<"confirmado" | "recusado" | null>(null);
  const product = r.studio_services?.kind === "produto", k = serviceColor(r.color);
  return (
    <article className="card space-y-4">
      <div className="flex items-center gap-3.5"><Avatar name={nameOf(r)} photo={r.clients?.photo_path} /><div className="min-w-0 flex-1"><Link href={`/master/alunos/${r.client_id}`} className="font-medium">{nameOf(r)}</Link><p className="text-sm text-muted">{dateTimeBR(r.created_at)}</p></div><span className={`rounded-full px-3 py-1.5 text-xs font-medium ${k.soft} ${k.text}`}>{r.service_name}</span></div>
      {r.message && <p className="rounded-2xl bg-bg px-4 py-3">{r.message}</p>}
      {mode ? (
        <ActionForm action={answerRequest}>
          <input type="hidden" name="id" value={r.id} /><input type="hidden" name="status" value={mode} /><input type="hidden" name="needs_time" value={product ? "0" : "1"} />
          {mode === "confirmado" && !product && <div className="grid grid-cols-2 gap-3"><div><label className="label" htmlFor={`d-${r.id}`}>Data</label><input id={`d-${r.id}`} name="date" type="date" required className="input" /></div><div><label className="label" htmlFor={`t-${r.id}`}>Horário</label><input id={`t-${r.id}`} name="time" type="time" required className="input" /></div></div>}
          <div><label className="label" htmlFor={`m-${r.id}`}>Recado para o aluno {mode === "confirmado" && "(opcional)"}</label><textarea id={`m-${r.id}`} name="reply" rows={2} maxLength={500} required={mode === "recusado"} className="input h-auto py-3" /></div>
          <div className="flex gap-2"><button type="button" className="btn flex-1" onClick={() => setMode(null)}>Voltar</button><Submit className="btn-primary flex-1" pendingText="Enviando…">{mode === "confirmado" ? "Confirmar" : "Responder"}</Submit></div>
        </ActionForm>
      ) : <div className="flex gap-2"><button className="btn flex-1 whitespace-nowrap px-2 text-muted" onClick={() => setMode("recusado")}>Não disponível</button><button className="btn-primary flex-1 whitespace-nowrap px-2" onClick={() => setMode("confirmado")}>{product ? "Confirmar" : "Marcar horário"}</button></div>}
    </article>
  );
}
function ServiceForm({ s, onClose }: { s: Service | null; onClose: () => void }) {
  const save = async (p: ActionResult, fd: FormData) => { const r = await saveService(p, fd); if (r?.ok) onClose(); return r; };
  const check = (n: string, l: string, d: boolean) => <label className="flex min-h-11 items-center gap-3"><input type="checkbox" name={n} defaultChecked={d} className="size-5 accent-brand" />{l}</label>;
  return (
    <div className="space-y-5">
      <PageHeader title={s ? s.name : "Novo serviço"} />
      <ActionForm action={save} className="card space-y-4">
        {s && <input type="hidden" name="id" value={s.id} />}
        <div><label className="label" htmlFor="name">Nome</label><input id="name" name="name" required maxLength={120} className="input" defaultValue={s?.name} /></div>
        <div><label className="label" htmlFor="description">Descrição</label><textarea id="description" name="description" rows={3} maxLength={600} className="input h-auto py-3" defaultValue={s?.description ?? ""} /></div>
        <div className="grid grid-cols-2 gap-3"><div><label className="label" htmlFor="kind">Tipo</label><select id="kind" name="kind" className="input" defaultValue={s?.kind}><option value="servico">Serviço</option><option value="produto">Produto</option></select></div><div><label className="label" htmlFor="cta">Texto do botão</label><input id="cta" name="cta" maxLength={60} className="input" defaultValue={s?.cta ?? "Agende seu horário"} /></div></div>
        <div className="grid grid-cols-2 gap-3"><div><label className="label" htmlFor="price">Valor (R$)</label><input id="price" name="price" inputMode="decimal" className="input" placeholder="Sob consulta" defaultValue={s?.price_cents != null ? (s.price_cents / 100).toFixed(2).replace(".", ",") : ""} /></div><div><label className="label" htmlFor="duration_min">Duração (min)</label><input id="duration_min" name="duration_min" type="number" min={5} max={480} className="input" defaultValue={s?.duration_min ?? ""} /></div></div>
        <fieldset><legend className="label">Cor</legend><div className="flex flex-wrap gap-3">{Object.entries(SERVICE_COLORS).map(([k, v]) => <label key={k} className="cursor-pointer"><input type="radio" name="color" value={k} defaultChecked={(s?.color ?? "azul") === k} className="peer sr-only" /><span className={`block size-11 rounded-full ring-offset-2 peer-checked:ring-2 peer-checked:ring-ink peer-focus-visible:outline-2 ${v.bg}`} /><span className="sr-only">{v.label}</span></label>)}</div></fieldset>
        {check("active", "Mostrar para os alunos", s?.active ?? true)}{check("bookable", "Aceitar pedidos pelo app", s?.bookable ?? true)}
        <div className="flex gap-2"><button type="button" className="btn flex-1" onClick={onClose}>Voltar</button><Submit className="btn-primary flex-1">Salvar</Submit></div>
      </ActionForm>
    </div>
  );
}
