import { headers } from "next/headers";
import QRCode from "qrcode";
import { requireRole } from "@/lib/supabase/server";
import { ClientsView } from "./clients-view";
import { todayISO } from "@/lib/format";

export default async function Alunos({ searchParams }: { searchParams: Promise<{ novo?: string }> }) {
  const { sb } = await requireRole("master");
  const sp = await searchParams;
  const h = await headers();
  const appUrl = process.env.NEXT_PUBLIC_APP_URL || `https://${h.get("host")}`;
  const qr = await QRCode.toDataURL(appUrl + "/entrar", { margin: 1, width: 400, color: { dark: "#3f5a4a" } });
  const today = todayISO();
  const [{ data: clients }, { data: next }, { data: done }] = await Promise.all([
    sb.from("clients").select("*").order("full_name", { nullsFirst: false }),
    sb.from("bookings").select("client_id, class_date, start_time").in("status", ["agendado", "confirmado"]).gte("class_date", today).order("class_date").order("start_time"),
    sb.from("bookings").select("client_id, status").in("status", ["presente", "reposicao", "falta", "cancelado_tarde"]),
  ]);
  const stats: Record<string, { next?: string; presentes: number; faltas: number }> = {};
  (clients ?? []).forEach((c) => (stats[c.id] = { presentes: 0, faltas: 0 }));
  (next ?? []).forEach((b) => { if (stats[b.client_id] && !stats[b.client_id].next) stats[b.client_id].next = `${b.class_date} ${b.start_time.slice(0, 5)}`; });
  (done ?? []).forEach((b) => { const s = stats[b.client_id]; if (!s) return; if (b.status === "falta") s.faltas++; else if (b.status !== "cancelado_tarde") s.presentes++; });
  return <ClientsView clients={clients ?? []} stats={stats} appUrl={appUrl + "/entrar"} qr={qr} openNew={sp.novo === "1"} />;
}
