import { requireRole } from "@/lib/supabase/server";
import type { Exercise } from "@/lib/exercises";
import { LibraryView } from "./library-view";

export default async function Exercicios() {
  const { sb } = await requireRole("master");
  const [{ data }, { data: used }] = await Promise.all([
    sb.from("exercises").select("id, title, area, instructions, video_path, poster_path, video_s, video_ratio, active").order("title"),
    sb.from("client_exercises").select("exercise_id").eq("active", true),
  ]);
  const count: Record<string, number> = {};
  (used ?? []).forEach((u) => { count[u.exercise_id] = (count[u.exercise_id] ?? 0) + 1; });
  return <LibraryView list={(data ?? []) as Exercise[]} used={count} />;
}
