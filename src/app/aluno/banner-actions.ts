"use server";
import { supabaseServer } from "@/lib/supabase/server";
import { todayISO, addDays, nowHHMM, hhmm } from "@/lib/format";

export type StudentBanner = { id: string; tone: "class" | "notice"; title: string; body?: string; href?: string };

// Banners do aluno: aula hoje/amanhã + comunicados ativos da Sara.
export async function studentBanners(): Promise<StudentBanner[]> {
  const sb = await supabaseServer();
  const { data: me } = await sb.rpc("my_client_id");
  if (!me) return [];
  const today = todayISO();
  const tomorrow = addDays(today, 1);
  const [{ data: books }, { data: ann }] = await Promise.all([
    sb.from("bookings").select("id, class_date, start_time").eq("client_id", me)
      .in("status", ["agendado", "confirmado"]).gte("class_date", today).lte("class_date", tomorrow)
      .order("class_date").order("start_time"),
    sb.from("studio_announcements").select("id, title, message").gte("ends_on", today).order("created_at", { ascending: false }).limit(3),
  ]);
  const now = nowHHMM();
  const out: StudentBanner[] = [];
  const next = (books ?? []).find((b) => b.class_date > today || hhmm(b.start_time) > now);
  if (next) {
    const isToday = next.class_date === today;
    out.push({ id: `aula-${next.id}`, tone: "class", href: "/aluno/agendar#meus",
      title: isToday ? `Hoje tem aula às ${hhmm(next.start_time)}!` : `Amanhã tem aula às ${hhmm(next.start_time)}`,
      body: isToday ? "Te esperamos no estúdio. Leve sua água 💧" : "Se não puder ir, remarque ou desmarque com antecedência." });
  }
  for (const a of ann ?? []) out.push({ id: `com-${a.id}`, tone: "notice", title: a.title || "Aviso do estúdio", body: a.message.length > 160 ? a.message.slice(0, 157).trimEnd() + "…" : a.message, href: "/aluno/comunicados" });
  return out;
}
