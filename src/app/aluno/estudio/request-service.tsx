"use client";
import { useState, useTransition } from "react";
import { useRouter } from "next/navigation";
import { supabaseBrowser } from "@/lib/supabase/client";
import { friendlyError } from "@/lib/format";
import { serviceColor, type Service } from "@/lib/studio";

export function RequestService({ service, pending }: { service: Service; pending: boolean }) {
  const [open, setOpen] = useState(false);
  const [message, setMessage] = useState("");
  const [err, setErr] = useState<string | null>(null);
  const [busy, start] = useTransition();
  const router = useRouter();
  if (pending) return <p role="status" className="rounded-2xl bg-gold-soft px-4 py-3 text-sm text-accent">Pedido enviado. A Sara responde por aqui.</p>;
  if (!open) return <button className={`btn w-full text-white ${serviceColor(service.color).bg}`} style={{ textShadow: "0 1px 2px rgba(0,0,0,.35)" }} onClick={() => setOpen(true)}>{service.cta || "Agende seu horário"}</button>;
  const send = () => start(async () => {
    setErr(null);
    const { error } = await supabaseBrowser().rpc("request_service", { p_service: service.id, p_message: message });
    if (error) setErr(friendlyError(error.message)); else { setOpen(false); router.refresh(); }
  });
  return (
    <div className="space-y-3">
      <div><label className="label" htmlFor={`m-${service.id}`}>{service.kind === "produto" ? "Tamanho, cor ou dúvida" : "Melhores dias e horários para você"}</label><textarea id={`m-${service.id}`} rows={3} maxLength={500} className="input h-auto py-3" value={message} onChange={(e) => setMessage(e.target.value)} placeholder={service.kind === "produto" ? "Ex.: tamanho M" : "Ex.: terça ou quinta, depois das 17h"} /></div>
      {err && <p role="alert" className="text-sm text-danger">{err}</p>}
      <div className="flex gap-2"><button className="btn flex-1" onClick={() => setOpen(false)}>Voltar</button><button className="btn-primary flex-1" disabled={busy} onClick={send}>{busy ? "Enviando…" : "Enviar pedido"}</button></div>
    </div>
  );
}
export function CancelRequest({ id }: { id: string }) {
  const [busy, start] = useTransition();
  const [err, setErr] = useState(false);
  const router = useRouter();
  return <button className="btn ml-2 h-11 px-3 text-sm text-muted" disabled={busy} onClick={() => start(async () => { const { error } = await supabaseBrowser().rpc("cancel_my_request", { p_id: id }); setErr(!!error); router.refresh(); })}>{err ? "Tentar de novo" : "Cancelar pedido"}</button>;
}
