import type { Metadata, Viewport } from "next";
import { headers } from "next/headers";
import { permanentRedirect, redirect } from "next/navigation";
import { supabaseServer } from "@/lib/supabase/server";
import { supabaseConfig } from "@/lib/env";
import { Site } from "@/components/site/site";
import { siteMetadata } from "@/components/site/metadata";
import { publicStudio } from "@/lib/public-studio";
import { APP_LOGIN, isSiteHost, isWwwHost, SITE_URL } from "@/lib/site";

const host = async () => (await headers()).get("host");
export async function generateMetadata(): Promise<Metadata> { return isSiteHost(await host()) ? siteMetadata : {}; }
export async function generateViewport(): Promise<Viewport> { return isSiteHost(await host()) ? { maximumScale: 5, userScalable: true } : {}; }

export default async function Home() {
  const h = await host();
  if (isWwwHost(h)) permanentRedirect(SITE_URL);
  if (!supabaseConfig().ok) redirect("/entrar");
  if (isSiteHost(h)) {
    const s = await publicStudio();
    if (!s) redirect(APP_LOGIN); // ainda fechado ao público
    return <Site s={s} login={APP_LOGIN} />;
  }
  const sb = await supabaseServer();
  const { data: { user } } = await sb.auth.getUser();
  if (!user) redirect("/entrar");
  const { data } = await sb.from("user_roles").select("role").eq("user_id", user.id).maybeSingle();
  if (!data) redirect("/entrar?erro=sem-acesso");
  redirect((data.role === "master" || data.role === "admin") ? "/master" : "/aluno");
}
