import { notFound } from "next/navigation";
import { requireRole } from "@/lib/supabase/server";
import { todayISO } from "@/lib/format";
import type { Anamnesis, Evolution } from "@/lib/clinical";
import { FichaView } from "./ficha-view";

export default async function Ficha({ params, searchParams }: { params: Promise<{ id: string }>; searchParams: Promise<{ sessao?: string; data?: string }> }) {
  const { sb } = await requireRole("master");
  const { id } = await params;
  const sp = await searchParams;
  const [{ data: client }, { data: an, error: anErr }, { data: evos }] = await Promise.all([
    sb.from("clients").select("id, full_name, email, birth_date, phone, joined_on").eq("id", id).maybeSingle(),
    sb.from("clinical_anamnesis").select("*").eq("client_id", id).maybeSingle(),
    sb.from("session_evolutions").select("*").eq("client_id", id).order("session_date", { ascending: false }).order("created_at", { ascending: false }),
  ]);
  if (!client) notFound();
  return (
    <FichaView
      client={client}
      anamnesis={(an as Anamnesis | null) ?? null}
      evolutions={(evos as Evolution[] | null) ?? []}
      missingTables={anErr?.code === "42P01" || anErr?.code === "PGRST205"}
      today={todayISO()}
      newSession={sp.sessao ? { booking: sp.sessao, date: sp.data ?? todayISO() } : null}
    />
  );
}
