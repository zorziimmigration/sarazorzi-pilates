import { createServerClient } from "@supabase/ssr";
import { NextResponse, type NextRequest } from "next/server";
import { supabaseConfig } from "@/lib/env";

// Mantém a sessão do Supabase renovada (o aluno não precisa entrar de novo a cada uso).
export async function proxy(request: NextRequest) {
  let response = NextResponse.next({ request });
  const { url, key, ok } = supabaseConfig();
  if (!ok) return response; // sem configuração: não derruba o site inteiro
  try {
  const sb = createServerClient(url, key, {
    cookies: {
      getAll: () => request.cookies.getAll(),
      setAll: (list) => {
        list.forEach(({ name, value }) => request.cookies.set(name, value));
        response = NextResponse.next({ request });
        list.forEach(({ name, value, options }) => response.cookies.set(name, value, options));
      },
    },
  });
  await sb.auth.getUser();
  } catch (e) {
    console.error("proxy: falha ao renovar sessão", e instanceof Error ? e.message : e);
  }
  return response;
}

export const config = {
  matcher: ["/((?!_next/static|_next/image|favicon.ico|sw.js|manifest.webmanifest|icons/).*)"],
};
