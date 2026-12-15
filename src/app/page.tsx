import { redirect } from "next/navigation";
import { supabaseServer } from "@/lib/supabase/server";
import { supabaseConfig } from "@/lib/env";

export default async function Home() {
  if (!supabaseConfig().ok) redirect("/entrar");
  const sb = await supabaseServer();
  const { data: { user } } = await sb.auth.getUser();
  if (!user) redirect("/entrar");
  const { data } = await sb.from("user_roles").select("role").eq("user_id", user.id).maybeSingle();
  if (!data) redirect("/entrar?erro=sem-acesso");
  redirect((data.role === "master" || data.role === "admin") ? "/master" : "/aluno");
}
