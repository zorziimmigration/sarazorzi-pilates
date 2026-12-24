import { notFound } from "next/navigation";
import { requireRole } from "@/lib/supabase/server";
import { todayISO } from "@/lib/format";
import type { Anamnesis, Evolution } from "@/lib/clinical";
import { FichaHeader, FichaView } from "./ficha-view";
import { IntakePanel } from "./intake-panel";
import { FichaTabs } from "./tabs";
import { BodySexProvider } from "@/components/body-map";
import { RiskAlert } from "@/components/risk-alert";
import type { Assessment } from "@/lib/assessment";
import { risksOf, type Intake } from "@/lib/intake";

export default async function Ficha({ params, searchParams }: { params: Promise<{ id: string }>; searchParams: Promise<{ sessao?: string; data?: string; aba?: string; anamnese?: string }> }) {
  const { sb } = await requireRole("master");
  const { id } = await params;
  const sp = await searchParams;
  const [{ data: client }, { data: an, error: anErr }, { data: evos }, { data: intakes, error: inErr }, { data: assess }] = await Promise.all([
    sb.from("clients").select("*").eq("id", id).maybeSingle(),
    sb.from("clinical_anamnesis").select("*").eq("client_id", id).maybeSingle(),
    sb.from("session_evolutions").select("*").eq("client_id", id).order("session_date", { ascending: false }).order("created_at", { ascending: false }),
    sb.from("client_intakes").select("*").eq("client_id", id).order("created_at", { ascending: false }),
    sb.from("clinical_assessments").select("*").eq("client_id", id).order("evaluated_on", { ascending: false }).order("created_at", { ascending: false }),
  ]);
  if (!client) notFound();
  const list = (intakes as Intake[] | null) ?? [];
  const done = list.find((x) => x.status === "completed");
  const sex = (client.sex === "F" || client.sex === "M" ? client.sex : done?.answers?.body) ?? null;
  return (
    <BodySexProvider sex={sex}>
    <FichaTabs initial={sp.aba === "aluno" ? "intake" : "ficha"} header={<><FichaHeader client={client} today={todayISO()} /><RiskAlert risks={done ? risksOf(done.answers ?? {}) : []} /></>} badge={list[0]?.status === "completed" && !list[0].physio_notes}
      intake={<IntakePanel key={sp.anamnese ?? ""} client={{ id, name: client.full_name || client.email, phone: client.phone, entered: !!client.user_id }} open={sp.anamnese} intakes={list} missing={!!inErr} />}
      ficha={<FichaView
      client={client}
      anamnesis={(an as Anamnesis | null) ?? null}
      assessments={(assess as Assessment[] | null) ?? []}
      evolutions={(evos as Evolution[] | null) ?? []}
      missingTables={anErr?.code === "42P01" || anErr?.code === "PGRST205"}
      today={todayISO()}
      newSession={sp.sessao ? { booking: sp.sessao, date: sp.data ?? todayISO() } : null}
      intakeRegions={list.find((x) => x.status === "completed")?.answers?.regions ?? []}
    />} />
    </BodySexProvider>
  );
}
