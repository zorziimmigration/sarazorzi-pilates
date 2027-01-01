import { notFound } from "next/navigation";
import { requireRole } from "@/lib/supabase/server";
import { PageHeader } from "@/components/ui";
import { REPORT_SELECT, type Report } from "@/lib/report";
import { PHOTO_SELECT, type PosturePhoto } from "@/lib/posture";
import { addDays, todayISO } from "@/lib/format";
import { ReportForm, ReportList } from "./report-tools";

export default async function Relatorio({ params }: { params: Promise<{ id: string }> }) {
  const { sb } = await requireRole("master");
  const { id } = await params;
  const [{ data: c }, { data: reports, error }, { data: photos }, { data: ok }, { data: last }, { data: an }] = await Promise.all([
    sb.from("clients").select("id, full_name, email, joined_on").eq("id", id).maybeSingle(),
    sb.from("evolution_reports").select(REPORT_SELECT).eq("client_id", id).order("created_at", { ascending: false }),
    sb.from("posture_photos").select(PHOTO_SELECT).eq("client_id", id).eq("shared_with_student", true).order("taken_on"),
    sb.rpc("posture_ok", { p_client: id }),
    sb.from("clinical_assessments").select("signer_name, crefito").eq("status", "signed").order("signed_at", { ascending: false }).limit(1),
    sb.from("clinical_anamnesis").select("student_goal_note").eq("client_id", id).maybeSingle(),
  ]);
  if (!c) notFound();
  const today = todayISO(), quarter = addDays(today, -90);
  return (
    <div className="space-y-6">
      <PageHeader eyebrow="Ficha confidencial" title="Relatório de evolução" sub={c.full_name || c.email} />
      {error ? <p className="card border-danger text-sm" role="alert">Rode a migração <b>0025_postura_relatorio.sql</b> no Supabase para ativar esta tela.</p> : <>
        {(reports ?? []).length > 0 && <ReportList clientId={id} reports={reports as Report[]} />}
        <ReportForm clientId={id} today={today} joined={c.joined_on} start={c.joined_on > quarter && c.joined_on <= today ? c.joined_on : quarter} goal={!!an?.student_goal_note?.trim()}
          photos={ok ? (photos ?? []) as PosturePhoto[] : []} signer={{ name: last?.[0]?.signer_name ?? "", crefito: last?.[0]?.crefito ?? "" }} />
      </>}
    </div>
  );
}
