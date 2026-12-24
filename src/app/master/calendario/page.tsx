import { requireRole } from "@/lib/supabase/server";
import { todayISO } from "@/lib/format";
import type { Closure } from "@/lib/studio";
import { CalendarView } from "./calendar-view";

export default async function Calendario({ searchParams }: { searchParams: Promise<{ ano?: string }> }) {
  const { sb } = await requireRole("master");
  const today = todayISO();
  const y = Number((await searchParams).ano);
  const year = Number.isInteger(y) && y > 2024 && y < 2100 ? y : Number(today.slice(0, 4));
  const [{ data }, { data: s }] = await Promise.all([
    sb.from("studio_closures").select("*").lte("starts_on", `${year}-12-31`).gte("ends_on", `${year}-01-01`).order("starts_on"),
    sb.from("settings").select("closure_gives_makeup").single(),
  ]);
  return <CalendarView key={year} year={year} today={today} closures={(data ?? []) as Closure[]} givesDefault={!!s?.closure_gives_makeup} />;
}
