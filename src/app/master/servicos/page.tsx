import { requireRole } from "@/lib/supabase/server";
import type { Service } from "@/lib/studio";
import { ServicesView, type Req } from "./services-view";

export default async function Servicos() {
  const { sb } = await requireRole("master");
  const [{ data: services }, { data: requests }, { data: plans }] = await Promise.all([
    sb.from("studio_services").select("*").order("active", { ascending: false }).order("sort").order("created_at"),
    sb.from("service_requests").select("id, client_id, service_name, color, message, status, class_date, start_time, reply, created_at, studio_services(kind), clients(full_name, email, phone, photo_path)").order("created_at", { ascending: false }).limit(80),
    sb.from("studio_plans").select("weekly_sessions, price_cents").order("weekly_sessions"),
  ]);
  return <ServicesView services={(services ?? []) as Service[]} requests={(requests ?? []) as unknown as Req[]} plans={plans ?? []} />;
}
