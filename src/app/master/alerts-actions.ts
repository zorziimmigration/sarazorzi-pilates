"use server";
import { revalidatePath } from "next/cache";
import { requireRole, supabaseServer } from "@/lib/supabase/server";
import { todayISO, addDays } from "@/lib/format";

export type StaffAlert = { id: string; kind: string; title: string; body: string | null; link: string | null; created_at: string; read_at: string | null };

// Usado pelo banner (não redireciona: se a migração 0015 não existir, só não mostra nada).
export async function unreadAlerts(): Promise<{ items: StaffAlert[]; total: number }> {
  const sb = await supabaseServer();
  const { data, count, error } = await sb.from("staff_alerts").select("id, kind, title, body, link, created_at, read_at", { count: "exact" })
    .is("read_at", null).order("created_at", { ascending: false }).limit(3);
  if (error) return { items: [], total: 0 };
  return { items: (data ?? []) as StaffAlert[], total: count ?? 0 };
}
export async function markAlertRead(id: string) {
  const { sb } = await requireRole("master");
  await sb.from("staff_alerts").update({ read_at: new Date().toISOString() }).eq("id", id).is("read_at", null);
  revalidatePath("/master");
}
export async function markAllAlertsRead() {
  const { sb } = await requireRole("master");
  await sb.from("staff_alerts").update({ read_at: new Date().toISOString() }).is("read_at", null);
  revalidatePath("/master");
}
export async function postAnnouncement(fd: FormData) {
  const { sb } = await requireRole("master");
  const message = String(fd.get("message") ?? "").trim().slice(0, 400);
  const days = Math.min(60, Math.max(1, Number(fd.get("days")) || 7));
  if (message) await sb.from("studio_announcements").insert({ message, ends_on: addDays(todayISO(), days - 1) });
  revalidatePath("/master");
}
export async function deleteAnnouncement(id: string) {
  const { sb } = await requireRole("master");
  await sb.from("studio_announcements").delete().eq("id", id);
  revalidatePath("/master");
}
