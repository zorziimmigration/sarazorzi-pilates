import { requireRole } from "@/lib/supabase/server";
import { Booker } from "@/components/booker";
import { MyBookings } from "./my-bookings";
import { todayISO } from "@/lib/format";

export default async function Agendar() {
  const { sb, user } = await requireRole("student");
  const { data: me } = await sb.from("student_profile").select("id").eq("user_id", user.id).single();
  const { data: s } = await sb.from("student_settings").select("class_minutes, max_days_ahead, studio_name, cancel_limit_hours").single();
  const { data: mine } = await sb.from("bookings").select("id, class_date, start_time, status")
    .eq("client_id", me!.id).in("status", ["agendado", "confirmado"]).gte("class_date", todayISO())
    .order("class_date").order("start_time");
  return (
    <div className="space-y-8">
      <div>
        <p className="text-xs tracking-widest text-muted">{s?.studio_name?.toUpperCase()}</p>
        <h1 className="font-serif text-3xl">Reserve seu momento.</h1>
      </div>
      <Booker minutes={s?.class_minutes ?? 60} maxDays={s?.max_days_ahead ?? 30} studio={s?.studio_name ?? ""} cancelHours={s?.cancel_limit_hours ?? 12} />
      <MyBookings items={mine ?? []} minutes={s?.class_minutes ?? 60} />
    </div>
  );
}
