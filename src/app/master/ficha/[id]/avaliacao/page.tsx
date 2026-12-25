import { notFound, redirect } from "next/navigation";
import { requireRole } from "@/lib/supabase/server";
import { todayISO } from "@/lib/format";
import type { Anamnesis } from "@/lib/clinical";
import { risksOf, type IntakeAnswers } from "@/lib/intake";
import { startFrom, type Assessment } from "@/lib/assessment";
import { BodySexProvider } from "@/components/body-map";
import { AssessmentWizard } from "./assessment-wizard";

export default async function Avaliacao({ params }: { params: Promise<{ id: string }> }) {
  const { sb } = await requireRole("master");
  const { id } = await params;
  const [{ data: client }, { data: rows, error }, { data: legacy }, { data: intakes }, { data: lastSign }] = await Promise.all([
    sb.from("clients").select("id, full_name, email, sex").eq("id", id).maybeSingle(),
    sb.from("clinical_assessments").select("*").eq("client_id", id).order("evaluated_on", { ascending: false }).order("created_at", { ascending: false }),
    sb.from("clinical_anamnesis").select("*").eq("client_id", id).maybeSingle(),
    sb.from("client_intakes").select("answers").eq("client_id", id).eq("status", "completed").order("created_at", { ascending: false }).limit(1),
    sb.from("clinical_assessments").select("signer_name, crefito").eq("status", "signed").order("signed_at", { ascending: false }).limit(1),
  ]);
  if (!client) notFound();
  if (error) redirect(`/master/ficha/${id}`);
  const list = (rows ?? []) as Assessment[], draft = list.find((x) => x.status === "draft"), last = list.find((x) => x.status === "signed");
  const intake = intakes?.[0]?.answers as IntakeAnswers | undefined;
  const fresh = { ...startFrom({ last: last?.data, legacy: legacy as Anamnesis | null, intake }), evaluated_on: todayISO() };
  return (
    <BodySexProvider sex={client.sex === "F" || client.sex === "M" ? client.sex : intake?.body ?? null}>
      <AssessmentWizard clientId={id} name={client.full_name || client.email} initial={draft ? draft.data : fresh} initialStep={draft?.step ?? 0} previous={last ? { on: last.evaluated_on, data: last.data } : null}
        fromIntake={!draft && !last && !legacy && !!intake} intakeRegions={intake?.regions ?? []} risks={intake ? risksOf(intake) : []} signer={{ name: lastSign?.[0]?.signer_name ?? "", crefito: lastSign?.[0]?.crefito ?? "" }} today={todayISO()} />
    </BodySexProvider>
  );
}
