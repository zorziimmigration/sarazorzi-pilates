import { notFound } from "next/navigation";
import { requireRole } from "@/lib/supabase/server";
import { PageHeader } from "@/components/ui";
import { SignatureView } from "@/components/signature-view";
import { PHOTO_SELECT, type PosturePhoto } from "@/lib/posture";
import { todayISO } from "@/lib/format";
import { dateTimeBR } from "@/lib/studio";
import { AskConsent, PostureStaff } from "./posture-staff";

export default async function Postura({ params }: { params: Promise<{ id: string }> }) {
  const { sb } = await requireRole("master");
  const { id } = await params;
  const [{ data: c }, { data: consents, error }, { data: photos }, { data: text }] = await Promise.all([
    sb.from("clients").select("id, full_name, email, phone, user_id").eq("id", id).maybeSingle(),
    sb.from("posture_consents").select("signer_name, is_guardian, signature, signed_at, revoked_at").eq("client_id", id).order("signed_at", { ascending: false }),
    sb.from("posture_photos").select(PHOTO_SELECT).eq("client_id", id).order("taken_on"),
    sb.rpc("posture_consent_text"),
  ]);
  if (!c) notFound();
  const name = c.full_name || c.email, active = consents?.find((x) => !x.revoked_at);
  return (
    <div className="space-y-6">
      <PageHeader eyebrow="Ficha confidencial" title="Fotos de postura" sub={name} />
      {error ? <p className="card border-danger text-sm" role="alert">Rode a migração <b>0025_postura_relatorio.sql</b> no Supabase para ativar esta tela.</p> : <>
        {!active && <AskConsent clientId={id} name={name} phone={c.phone} entered={!!c.user_id} revoked={!!consents?.length} />}
        {!active && text && <details className="card sz-details"><summary className="font-medium">Texto que o aluno vai assinar</summary><p className="mt-3 rounded-2xl bg-gold-soft p-4 text-sm ring-1 ring-inset ring-gold/35">Sara, este texto é um rascunho. Revise antes de pedir a primeira autorização. Se quiser mudar algo, avise o Jonatas.</p><p className="mt-4 whitespace-pre-line text-sm leading-relaxed">{text as string}</p></details>}
        <PostureStaff clientId={id} photos={(photos ?? []) as PosturePhoto[]} allowed={!!active} today={todayISO()} />
        {active && <details className="card sz-details"><summary className="font-medium">Autorização assinada</summary><div className="mt-3 space-y-3"><SignatureView path={active.signature} name={active.signer_name} guardian={active.is_guardian} /><p className="text-center text-sm text-muted">Assinada em {dateTimeBR(active.signed_at)}</p></div></details>}
      </>}
    </div>
  );
}
