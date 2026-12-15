"use client";
import { useEffect, useState } from "react";
import { supabaseBrowser } from "@/lib/supabase/client";

// Recebe o link do e-mail (tokens no fragmento #) e cria a sessão neste navegador.
export default function Confirm() {
  const [msg, setMsg] = useState("Entrando…");
  useEffect(() => {
    const hash = new URLSearchParams(window.location.hash.slice(1));
    const query = new URLSearchParams(window.location.search);
    const access_token = hash.get("access_token");
    const refresh_token = hash.get("refresh_token");
    if (access_token && refresh_token) {
      supabaseBrowser().auth.setSession({ access_token, refresh_token }).then(({ error }) => {
        if (error) setMsg("Não foi possível entrar. Peça um novo link.");
        else window.location.replace("/");
      });
      return;
    }
    const code = query.get("code");
    if (code) { window.location.replace(`/auth/callback?code=${encodeURIComponent(code)}`); return; }
    const err = hash.get("error_code") || query.get("error_code");
    // eslint-disable-next-line react-hooks/set-state-in-effect
    setMsg(err === "otp_expired" ? "Este link expirou ou já foi usado. Peça um novo na tela de entrada." : "Link inválido. Peça um novo na tela de entrada.");
  }, []);
  return (
    <main className="min-h-dvh grid place-items-center p-6 text-center">
      <div><p className="text-lg">{msg}</p><a href="/entrar" className="btn-soft mt-4">Ir para a entrada</a>{/* eslint-disable-line @next/next/no-html-link-for-pages */}</div>
    </main>
  );
}
