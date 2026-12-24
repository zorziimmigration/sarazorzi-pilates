"use client";
import { useMemo, useState } from "react";
import Link from "next/link";
import { Cake, ChevronRight, QrCode, Search, UserPlus, Users } from "lucide-react";
import { ClientForm, type Client, type Plan } from "./client-form";
import { Avatar, EmptyState, PageHeader, Pill } from "@/components/ui";
import { shortDate, hhmm } from "@/lib/format";
import { CLIENT_STATUS } from "@/lib/studio";
import { waLink } from "@/lib/wa";

export type Item = Pick<Client, "id" | "email" | "full_name" | "phone" | "status" | "access_enabled" | "user_id" | "weekly_sessions"> & { next: string | null; signed: boolean };
const LABEL = Object.fromEntries(CLIENT_STATUS);
const ENDED = ["inativo", "cancelado"];

export function ClientsView({ clients, plans, birthdays, today, appUrl, qr, openNew, hasTerm }: {
  clients: Item[]; plans: Plan[]; birthdays: { id: string; name: string; day: string; phone: string | null }[]; today: string; appUrl: string; qr: string; openNew: boolean; hasTerm: boolean;
}) {
  const [q, setQ] = useState("");
  const [tab, setTab] = useState<"ativos" | "assinar" | "encerrados">("ativos");
  const [adding, setAdding] = useState(openNew);
  const [showQr, setShowQr] = useState(false);
  const groups = useMemo(() => ({
    ativos: clients.filter((c) => !ENDED.includes(c.status)),
    assinar: hasTerm ? clients.filter((c) => !ENDED.includes(c.status) && !c.signed) : [],
    encerrados: clients.filter((c) => ENDED.includes(c.status)),
  }), [clients, hasTerm]);
  const norm = (s: string) => s.normalize("NFD").replace(/[\u0300-\u036f]/g, "").toLowerCase();
  const list = groups[tab].filter((c) => norm(`${c.full_name ?? ""} ${c.email}`).includes(norm(q)));

  if (adding) return <div className="space-y-5"><PageHeader title="Novo aluno" sub="Depois de cadastrar, você escolhe os horários fixos." /><ClientForm c={null} plans={plans} today={today} onClose={() => setAdding(false)} /></div>;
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
      <label className="relative block"><span className="sr-only">Buscar aluno</span><Search size={18} className="absolute left-4 top-1/2 -translate-y-1/2 text-muted" aria-hidden /><input className="input pl-11" type="search" placeholder="Buscar por nome ou e-mail" value={q} onChange={(e) => setQ(e.target.value)} /></label>
      <div className="seg" role="tablist" aria-label="Filtrar alunos">
        <button role="tab" aria-selected={tab === "ativos"} className="seg-item" onClick={() => setTab("ativos")}>Ativos</button>
        {hasTerm && <button role="tab" aria-selected={tab === "assinar"} className="seg-item" onClick={() => setTab("assinar")}>Sem contrato ({groups.assinar.length})</button>}
        <button role="tab" aria-selected={tab === "encerrados"} className="seg-item" onClick={() => setTab("encerrados")}>Encerrados</button>
      </div>
      {list.length === 0 ? <EmptyState icon={<Users />} title={q ? "Ninguém com esse nome" : tab === "ativos" ? "Cadastre o primeiro aluno" : "Nenhum aluno aqui"} /> : (
        <ul className="card divide-y divide-line p-0">
          {list.map((c) => (
            <li key={c.id}><Link href={`/master/alunos/${c.id}`} className="flex min-h-[4.75rem] items-center gap-3.5 px-4 sm:px-5 py-3.5 transition active:bg-brand-soft/70">
              <Avatar name={c.full_name || c.email} />
              <span className="min-w-0 flex-1"><span className="block break-words font-medium leading-snug">{c.full_name || c.email}</span>
                <span className="mt-0.5 block text-sm text-muted">{c.next ? `${shortDate(c.next.slice(0, 10)).slice(0, 5)} às ${hhmm(c.next.slice(11))}` : ENDED.includes(c.status) ? LABEL[c.status] : "Sem aula marcada"}</span>{c.status !== "ativo" && !ENDED.includes(c.status) && <span className="mt-1.5 block"><Pill tone="gold">{LABEL[c.status]}</Pill></span>}</span>
              {c.weekly_sessions && !ENDED.includes(c.status) ? <Pill tone="brand">{c.weekly_sessions}x</Pill> : null}
              <ChevronRight size={18} className="shrink-0 text-muted/60" aria-hidden />
            </Link></li>
          ))}
        </ul>
      )}
    </div>
  );
}
