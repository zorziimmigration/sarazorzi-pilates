import { redirect } from "next/navigation";
import { requireRole } from "@/lib/supabase/server";
import { INTAKE_STATEMENT, type Intake, type IntakeAnswers } from "@/lib/intake";
import { BodySexProvider } from "@/components/body-map";
import { IntakeAnswersView } from "@/components/intake-answers";
import { PageHeader } from "@/components/ui";
import { SignatureView } from "@/components/signature-view";
import { dateTimeBR } from "@/lib/studio";
import { SignLater } from "./signature-fields";
import { IntakeWizard } from "./wizard";

export default async function Anamnese() {
  const { sb } = await requireRole("student", { skipIntake: true });
  const [{ data, error }, { data: sex }, { data: info }] = await Promise.all([sb.rpc("my_intake"), sb.rpc("my_sex"), sb.rpc("my_contract_data")]);
  const full = (info as { aluno?: string } | null)?.aluno ?? "", name = full.includes("@") ? "" : full;
  if (error) redirect("/aluno"); // migração ainda não aplicada: não bloqueia o app
  const d = (data ?? {}) as { done?: boolean; answers?: IntakeAnswers | null; step?: number | null };
  if (d.done) {
    const { data: last } = await sb.rpc("my_last_intake");
    const mine = last as (Pick<Intake, "signer_name" | "is_guardian" | "signature" | "signed_at"> & { answers: IntakeAnswers; completed_at: string }) | null;
    if (!mine) redirect("/aluno"); // banco ainda sem a migração 0020
    return (
      <BodySexProvider sex={sex === "M" || sex === "F" ? sex : mine.answers.body ?? null}>
        <div className="space-y-5">
          <PageHeader eyebrow="Só você e a equipe do estúdio veem" title="Minha anamnese" sub={`Respondida em ${dateTimeBR(mine.completed_at)}`} />
          {!mine.signature && <a href="#assinar" className="card flex min-h-11 items-center justify-between gap-3 bg-gold-soft font-medium">Falta a sua assinatura<span className="text-sm text-accent">Assinar</span></a>}
          <IntakeAnswersView a={mine.answers} own />
          <div id="assinar" className="scroll-mt-24">
            {mine.signature && mine.signed_at ? (
              <section className="card space-y-3">
                <h2 className="font-serif text-xl">Sua assinatura</h2>
                <p className="text-sm text-muted">{INTAKE_STATEMENT}</p>
                <SignatureView path={mine.signature} name={mine.signer_name ?? ""} guardian={mine.is_guardian} />
                <p className="text-center text-sm text-muted">Assinada em {dateTimeBR(mine.signed_at)}</p>
              </section>
            ) : <SignLater name={name} />}
          </div>
          <p className="text-sm text-muted">Algo mudou na sua saúde? Avise a Sara: ela libera uma nova anamnese para você preencher.</p>
        </div>
      </BodySexProvider>
    );
  }
  return <IntakeWizard name={name} initial={{ ...(d.answers ?? {}), body: d.answers?.body ?? (sex === "M" || sex === "F" ? sex : undefined) }} initialStep={d.step ?? 0} />;
}
