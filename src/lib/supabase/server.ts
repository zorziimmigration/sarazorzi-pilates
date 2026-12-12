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

export async function requireRole(role: Role) {
  const sb = await supabaseServer();
  const { data: { user } } = await sb.auth.getUser();
  if (!user) redirect("/entrar");
  const { data } = await sb.from("user_roles").select("role").eq("user_id", user.id).maybeSingle();
  if (!data) redirect("/entrar?erro=sem-acesso");
  if (data.role === "student") {
    const { data: active, error } = await sb.rpc("my_client_id");
    if (error || !active) redirect("/entrar?erro=sem-acesso");
  }
  const actualRole = data.role;
  const operator = actualRole === "master" || actualRole === "admin";
  if (role === "owner" && actualRole !== "master") redirect(operator ? "/master" : "/aluno");
  if (role === "master" && !operator) redirect("/aluno");
  if (role === "student" && actualRole !== "student") redirect("/master");
  return { sb, user, role: actualRole };
}
