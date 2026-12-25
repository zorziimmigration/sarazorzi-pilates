"use client";
import { useState } from "react";
import { saveClient } from "./actions";
import { ActionForm, Submit } from "@/components/action-form";
import { brl } from "@/lib/format";
import { CLIENT_STATUS } from "@/lib/studio";

export type Client = {
  id: string; email: string; full_name: string | null; phone: string | null; birth_date: string | null; sex?: string | null; monthly_fee_cents: number | null; weekly_sessions: number | null;
  due_day: number | null; status: string; access_enabled: boolean; user_id: string | null; admin_notes: string | null; joined_on: string; address?: string | null;
  emergency_name?: string | null; emergency_phone?: string | null; health_restrictions?: string | null; ended_on?: string | null; contract_path?: string | null; photo_path?: string | null; term_renew_at?: string | null;
};
export type Lead = { name: string; phone: string };
export type Plan = { weekly_sessions: number; price_cents: number };
const money = (c: number | null | undefined) => (c != null ? (c / 100).toFixed(2).replace(".", ",") : "");

export function ClientForm({ c, lead, plans, today, onClose }: { c: Client | null; lead?: Lead | null; plans: Plan[]; today: string; onClose?: () => void }) {
  const [plan, setPlan] = useState(c?.weekly_sessions?.toString() ?? "");
  const [fee, setFee] = useState(money(c?.monthly_fee_cents));
  const price = plans.find((p) => String(p.weekly_sessions) === plan)?.price_cents;
  const pick = (v: string) => { setPlan(v); const n = plans.find((p) => String(p.weekly_sessions) === v)?.price_cents; if (n != null) setFee(money(n)); };
  return (
    <ActionForm action={saveClient} className="space-y-6">
      {c && <input type="hidden" name="id" value={c.id} />}
      <Block title="Dados pessoais">
        <F l="Nome completo" n="full_name" d={c?.full_name ?? lead?.name} req />
        <F l="E-mail de acesso ao app" n="email" type="email" d={c?.email} req />
        <div className="grid grid-cols-2 gap-3"><F l="WhatsApp" n="phone" d={c?.phone ?? lead?.phone} mode="tel" /><F l="Nascimento" n="birth_date" type="date" d={c?.birth_date} /></div>
        <F l="Endereço" n="address" d={c?.address} />
        <div className="grid grid-cols-2 gap-3"><F l="Contato de emergência" n="emergency_name" d={c?.emergency_name} ph="Nome e parentesco" /><F l="Telefone de emergência" n="emergency_phone" d={c?.emergency_phone} mode="tel" /></div>
        <div><label className="label" htmlFor="sex">Boneco do mapa de dor</label><select id="sex" name="sex" className="input" defaultValue={c?.sex ?? ""}><option value="">Não informado</option><option value="F">Feminino</option><option value="M">Masculino</option></select></div>
      </Block>
      <Block title="Plano">
        <fieldset><legend className="label">Aulas por semana</legend>
          <div className="grid grid-cols-3 gap-2">
            {plans.map((p) => { const v = String(p.weekly_sessions), on = plan === v; return (
              <label key={v} className={`flex min-h-20 cursor-pointer flex-col items-center justify-center rounded-2xl border transition has-focus-visible:outline-2 has-focus-visible:outline-brand ${on ? "border-brand bg-brand-soft ring-1 ring-brand" : "border-line"}`}>
                <input type="radio" className="sr-only" name="plan_choice" value={v} checked={on} onChange={() => pick(v)} /><span className="font-serif text-2xl">{v}x</span><span className="text-xs text-muted">{brl(p.price_cents)}</span>
              </label>); })}
          </div>
        </fieldset>
        {!plan && <p className="text-sm text-muted">Sem marcar, o aluno escolhe o plano no primeiro acesso, antes do contrato.</p>}
        <input type="hidden" name="weekly_sessions" value={plan} />
        {plan && !plans.some((p) => String(p.weekly_sessions) === plan) && <p className="text-sm text-muted">Plano atual: {plan}x por semana.</p>}
        <div className="grid grid-cols-2 gap-3">
          <div><label className="label" htmlFor="fee">Mensalidade (R$)</label><input id="fee" name="fee" className="input" inputMode="decimal" value={fee} onChange={(e) => setFee(e.target.value)} /></div>
          <F l="Vence no dia" n="due_day" type="number" d={String(c?.due_day ?? 10)} />
        </div>
        {price != null && fee !== money(price) && <p className="text-xs text-muted">Diferente do valor do plano, {brl(price)}.</p>}
        <div className="grid grid-cols-2 gap-3">
          <F l="Início no estúdio" n="joined_on" type="date" d={c?.joined_on ?? today} />
          {c && <div><label className="label" htmlFor="status">Situação</label><select id="status" name="status" className="input" defaultValue={c.status}>{CLIENT_STATUS.map(([v, l]) => <option key={v} value={v}>{l}</option>)}</select></div>}
        </div>
      </Block>
      <Block title="Só para a administração">
        <Area l="Restrições e observações de saúde" n="health_restrictions" d={c?.health_restrictions} ph="Ex.: evitar impacto no joelho direito" />
        <Area l="Observações administrativas" n="admin_notes" d={c?.admin_notes} />
      </Block>
      <div className="flex gap-2">{onClose && <button type="button" className="btn flex-1" onClick={onClose}>Voltar</button>}<Submit className="btn-primary flex-1">{c ? "Salvar cadastro" : "Cadastrar e escolher horários"}</Submit></div>
    </ActionForm>
  );
}

function Block({ title, children }: { title: string; children: React.ReactNode }) {
  return <section className="card space-y-4"><h2 className="font-serif text-2xl">{title}</h2>{children}</section>;
}
function F({ l, n, d, type = "text", req, mode, ph }: { l: string; n: string; d?: string | null; type?: string; req?: boolean; mode?: "tel"; ph?: string }) {
  return <div className="flex min-w-0 flex-col justify-end"><label className="label" htmlFor={n}>{l}</label><input id={n} name={n} type={type} defaultValue={d ?? ""} required={req} inputMode={mode} placeholder={ph} className="input" /></div>;
}
function Area({ l, n, d, ph }: { l: string; n: string; d?: string | null; ph?: string }) {
  return <div><label className="label" htmlFor={n}>{l}</label><textarea id={n} name={n} rows={3} maxLength={2000} defaultValue={d ?? ""} placeholder={ph} className="input h-auto py-3" /></div>;
}
