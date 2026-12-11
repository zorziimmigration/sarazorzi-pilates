"use client";
import { useActionState, useEffect, useMemo, useState } from "react";
import { Search, UserPlus, MessageCircle, QrCode, ChevronDown } from "lucide-react";
import { saveClient, toggleAccess } from "./actions";
import { brl, shortDate, firstName } from "@/lib/format";
import { brand } from "@/lib/brand";

type C = { id: string; email: string; full_name: string | null; phone: string | null; birth_date: string | null; monthly_fee_cents: number | null; due_day: number | null; status: string; access_enabled: boolean; user_id: string | null; admin_notes: string | null; joined_on: string };
type S = Record<string, { next?: string; presentes: number; faltas: number }>;

export function ClientsView({ clients, stats, appUrl, qr, openNew }: { clients: C[]; stats: S; appUrl: string; qr: string; openNew: boolean }) {
  const [q, setQ] = useState("");
  const [editing, setEditing] = useState<C | "new" | null>(openNew ? "new" : null);
  const [showQr, setShowQr] = useState(false);
  const [open, setOpen] = useState<string | null>(null);
  const list = useMemo(() => clients.filter((c) => `${c.full_name} ${c.email}`.toLowerCase().includes(q.toLowerCase())), [clients, q]);

  const invite = (c: C) => {
    const text = `Olá, ${firstName(c.full_name) || ""}! Agora você pode acompanhar e agendar suas aulas diretamente pelo aplicativo oficial da ${brand.name}.\n\nAcesse o link abaixo, informe seu e-mail (${c.email}) e instale o aplicativo no seu celular:\n${appUrl}\n\nEsperamos por você!`;
    const phone = (c.phone ?? "").replace(/\D/g, "");
    window.open(`https://wa.me/${phone ? (phone.length <= 11 ? "55" + phone : phone) : ""}?text=${encodeURIComponent(text)}`, "_blank");
  };

  return (
    <div className="space-y-4">
      <div className="flex items-center justify-between">
        <h1 className="font-serif text-3xl">Alunos</h1>
        <div className="flex gap-2">
          <button className="btn-soft h-10" onClick={() => setShowQr(!showQr)} aria-label="QR Code do aplicativo"><QrCode size={18} /></button>
          <button className="btn-primary h-10" onClick={() => setEditing("new")}><UserPlus size={18} aria-hidden /> Novo aluno</button>
        </div>
      </div>
      {showQr && (
        <div className="card text-center">
          {/* eslint-disable-next-line @next/next/no-img-element */}
          <img src={qr} alt="QR Code para acessar o aplicativo" className="mx-auto w-56 h-56" />
          <p className="text-sm text-muted mt-2 break-all">{appUrl}</p>
        </div>
      )}
      {editing && <ClientForm c={editing === "new" ? null : editing} onClose={() => setEditing(null)} />}
      <label className="relative block">
        <span className="sr-only">Buscar aluno</span>
        <Search size={18} className="absolute left-3 top-3.5 text-muted" aria-hidden />
        <input className="input pl-10" placeholder="Buscar por nome ou e-mail" value={q} onChange={(e) => setQ(e.target.value)} />
      </label>
      {list.length === 0 ? (
        <div className="card text-center py-8"><p className="font-medium">Nenhum aluno por aqui ainda.</p><p className="text-muted text-sm">Cadastre o primeiro aluno com nome, e-mail e mensalidade.</p></div>
      ) : (
        <ul className="space-y-2">
          {list.map((c) => {
            const s = stats[c.id];
            const isOpen = open === c.id;
            return (
              <li key={c.id} className="card p-0">
                <button className="w-full flex items-center justify-between p-4 text-left" aria-expanded={isOpen} onClick={() => setOpen(isOpen ? null : c.id)}>
                  <div>
                    <p className="font-medium">{c.full_name || c.email}</p>
                    <p className="text-sm text-muted">{c.status}{!c.access_enabled && " · acesso desativado"}{c.user_id ? " · usa o app" : " · ainda não entrou"}</p>
                  </div>
                  <ChevronDown size={18} className={`transition ${isOpen ? "rotate-180" : ""}`} aria-hidden />
                </button>
                {isOpen && (
                  <div className="px-4 pb-4 space-y-3 text-sm">
                    <dl className="grid grid-cols-2 gap-2">
                      <Info t="E-mail" v={c.email} />
                      <Info t="WhatsApp" v={c.phone ?? "—"} />
                      <Info t="Mensalidade" v={c.monthly_fee_cents != null ? brl(c.monthly_fee_cents) : "—"} />
                      <Info t="Vencimento" v={c.due_day ? `Dia ${c.due_day}` : "—"} />
                      <Info t="Próxima aula" v={s?.next ? `${shortDate(s.next.slice(0, 10))} ${s.next.slice(11)}` : "—"} />
                      <Info t="Presenças / faltas" v={`${s?.presentes ?? 0} / ${s?.faltas ?? 0}`} />
                      <Info t="No estúdio desde" v={shortDate(c.joined_on)} />
                    </dl>
                    {c.admin_notes && <p className="text-muted">{c.admin_notes}</p>}
                    <div className="flex flex-wrap gap-2">
                      <button className="btn-primary h-10" onClick={() => invite(c)}><MessageCircle size={16} aria-hidden /> Enviar convite pelo WhatsApp</button>
                      <button className="btn-soft h-10" onClick={() => setEditing(c)}>Editar</button>
                      <button className="btn h-10 text-muted" onClick={() => toggleAccess(c.id, !c.access_enabled)}>{c.access_enabled ? "Desativar acesso" : "Reativar acesso"}</button>
                    </div>
                  </div>
                )}
              </li>
            );
          })}
        </ul>
      )}
    </div>
  );
}

