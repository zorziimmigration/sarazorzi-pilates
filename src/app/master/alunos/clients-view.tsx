"use client";
import { useEffect, useMemo, useState } from "react";
import Link from "next/link";
import { Cake, ClipboardList, QrCode, Search, UserPlus, Users } from "lucide-react";
import { ClientForm, type Client, type Lead, type Plan } from "./client-form";
import { Avatar, EmptyState, LinkRow, PageHeader, Pill } from "@/components/ui";
import { ChargeIntake } from "@/components/charge-intake";
import { shortDate, hhmm } from "@/lib/format";
import { CLIENT_STATUS } from "@/lib/studio";
import { keep, useBackStep, useKept } from "@/lib/nav-memory";
import { waLink } from "@/lib/wa";
import type { IntakeState } from "@/lib/intake";

export type Item = Pick<Client, "id" | "email" | "full_name" | "phone" | "status" | "access_enabled" | "user_id" | "weekly_sessions" | "photo_path"> & { next: string | null; signed: boolean; intake: IntakeState["key"] };
const LABEL = Object.fromEntries(CLIENT_STATUS);
const ENDED = ["inativo", "cancelado"];

export function ClientsView({ clients, plans, birthdays, today, appUrl, qr, openNew, hasTerm, lead }: {
  clients: Item[]; plans: Plan[]; birthdays: { id: string; name: string; day: string; phone: string | null }[]; today: string; appUrl: string; qr: string; openNew: boolean; hasTerm: boolean; lead: Lead | null;
}) {
  const [q, setQ] = useKept("q", "");
  const [tab, setTab] = useKept<"ativos" | "assinar" | "encerrados">("tab", "ativos");
  const [adding, setAdding] = useKept("novo", openNew);
  useEffect(() => { if (openNew) keep("/master/alunos", "novo", false); }, [openNew]); // voltar depois de cadastrar mostra a lista
  useBackStep(adding ? () => setAdding(false) : null);
  const [showQr, setShowQr] = useState(false);
  const groups = useMemo(() => ({
    ativos: clients.filter((c) => !ENDED.includes(c.status)),
    assinar: hasTerm ? clients.filter((c) => !ENDED.includes(c.status) && !c.signed) : [],
    encerrados: clients.filter((c) => ENDED.includes(c.status)),
  }), [clients, hasTerm]);
  const missing = groups.ativos.filter((c) => c.intake !== "ok").length;
  const norm = (s: string) => s.normalize("NFD").replace(/[\u0300-\u036f]/g, "").toLowerCase();
  const list = groups[tab].filter((c) => norm(`${c.full_name ?? ""} ${c.email}`).includes(norm(q)));

  if (adding) return <div className="space-y-5"><PageHeader title="Novo aluno" sub="Depois de cadastrar, você escolhe os horários fixos." /><ClientForm c={null} lead={lead} plans={plans} today={today} onClose={() => setAdding(false)} /></div>;
  return (
    <div className="space-y-5">
      <PageHeader title="Alunos" sub={`${groups.ativos.length} em atividade`} action={
        <div className="flex gap-2"><button className="btn-soft size-12 px-0" onClick={() => setShowQr(!showQr)} aria-expanded={showQr} aria-label="QR Code do aplicativo"><QrCode size={19} /></button><button className="btn-primary" onClick={() => setAdding(true)}><UserPlus size={18} aria-hidden /> Novo</button></div>} />
      {showQr && (
        <div className="card text-center">
          {/* eslint-disable-next-line @next/next/no-img-element */}
          <img src={qr} alt="QR Code para acessar o aplicativo" className="mx-auto size-56" />
          <p className="mt-2 break-all text-sm text-muted">{appUrl}</p>
        </div>
      )}
      {birthdays.length > 0 && (
        <section className="card border-gold/45 bg-gold-soft" aria-label="Aniversariantes">
          <h2 className="flex items-center gap-2.5 font-serif text-xl"><Cake size={19} className="text-accent" aria-hidden /> Aniversários nos próximos 30 dias</h2>
          <ul className="mt-3 space-y-1">
            {birthdays.map((b) => <li key={b.id} className="flex min-h-11 items-center justify-between gap-3"><Link href={`/master/alunos/${b.id}`} className="font-medium">{b.name}</Link>
              {b.day === today.slice(5) ? <a className="inline-flex min-h-11 items-center text-sm font-semibold text-accent" target="_blank" rel="noopener noreferrer" href={waLink(b.phone, `Feliz aniversário, ${b.name.split(" ")[0]}! 🎂 Que seu novo ano seja cheio de saúde. Um abraço, Sara Zorzi`)}>Hoje, parabenizar</a>
                : <span className="text-sm text-muted">{b.day.slice(3)}/{b.day.slice(0, 2)}</span>}</li>)}
          </ul>
        </section>
      )}
      <ul className="card p-0"><LinkRow href="/master/anamneses" icon={<ClipboardList />} title="Fichas de anamnese" sub="Respostas dos alunos e avaliações da Sara" right={missing ? <Pill tone="gold">{missing} {missing === 1 ? "falta" : "faltam"}</Pill> : undefined} /></ul>
      <label className="relative block"><span className="sr-only">Buscar aluno</span><Search size={18} className="absolute left-4 top-1/2 -translate-y-1/2 text-muted" aria-hidden /><input className="input pl-11" type="search" placeholder="Buscar por nome ou e-mail" value={q} onChange={(e) => setQ(e.target.value)} /></label>
      <div className="seg" role="tablist" aria-label="Filtrar alunos">
        <button role="tab" aria-selected={tab === "ativos"} className="seg-item" onClick={() => setTab("ativos")}>Ativos</button>
        {hasTerm && <button role="tab" aria-selected={tab === "assinar"} className="seg-item" onClick={() => setTab("assinar")}>A assinar ({groups.assinar.length})</button>}
        <button role="tab" aria-selected={tab === "encerrados"} className="seg-item" onClick={() => setTab("encerrados")}>Encerrados</button>
      </div>
      {list.length === 0 ? <EmptyState icon={<Users />} title={q ? "Ninguém com esse nome" : tab === "ativos" ? "Cadastre o primeiro aluno" : "Nenhum aluno aqui"} /> : (
        <ul className="card divide-y divide-line p-0">
          {list.map((c) => (
            <li key={c.id}><div className="flex items-center"><Link href={`/master/alunos/${c.id}`} className="flex min-h-[4.75rem] min-w-0 flex-1 items-center gap-3.5 py-3.5 pl-4 pr-2 sm:pl-5 transition active:bg-brand-soft/70">
              <Avatar name={c.full_name || c.email} photo={c.photo_path} />
              <span className="min-w-0 flex-1"><span className="block break-words font-medium leading-snug">{c.full_name || c.email}</span>
                <span className="mt-0.5 block text-sm text-muted">{c.next ? `${shortDate(c.next.slice(0, 10)).slice(0, 5)} às ${hhmm(c.next.slice(11))}` : ENDED.includes(c.status) ? LABEL[c.status] : "Sem aula marcada"}</span>{c.status !== "ativo" && !ENDED.includes(c.status) && <span className="mt-1.5 block"><Pill tone="gold">{LABEL[c.status]}</Pill></span>}</span>
              {c.weekly_sessions && !ENDED.includes(c.status) ? <Pill tone="brand">{c.weekly_sessions}x</Pill> : null}
            </Link>
              <Link href={`/master/ficha/${c.id}`} className="relative mr-3 grid size-11 shrink-0 place-items-center rounded-2xl bg-brand-soft text-brand" aria-label={`Ficha de anamnese de ${c.full_name || c.email}${c.intake === "ok" ? "" : ", falta responder"}`}><ClipboardList size={19} aria-hidden />{c.intake !== "ok" && !ENDED.includes(c.status) && <span className="absolute -right-0.5 -top-0.5 size-3 rounded-full bg-accent ring-2 ring-card" aria-hidden />}</Link></div>
              {c.intake !== "ok" && !ENDED.includes(c.status) && <div className="px-4 pb-4 sm:px-5"><ChargeIntake name={c.full_name || c.email} phone={c.phone} again={c.intake === "again"} className="btn-soft h-11 w-full text-sm" /></div>}</li>
          ))}
        </ul>
      )}
    </div>
  );
}
