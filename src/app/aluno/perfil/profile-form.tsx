"use client";
import { useState, useTransition } from "react";
import { supabaseBrowser } from "@/lib/supabase/client";

export function ProfileForm({ name, phone, email }: { name: string; phone: string; email: string }) {
  const [n, setN] = useState(name);
  const [p, setP] = useState(phone);
  const [msg, setMsg] = useState<string | null>(null);
  const [pending, start] = useTransition();
  return (
    <form className="card space-y-3" onSubmit={(e) => { e.preventDefault(); start(async () => {
      const { error } = await supabaseBrowser().rpc("update_my_profile", { p_name: n, p_phone: p });
      setMsg(error ? "Não foi possível salvar. Tente novamente." : "Dados salvos.");
    }); }}>
      <div><label className="label" htmlFor="n">Nome completo</label><input id="n" className="input" value={n} onChange={(e) => setN(e.target.value)} /></div>
      <div><label className="label" htmlFor="p">WhatsApp</label><input id="p" className="input" inputMode="tel" value={p} onChange={(e) => setP(e.target.value)} /></div>
      <div><span className="label">E-mail</span><p>{email}</p></div>
      <button className="btn-primary w-full" disabled={pending}>{pending ? "Salvando…" : "Salvar"}</button>
      {msg && <p role="status" className="text-sm text-muted">{msg}</p>}
    </form>
  );
}
