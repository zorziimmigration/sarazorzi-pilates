import { requireRole } from "@/lib/supabase/server";
import { intakeState, type IntakeRow } from "@/lib/intake";
import { risksByClient } from "@/lib/risk";
import { AnamnesesView } from "./anamneses-view";

export default async function Anamneses() {
  const { sb } = await requireRole("master");
  const [{ data: clients }, { data: intakes }, { data: exams }] = await Promise.all([
    sb.from("clients").select("id, full_name, email, phone, user_id, photo_path").in("status", ["convidado", "experimental", "ativo", "pausado"]).order("full_name", { nullsFirst: false }),
    sb.from("client_intakes").select("client_id, status, created_at, completed_at, signed_at, reminded_at"),
    sb.from("clinical_anamnesis").select("client_id, evaluated_on"),
  ]);
  const risks = await risksByClient(sb, (clients ?? []).map((c) => c.id));
  const items = (clients ?? []).map((c) => ({
    id: c.id, name: c.full_name || c.email, phone: c.phone, photo: c.photo_path as string | null, entered: !!c.user_id, risks: risks[c.id] ?? [],
    intake: intakeState(((intakes ?? []) as IntakeRow[]).filter((i) => i.client_id === c.id)),
    exam: (exams ?? []).find((e) => e.client_id === c.id)?.evaluated_on ?? null,
  }));
  return <AnamnesesView items={items} />;
}
