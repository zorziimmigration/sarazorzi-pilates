import { redirect } from "next/navigation";
import { requireRole } from "@/lib/supabase/server";
import type { IntakeAnswers } from "@/lib/intake";
import { IntakeWizard } from "./wizard";

export default async function Anamnese() {
  const { sb } = await requireRole("student", { skipIntake: true });
  const [{ data, error }, { data: sex }] = await Promise.all([sb.rpc("my_intake"), sb.rpc("my_sex")]);
  if (error) redirect("/aluno"); // migração ainda não aplicada: não bloqueia o app
  const d = (data ?? {}) as { done?: boolean; answers?: IntakeAnswers | null; step?: number | null };
  if (d.done) redirect("/aluno");
  return <IntakeWizard initial={{ ...(d.answers ?? {}), body: d.answers?.body ?? (sex === "M" || sex === "F" ? sex : undefined) }} initialStep={d.step ?? 0} />;
}
