import { headers } from "next/headers";
import QRCode from "qrcode";
import { requireRole } from "@/lib/supabase/server";
import { ClientsView } from "./clients-view";
import { intakeState, type IntakeRow } from "@/lib/intake";
import { todayISO, addDays } from "@/lib/format";

export default async function Alunos({ searchParams }: { searchParams: Promise<{ novo?: string; pedido?: string }> }) {
  const { sb } = await requireRole("master");
  const sp = await searchParams;
  // Veio de um pedido de aula experimental: nome e telefone já entram no cadastro.
  const lead = /^[0-9a-f-]{36}$/.test(sp.pedido ?? "") ? (await sb.from("trial_requests").select("name, phone").eq("id", sp.pedido!).maybeSingle()).data : null;
  const h = await headers();
  const appUrl = (process.env.NEXT_PUBLIC_APP_URL || `https://${h.get("host")}`) + "/entrar";
  const today = todayISO();
  const [qr, { data: clients }, { data: next }, { data: plans }, { data: version }, { data: signed }, { data: intakes }] = await Promise.all([
    QRCode.toDataURL(appUrl, { margin: 1, width: 400, color: { dark: "#1b3d69" } }),
    sb.from("clients").select("id, email, full_name, phone, birth_date, status, access_enabled, user_id, weekly_sessions, term_renew_at, photo_path").order("full_name", { nullsFirst: false }),
    sb.from("bookings").select("client_id, class_date, start_time").in("status", ["agendado", "confirmado"]).gte("class_date", today).lte("class_date", addDays(today, 21)).order("class_date").order("start_time"),
    sb.from("studio_plans").select("weekly_sessions, price_cents").order("weekly_sessions"),
    sb.rpc("current_term_version"),
    sb.from("term_acceptances").select("client_id, version, accepted_at"),
    sb.from("client_intakes").select("client_id, status, created_at, completed_at, signed_at, reminded_at"),
  ]);
  const nextBy = new Map<string, string>();
  (next ?? []).forEach((b) => { if (!nextBy.has(b.client_id)) nextBy.set(b.client_id, `${b.class_date} ${b.start_time}`); });
  const items = (clients ?? []).map(({ term_renew_at, ...c }) => ({ ...c, next: nextBy.get(c.id) ?? null, intake: intakeState(((intakes ?? []) as IntakeRow[]).filter((i) => i.client_id === c.id)).key,
    signed: (signed ?? []).some((a) => a.client_id === c.id && a.version === version && (!term_renew_at || a.accepted_at > term_renew_at)) }));
  const soon = Array.from({ length: 31 }, (_, i) => addDays(today, i).slice(5));
  const birthdays = (clients ?? []).filter((c) => c.birth_date && ["ativo", "convidado", "experimental"].includes(c.status) && soon.includes(c.birth_date.slice(5)))
    .map((c) => ({ id: c.id, name: c.full_name || c.email, day: c.birth_date!.slice(5), phone: c.phone })).sort((a, b) => soon.indexOf(a.day) - soon.indexOf(b.day));
  return <ClientsView clients={items} plans={plans ?? []} birthdays={birthdays} today={today} appUrl={appUrl} qr={qr} openNew={sp.novo === "1"} lead={lead} hasTerm={version != null} />;
}
