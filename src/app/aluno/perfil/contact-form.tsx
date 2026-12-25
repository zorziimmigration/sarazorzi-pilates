"use client";
import { useState, useTransition } from "react";
import { supabaseBrowser } from "@/lib/supabase/client";

export function ContactForm({ birth, address, eName, ePhone }: { birth: string; address: string; eName: string; ePhone: string }) {
  const [msg, setMsg] = useState<{ ok: boolean; t: string } | null>(null);
  const [pending, start] = useTransition();
  return (
    <form className="card space-y-4" onSubmit={(e) => { e.preventDefault(); const fd = new FormData(e.currentTarget), g = (k: string) => String(fd.get(k) ?? "");
      setMsg(null); start(async () => {
        const { error } = await supabaseBrowser().rpc("update_my_contact", { p_birth: g("birth") || null, p_address: g("address"), p_emergency_name: g("eName"), p_emergency_phone: g("ePhone") });
        setMsg(error ? { ok: false, t: "Não foi possível salvar. Tente novamente." } : { ok: true, t: "Dados salvos." });
      }); }}>
      <h2 className="font-serif text-2xl">Complemento</h2>
      <div><label className="label" htmlFor="birth">Data de nascimento</label><input id="birth" name="birth" type="date" className="input" defaultValue={birth} /></div>
      <div><label className="label" htmlFor="address">Endereço</label><input id="address" name="address" className="input" maxLength={300} autoComplete="street-address" defaultValue={address} /></div>
      <div><label className="label" htmlFor="eName">Contato de emergência</label><input id="eName" name="eName" className="input" maxLength={200} defaultValue={eName} placeholder="Nome e parentesco" /></div>
      <div><label className="label" htmlFor="ePhone">Telefone do contato</label><input id="ePhone" name="ePhone" className="input" inputMode="tel" maxLength={40} defaultValue={ePhone} /></div>
      <button className="btn-soft w-full" disabled={pending}>{pending ? "Salvando…" : "Salvar complemento"}</button>
      {msg && <p role={msg.ok ? "status" : "alert"} className={`text-center text-sm ${msg.ok ? "text-ok" : "text-danger"}`}>{msg.t}</p>}
    </form>
  );
}
