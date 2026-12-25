"use client";
import { useState } from "react";
import { Check, MessageCircle } from "lucide-react";
import { waLink } from "@/lib/wa";

const DAYS = ["Seg", "Ter", "Qua", "Qui", "Sex"];
const pill = "grid h-12 place-items-center rounded-2xl bg-brand-soft px-2 text-center text-sm font-medium text-brand-deep transition peer-checked:bg-brand peer-checked:text-white peer-focus-visible:outline-2 peer-focus-visible:outline-offset-2 peer-focus-visible:outline-brand";
const ERRORS: Record<string, string> = {
  invalido: "Confira o nome e o WhatsApp com DDD.",
  limite: "Recebemos muitos pedidos agora. Fale com a gente pelo WhatsApp.",
  fechado: "Esta página ainda não está aberta ao público.",
};

/** O pedido vai direto do navegador ao banco: assim o limite de envios vale por visitante. */
async function send(fd: FormData, code: string | null): Promise<string> {
  const cfg = window.__SB__;
  if (!cfg) return "erro";
  const r = await fetch(`${cfg.url}/rest/v1/rpc/request_trial`, {
    method: "POST", headers: { "Content-Type": "application/json", apikey: cfg.key, Authorization: `Bearer ${cfg.key}` },
    body: JSON.stringify({ p_name: fd.get("name"), p_phone: fd.get("phone"), p_period: fd.get("period"), p_days: fd.getAll("days").map(Number), p_experience: fd.get("experience") || null, p_code: code }),
  });
  return r.ok ? ((await r.json()) as string) : "erro";
}

export function TrialForm({ whatsapp, code }: { whatsapp: string | null; code: string | null }) {
  const [state, setState] = useState<"idle" | "sending" | "ok">("idle");
  const [error, setError] = useState<string | null>(null);
  const [name, setName] = useState("");
  const submit = async (e: React.FormEvent<HTMLFormElement>) => {
    e.preventDefault();
    const fd = new FormData(e.currentTarget);
    setName(String(fd.get("name") ?? "").trim().split(/\s+/)[0]);
    setError(null); setState("sending");
    // campo invisível: só robôs preenchem
    const r = fd.get("site") ? "ok" : await send(fd, code).catch(() => "erro");
    if (r === "ok") { setState("ok"); return; }
    setState("idle");
    setError(ERRORS[r] ?? "Não foi possível enviar. Confira sua conexão e tente de novo.");
  };
  const wa = whatsapp && <a className="btn-soft w-full" target="_blank" rel="noreferrer" href={waLink(whatsapp, "Olá! Quero agendar uma aula experimental.")}><MessageCircle size={19} aria-hidden /> Falar pelo WhatsApp</a>;

  if (state === "ok") return (
    <div className="card py-10 text-center" role="status">
      <span className="mx-auto grid size-16 place-items-center rounded-full bg-gradient-to-br from-[#d3ab58] via-[#f3e0ad] to-[#c39a45] text-[#3a2c0a]"><Check size={28} aria-hidden /></span>
      <p className="mt-5 font-serif text-3xl">Pedido enviado{name && `, ${name}`}!</p>
      <p className="mx-auto mt-2 max-w-sm text-muted">A Sara vai chamar você no WhatsApp para combinar o dia e o horário.</p>
    </div>
  );
  return (
    <form onSubmit={submit} className="card space-y-5 p-6">
      <div><label className="label" htmlFor="name">Seu nome</label><input id="name" name="name" required minLength={2} maxLength={80} autoComplete="name" className="input" /></div>
      <div><label className="label" htmlFor="phone">WhatsApp com DDD</label><input id="phone" name="phone" type="tel" inputMode="tel" required maxLength={20} autoComplete="tel-national" placeholder="(11) 90000-0000" className="input" /></div>
      <fieldset><legend className="label">Melhor período</legend><div className="grid grid-cols-3 gap-2">
        {[["manha", "Manhã"], ["tarde", "Tarde"], ["tanto_faz", "Tanto faz"]].map(([v, l]) => <label key={v} className="cursor-pointer"><input type="radio" name="period" value={v} defaultChecked={v === "tanto_faz"} className="peer sr-only" /><span className={pill}>{l}</span></label>)}</div></fieldset>
      <fieldset><legend className="label">Melhores dias (opcional)</legend><div className="grid grid-cols-5 gap-1.5">
        {DAYS.map((d, i) => <label key={d} className="cursor-pointer"><input type="checkbox" name="days" value={i + 1} className="peer sr-only" /><span className={pill}>{d}</span></label>)}</div></fieldset>
      <fieldset><legend className="label">Você já fez Pilates? (opcional)</legend><div className="grid grid-cols-2 gap-2">
        {[["nunca", "Ainda não"], ["ja_fez", "Já fiz"]].map(([v, l]) => <label key={v} className="cursor-pointer"><input type="radio" name="experience" value={v} className="peer sr-only" /><span className={pill}>{l}</span></label>)}</div></fieldset>
      <div className="absolute -left-[9999px]" aria-hidden><label>Site<input name="site" tabIndex={-1} autoComplete="off" /></label></div>
      {error && <p role="alert" className="text-sm text-danger">{error}</p>}
      <button className="btn-primary h-14 w-full text-base" disabled={state === "sending"}>{state === "sending" ? "Enviando…" : "Pedir aula experimental"}</button>
      {error && wa}
      <p className="text-xs text-muted">Seu nome e telefone vão só para o estúdio, para combinar a aula com você. Para apagar seus dados, peça pelo WhatsApp do estúdio.</p>
    </form>
  );
}
