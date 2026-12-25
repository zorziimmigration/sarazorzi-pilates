import { Camera, FileHeart, ShieldCheck } from "lucide-react";
import { requireRole } from "@/lib/supabase/server";
import { EmptyState, PageHeader, SectionTitle } from "@/components/ui";
import { PostureCompare } from "@/components/posture-compare";
import { ReportButtons } from "@/components/report-buttons";
import { PHOTO_SELECT, type PosturePhoto } from "@/lib/posture";
import { REPORT_SELECT, type Report } from "@/lib/report";
import { shortDate } from "@/lib/format";
import { dateTimeBR } from "@/lib/studio";
import { Consent, Revoke } from "./consent";

export default async function Evolucao() {
  const { sb, user } = await requireRole("student");
  const [{ data: me }, { data: reports }, { data: photos }, { data: consents, error }, { data: text }] = await Promise.all([
    sb.from("student_profile").select("full_name").eq("user_id", user.id).single(),
    sb.from("evolution_reports").select(REPORT_SELECT).order("shared_at", { ascending: false }),
    sb.from("posture_photos").select(PHOTO_SELECT).order("taken_on"),
    sb.from("posture_consents").select("signed_at, statement").is("revoked_at", null).limit(1),
    sb.rpc("posture_consent_text"),
  ]);
  const list = (reports ?? []) as Report[], active = consents?.[0], pics = (photos ?? []) as PosturePhoto[];
  return (
    <div className="space-y-7">
      <PageHeader eyebrow="Minha evolução" title="Relatórios e fotos" sub="Aqui aparece o que a Sara compartilhar com você." />
      <section><SectionTitle icon={<FileHeart />}>Relatórios</SectionTitle>
        {list.length === 0 ? <EmptyState icon={<FileHeart />} title="Nenhum relatório ainda">Quando a Sara preparar o seu, ele aparece aqui para guardar ou levar ao médico.</EmptyState> : (
          <ul className="space-y-3">{list.map((r) => <li key={r.id} className="card space-y-4"><div><p className="font-serif text-xl leading-tight">{shortDate(r.starts_on)} a {shortDate(r.ends_on)}</p><p className="mt-1 text-sm text-muted">Por {r.data.signer.name}</p></div><ReportButtons report={r} /></li>)}</ul>)}
      </section>
      {!error && <section><SectionTitle icon={<Camera />}>Fotos de postura</SectionTitle>
        {active ? <div className="space-y-4">
          {pics.length ? <PostureCompare photos={pics} /> : <EmptyState icon={<Camera />} title="Nenhuma foto compartilhada">Sua autorização está assinada. As fotos aparecem aqui quando a Sara liberar.</EmptyState>}
          <details className="card sz-details"><summary className="font-medium">Minha autorização</summary><div className="mt-3 space-y-4"><p className="whitespace-pre-line text-sm leading-relaxed text-muted">{active.statement}</p><p className="text-sm">Assinada em {dateTimeBR(active.signed_at)}</p><Revoke /></div></details>
        </div> : <Consent text={(text as string | null) ?? ""} name={me?.full_name ?? ""} />}
      </section>}
      <p className="flex gap-2.5 text-xs text-muted"><ShieldCheck size={17} className="shrink-0 text-accent" aria-hidden /> São dados de saúde. Só você e a administração do estúdio têm acesso.</p>
    </div>
  );
}
