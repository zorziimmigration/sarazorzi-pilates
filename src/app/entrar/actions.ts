"use server";
import { headers } from "next/headers";
import { supabaseServer } from "@/lib/supabase/server";

export async function sendCode(email: string) {
  const clean = email.trim().toLowerCase();
  if (!/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(clean)) return { error: "Digite um e-mail válido." };
  const sb = await supabaseServer();
  const { data: ok } = await sb.rpc("email_is_authorized", { p_email: clean });
  if (!ok) return { error: "Este e-mail ainda não foi cadastrado pelo estúdio. Fale com a Sarah para liberar seu acesso." };
  const { error } = await sb.auth.signInWithOtp({ email: clean, options: { shouldCreateUser: true, emailRedirectTo: `${await origin()}/auth/callback` } });
  if (error) return { error: error.status === 429 ? "Muitas tentativas. Aguarde um minuto e tente de novo." : "Não foi possível enviar o código. Tente novamente." };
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