function Info({ t, v }: { t: string; v: string }) {
  return <div><dt className="text-muted text-xs">{t}</dt><dd className="break-all">{v}</dd></div>;
}

function ClientForm({ c, onClose }: { c: C | null; onClose: () => void }) {
  const [state, action, pending] = useActionState(saveClient, null);
  useEffect(() => { if (state?.ok) onClose(); }, [state, onClose]);
  return (
    <form action={action} className="card space-y-3" aria-label={c ? "Editar aluno" : "Novo aluno"}>
      <h2 className="font-semibold">{c ? "Editar aluno" : "Novo aluno"}</h2>
      {c && <input type="hidden" name="id" value={c.id} />}
      <F l="E-mail *" n="email" type="email" d={c?.email} req />
      <F l="Nome completo" n="full_name" d={c?.full_name ?? ""} />
      <div className="grid grid-cols-2 gap-3">
        <F l="Mensalidade (R$)" n="fee" d={c?.monthly_fee_cents != null ? (c.monthly_fee_cents / 100).toFixed(2).replace(".", ",") : ""} mode="decimal" ph="350,00" />
        <F l="Dia do vencimento" n="due_day" type="number" d={c?.due_day?.toString() ?? ""} ph="10" />
      </div>
      <details>
        <summary className="text-sm text-brand cursor-pointer">Mais dados (opcional)</summary>
        <div className="space-y-3 mt-3">
          <F l="WhatsApp" n="phone" d={c?.phone ?? ""} mode="tel" />
          <F l="Data de nascimento" n="birth_date" type="date" d={c?.birth_date ?? ""} />
          {c && (
            <div><label className="label" htmlFor="status">Status</label>
              <select id="status" name="status" className="input" defaultValue={c.status}>
                {["convidado", "experimental", "ativo", "pausado", "inativo", "cancelado"].map((s) => <option key={s} value={s}>{s}</option>)}
              </select></div>
          )}
          <div><label className="label" htmlFor="admin_notes">Observações administrativas</label><textarea id="admin_notes" name="admin_notes" className="input h-20 py-2" defaultValue={c?.admin_notes ?? ""} /></div>
        </div>
      </details>
      {state?.error && <p role="alert" className="text-danger text-sm">{state.error}</p>}
      <div className="flex gap-2">
        <button type="button" className="btn flex-1" onClick={onClose}>Cancelar</button>
        <button className="btn-primary flex-1" disabled={pending}>{pending ? "Salvando…" : "Salvar"}</button>
      </div>
    </form>
  );
}
function F({ l, n, d, type = "text", req, mode, ph }: { l: string; n: string; d?: string; type?: string; req?: boolean; mode?: "decimal" | "tel"; ph?: string }) {
  return <div><label className="label" htmlFor={n}>{l}</label><input id={n} name={n} type={type} defaultValue={d} required={req} inputMode={mode} placeholder={ph} className="input" /></div>;
}
