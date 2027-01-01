import { createServerClient } from "@supabase/ssr";
import { cookies } from "next/headers";
import { redirect } from "next/navigation";
import { supabaseConfig } from "@/lib/env";

export async function supabaseServer() {
  const store = await cookies();
  const { url, key } = supabaseConfig();
  return createServerClient(url, key, {
    cookies: {
      getAll: () => store.getAll(),
      setAll: (list) => {
        try { list.forEach(({ name, value, options }) => store.set(name, value, options)); } catch {}
      },
    },
  });
}

// "master" is the existing operational route group; "owner" requires the actual Master role.
export type Role = "master" | "student" | "owner";

export async function requireRole(role: Role, opts: { skipIntake?: boolean; skipTerm?: boolean } = {}) {
  const sb = await supabaseServer();
  const { data: { user } } = await sb.auth.getUser();
  if (!user) redirect("/entrar");
  const { data } = await sb.from("user_roles").select("role").eq("user_id", user.id).maybeSingle();
  if (!data) redirect("/entrar?erro=sem-acesso");
  if (data.role === "student") {
    const { data: active, error } = await sb.rpc("my_client_id");
    if (error || !active) redirect("/entrar?erro=sem-acesso");
    // Regras do estúdio: aceite da versão publicada (sem termo publicado, ou antes da migração 0017, não bloqueia).
    if (role === "student" && !opts.skipTerm) {
      const { data: accepted, error: e1 } = await sb.rpc("my_term_ok");
      if (!e1 && accepted === false) redirect("/aluno/termo");
    }
    // Mini anamnese obrigatória no primeiro acesso (se a migração 0012 não existir, não bloqueia).
    if (role === "student" && !opts.skipIntake) {
      const { data: done, error: e2 } = await sb.rpc("intake_done", { p_client: active });
      if (!e2 && done === false) redirect("/aluno/anamnese");
    }
  }
  const actualRole = data.role;
  const operator = actualRole === "master" || actualRole === "admin";
  if (role === "owner" && actualRole !== "master") redirect(operator ? "/master" : "/aluno");
  if (role === "master" && !operator) redirect("/aluno");
  if (role === "student" && actualRole !== "student") redirect("/master");
  return { sb, user, role: actualRole };
}
