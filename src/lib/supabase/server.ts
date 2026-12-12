import { createServerClient } from "@supabase/ssr";
import { cookies } from "next/headers";
import { redirect } from "next/navigation";

export async function supabaseServer() {
  const store = await cookies();
  return createServerClient(process.env.NEXT_PUBLIC_SUPABASE_URL!, process.env.NEXT_PUBLIC_SUPABASE_ANON_KEY!, {
    cookies: {
      getAll: () => store.getAll(),
      setAll: (list) => {
        try { list.forEach(({ name, value, options }) => store.set(name, value, options)); } catch {}
      },
    },
  });
}

export type Role = "master" | "student";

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
  if (data.role !== role) redirect(data.role === "master" ? "/master" : "/aluno");
  return { sb, user };
}
