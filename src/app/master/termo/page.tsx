import Link from "next/link";
import { requireRole } from "@/lib/supabase/server";
import { PageHeader, Pill, SectionTitle, EmptyState } from "@/components/ui";
import { ContractPdfButton } from "@/components/contract-pdf-button";
import { dateTimeBR } from "@/lib/studio";
import { ContractEditor } from "./contract-editor";

export default async function Contrato() {
  const { sb } = await requireRole("master");
  const [{ data: draft }, { data: terms }, { data: clients }, { data: acc }, { data: prices }] = await Promise.all([
    sb.from("studio_term_draft").select("body, updated_at").maybeSingle(),
    sb.from("studio_terms").select("version, title, body, change_note, published_at").order("version", { ascending: false }),
    sb.from("clients").select("id, full_name, email, term_renew_at").in("status", ["convidado", "experimental", "ativo", "pausado"]).order("full_name"),
    sb.from("term_acceptances").select("client_id, version, accepted_at").order("accepted_at", { ascending: false }),
    sb.from("studio_plans").select("weekly_sessions, price_cents"),
  ]);
  const plans = Object.fromEntries((prices ?? []).map((p) => [String(p.weekly_sessions), p.price_cents as number]));
  const current = terms?.[0];
  const people = (clients ?? []).map((c) => ({ id: c.id as string, name: (c.full_name || c.email) as string, at: (acc ?? []).find((a) => a.client_id === c.id && a.version === current?.version && (!c.term_renew_at || a.accepted_at > c.term_renew_at))?.accepted_at as string | undefined }));
  const missing = people.filter((p) => !p.at), signed = people.filter((p) => p.at);
  return (
    <div className="space-y-7">
      <PageHeader title="Contrato e regras" sub={current ? `Versão ${current.version}, publicada em ${dateTimeBR(current.published_at)}` : "Ainda não publicado. Nenhum aluno vê a minuta."} />
      {current && (
        <section>
          <SectionTitle>Assinaturas</SectionTitle>
          <div className="card space-y-4">
            <div><p className="font-serif text-4xl leading-none">{signed.length} <span className="text-xl text-muted">de {people.length}</span></p><div className="mt-3 h-2 overflow-hidden rounded-full bg-line"><div className="h-full rounded-full bg-gold" style={{ width: `${people.length ? (signed.length / people.length) * 100 : 0}%` }} /></div></div>
            {people.length === 0 ? <EmptyState title="Nenhum aluno cadastrado" /> : (
              <ul className="divide-y divide-line">{[...missing, ...signed].map((p) => <li key={p.id}><Link href={`/master/alunos/${p.id}?aba=contrato`} className="flex min-h-14 items-center justify-between gap-3 py-2"><span className="font-medium">{p.name}</span>{p.at ? <Pill tone="ok">Assinou em {dateTimeBR(p.at).slice(0, 10)}</Pill> : <Pill tone="gold">Falta assinar</Pill>}</Link></li>)}</ul>)}
          </div>
        </section>
      )}
      <ContractEditor initial={draft?.body ?? current?.body ?? ""} version={current?.version ?? 0} plans={plans} />
      {(terms ?? []).length > 0 && (
        <section>
          <SectionTitle>Versões guardadas</SectionTitle>
          <ul className="card divide-y divide-line p-0">{(terms ?? []).map((t) => <li key={t.version} className="flex items-center justify-between gap-3 px-5 py-3.5"><span><span className="block font-medium">Versão {t.version}</span><span className="block text-sm text-muted">{dateTimeBR(t.published_at)}{t.change_note && ` · ${t.change_note}`}</span></span><ContractPdfButton term={t} data={{ planos: plans }} label="PDF" /></li>)}</ul>
        </section>
      )}
    </div>
  );
}
