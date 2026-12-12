"use server";
import { headers } from "next/headers";
import { createClient } from "@supabase/supabase-js";
import { supabaseServer } from "@/lib/supabase/server";
import { supabaseConfig } from "@/lib/env";

export async function sendCode(email: string) {
  const clean = email.trim().toLowerCase();
  if (!/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(clean)) return { error: "Digite um e-mail válido." };
  const sb = await supabaseServer();
  const { data: ok } = await sb.rpc("email_is_authorized", { p_email: clean });
  if (!ok) return { error: "Este e-mail ainda não foi cadastrado pelo estúdio. Fale com a Sarah para liberar seu acesso." };
  // fluxo "implicit": o link funciona em qualquer navegador/aparelho (não depende de cookie do pedido)
  const cfg = supabaseConfig();
  const mailer = createClient(cfg.url, cfg.key, { auth: { flowType: "implicit", persistSession: false, autoRefreshToken: false } });
  const { error } = await mailer.auth.signInWithOtp({ email: clean, options: { shouldCreateUser: true, emailRedirectTo: `${await origin()}/auth/confirm` } });
  if (error) return { error: error.status === 429 ? "Limite de e-mails atingido. Use o último e-mail que você recebeu ou aguarde alguns minutos antes de tentar de novo." : "Não foi possível enviar o código. Tente novamente." };
  return { ok: true };
}

export async function verifyCode(email: string, token: string) {
  const sb = await supabaseServer();
  const { error } = await sb.auth.verifyOtp({ email: email.trim().toLowerCase(), token: token.trim(), type: "email" });
  if (error) return { error: "Código inválido ou expirado. Confira o e-mail ou peça um novo código." };
  return { ok: true };
}

async function origin() {
  const h = await headers();
  const host = h.get("x-forwarded-host") ?? h.get("host");
  return process.env.NEXT_PUBLIC_APP_URL || `https://${host}`;
}
