import { Megaphone, Trash2 } from "lucide-react";
import { requireRole } from "@/lib/supabase/server";
import { ActionForm, Submit } from "@/components/action-form";
import { EmptyState, PageHeader, Pill, SectionTitle } from "@/components/ui";
import { ANNOUNCEMENT_KINDS, dateTimeBR } from "@/lib/studio";
import { shortDate, todayISO } from "@/lib/format";
import { publishAnnouncement, removeAnnouncement } from "../manage-actions";

export default async function Comunicados() {
  const { sb } = await requireRole("master");
  const { data } = await sb.from("studio_announcements").select("id, title, message, kind, ends_on, created_at").order("created_at", { ascending: false }).limit(50);
  const today = todayISO();
  return (
    <div className="space-y-6">
      <PageHeader title="Comunicados" sub="Os alunos recebem no app e, se ativaram, no celular." />
      <ActionForm action={publishAnnouncement} reset className="card space-y-4">
        <div className="grid grid-cols-2 gap-3">
          <div><label className="label" htmlFor="kind">Assunto</label><select id="kind" name="kind" className="input">{Object.entries(ANNOUNCEMENT_KINDS).map(([k, l]) => <option key={k} value={k}>{l}</option>)}</select></div>
          <div><label className="label" htmlFor="days">Destaque por</label><select id="days" name="days" className="input" defaultValue="7">{[1, 3, 7, 15, 30].map((n) => <option key={n} value={n}>{n === 1 ? "Só hoje" : `${n} dias`}</option>)}</select></div>
        </div>
        <div><label className="label" htmlFor="title">Título</label><input id="title" name="title" maxLength={120} required className="input" placeholder="Ex.: Horário especial na semana do Natal" /></div>
        <div><label className="label" htmlFor="message">Mensagem</label><textarea id="message" name="message" required maxLength={2000} rows={5} className="input h-auto py-3" /></div>
        <Submit pendingText="Publicando…"><Megaphone size={18} aria-hidden /> Publicar para os alunos</Submit>
      </ActionForm>
      <section>
        <SectionTitle>Publicados</SectionTitle>
        {(data ?? []).length === 0 ? <EmptyState icon={<Megaphone />} title="Nenhum comunicado ainda" /> : (
          <ul className="space-y-3">
            {(data ?? []).map((n) => (
              <li key={n.id} className="card">
                <div className="flex flex-col-reverse items-start gap-3 sm:flex-row sm:justify-between"><div className="min-w-0"><p className="font-serif text-xl leading-tight">{n.title || "Aviso do estúdio"}</p><p className="mt-1 text-sm text-muted">{ANNOUNCEMENT_KINDS[n.kind]} · {dateTimeBR(n.created_at)}</p></div>{n.ends_on >= today ? <Pill tone="gold">Em destaque até {shortDate(n.ends_on).slice(0, 5)}</Pill> : <Pill>Arquivado</Pill>}</div>
                <p className="mt-3 whitespace-pre-line">{n.message}</p>
                <details className="mt-2"><summary className="inline-flex min-h-11 cursor-pointer items-center gap-1.5 text-sm text-muted"><Trash2 size={15} aria-hidden /> Apagar</summary><form action={removeAnnouncement.bind(null, n.id)} className="flex items-center gap-3"><span className="text-sm">Some do app dos alunos.</span><Submit className="btn text-danger" pendingText="Apagando…">Confirmar</Submit></form></details>
              </li>
            ))}
          </ul>
        )}
      </section>
    </div>
  );
}
