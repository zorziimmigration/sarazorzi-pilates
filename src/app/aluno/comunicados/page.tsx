import Link from "next/link";
import { Bell, Megaphone } from "lucide-react";
import { requireRole } from "@/lib/supabase/server";
import { EmptyState, PageHeader, Pill, SectionTitle } from "@/components/ui";
import { PushToggle } from "@/components/push-toggle";
import { ANNOUNCEMENT_KINDS, dateTimeBR } from "@/lib/studio";

export default async function Avisos() {
  const { sb } = await requireRole("student");
  const [{ data: anns }, { data: notices }] = await Promise.all([
    sb.from("studio_announcements").select("id, title, message, kind, created_at").order("created_at", { ascending: false }).limit(40),
    sb.from("app_notices").select("id, title, body, url, due_at").neq("kind", "comunicado").order("due_at", { ascending: false }).limit(30),
  ]);
  return (
    <div className="space-y-7">
      <PageHeader title="Avisos" sub="Recados do estúdio e das suas aulas." />
      <PushToggle />
      <section><SectionTitle icon={<Megaphone />}>Comunicados</SectionTitle>
        {(anns ?? []).length === 0 ? <EmptyState icon={<Megaphone />} title="Nenhum comunicado" /> : <ul className="space-y-3">{(anns ?? []).map((a) => <li key={a.id} className="card"><div className="flex items-start justify-between gap-3"><p className="font-serif text-xl leading-tight">{a.title || "Aviso do estúdio"}</p><Pill tone="gold">{ANNOUNCEMENT_KINDS[a.kind] ?? "Aviso"}</Pill></div><p className="mt-2 whitespace-pre-line leading-relaxed">{a.message}</p><p className="mt-3 text-sm text-muted">{dateTimeBR(a.created_at)}</p></li>)}</ul>}
      </section>
      {(notices ?? []).length > 0 && <section><SectionTitle icon={<Bell />}>Para você</SectionTitle>
        <ul className="card divide-y divide-line p-0">{(notices ?? []).map((n) => <li key={n.id}><Link href={n.url} className="flex gap-3.5 px-5 py-3.5 transition active:bg-brand-soft/70"><span className="mt-2 size-2 shrink-0 rounded-full bg-gold" aria-hidden /><span><span className="block font-medium">{n.title}</span>{n.body && <span className="block text-sm text-muted">{n.body}</span>}<span className="mt-0.5 block text-xs text-muted">{dateTimeBR(n.due_at)}</span></span></Link></li>)}</ul></section>}
    </div>
  );
}
