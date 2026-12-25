import Link from "next/link";
import { ArrowRight, FileSignature } from "lucide-react";
import { requireRole } from "@/lib/supabase/server";
import { EmptyState, PageHeader, Pill, SectionTitle } from "@/components/ui";
import { SignatureView } from "@/components/signature-view";
import { HideBack } from "@/components/back";
import { TermText } from "@/components/term-text";
import { ContractPdfButton } from "@/components/contract-pdf-button";
import { fillContract, SIGNED_SELECT, signerOf, type ContractData, type Signed } from "@/lib/contract";
import { dateTimeBR } from "@/lib/studio";
import { SignForm } from "./sign-form";

export default async function Termo() {
  const { sb } = await requireRole("student", { skipIntake: true, skipTerm: true });
  const [{ data: terms }, { data: ok }, { data: mine }, { data: info }, { data: intake }] = await Promise.all([
    sb.from("studio_terms").select("version, title, body, change_note, published_at").order("version", { ascending: false }),
    sb.rpc("my_term_ok"),
    sb.from("term_acceptances").select(SIGNED_SELECT).order("accepted_at", { ascending: false }),
    sb.rpc("my_contract_data"),
    sb.rpc("my_intake"),
  ]);
  const term = terms?.[0], signed = (mine ?? []) as Signed[], data = (info ?? {}) as ContractData;
  if (!term) return <div className="space-y-6"><PageHeader title="Contrato" /><EmptyState icon={<FileSignature />} title="Em preparação">Assim que o estúdio publicar o contrato, você assina por aqui.</EmptyState></div>;
  const needsIntake = (intake as { done?: boolean } | null)?.done === false;
  const current = ok ? signed.find((s) => s.version === term.version) : undefined;
  return (
    <div className="space-y-7">
      <PageHeader eyebrow={!current && needsIntake ? "Passo 1 de 2" : undefined} title={current ? "Seu contrato" : "Leia e assine"} sub={current ? `Assinado em ${dateTimeBR(current.accepted_at)}` : signed.length ? term.change_note || "O contrato foi atualizado e precisa de uma nova assinatura." : needsIntake ? "Primeiro o contrato, depois a sua anamnese. Leva poucos minutos." : "Leva poucos minutos. Depois, o app é liberado."} />
      {current && needsIntake && (
        <section className="card-hero space-y-4" role="status"><p className="font-serif text-2xl">Contrato assinado. Falta só a sua anamnese.</p><Link href="/aluno/anamnese" className="btn-gold w-full">Continuar <ArrowRight size={18} aria-hidden /></Link></section>
      )}
      {current && (
        <section className="card space-y-4">
          <SignatureView path={current.signature} name={current.signer_name} guardian={current.is_guardian} />
          <ContractPdfButton term={term} signed={current} label="Baixar contrato assinado" className="btn-primary w-full" />
        </section>
      )}
      <article className="card md:p-8"><p className="mb-4 text-sm text-muted">Versão {term.version}, publicada em {dateTimeBR(term.published_at).slice(0, 10)}</p><TermText body={fillContract(term.body, current?.snapshot ?? data, current ? signerOf(current) : undefined)} /></article>
      {!current && <HideBack />}
      {!current && <SignForm version={term.version} data={data} name={data.aluno?.includes("@") ? "" : data.aluno ?? ""} />}
      {!current && <ContractPdfButton term={term} data={data} label="Baixar para ler depois" className="btn-soft w-full" />}
      {signed.filter((s) => s.id !== current?.id).length > 0 && (
        <section><SectionTitle>Assinaturas anteriores</SectionTitle>
          <ul className="card divide-y divide-line p-0">{signed.filter((s) => s.id !== current?.id).map((s) => { const t = terms!.find((x) => x.version === s.version)!; return <li key={s.id} className="flex items-center justify-between gap-3 px-5 py-3.5"><span><span className="block font-medium">Versão {s.version}</span><span className="block text-sm text-muted">{dateTimeBR(s.accepted_at)}</span></span><ContractPdfButton term={t} signed={s} label="PDF" /></li>; })}</ul></section>)}
      {current && <p className="text-center"><Pill tone="ok">Uma cópia fica guardada com o estúdio</Pill></p>}
    </div>
  );
}
