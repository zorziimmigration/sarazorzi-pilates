"use client";
import Link from "next/link";
import { ClipboardList, Search, ShieldAlert, Stethoscope } from "lucide-react";
import { Avatar, EmptyState, PageHeader } from "@/components/ui";
import { useKept } from "@/lib/nav-memory";
import { IntakeRequest } from "@/components/intake-request";
import { shortDate } from "@/lib/format";
import type { IntakeState } from "@/lib/intake";

type Item = { id: string; name: string; phone: string | null; photo: string | null; entered: boolean; risks: string[]; intake: IntakeState; exam: string | null };
const norm = (s: string) => s.normalize("NFD").replace(/[\u0300-\u036f]/g, "").toLowerCase();
const studentText = (x: Item) => x.intake.key === "ok" ? `Respondida em ${shortDate(x.intake.on!)}${x.intake.signed ? "" : ", sem assinatura"}`
  : x.intake.key === "again" ? "Nova anamnese pedida" : x.intake.key === "started" ? "Falta concluir" : x.entered ? "Falta responder" : "Ainda não entrou no app";

export function AnamnesesView({ items }: { items: Item[] }) {
  const [tab, setTab] = useKept<"todas" | "aluno" | "sara">("tab", "todas");
  const [q, setQ] = useKept("q", "");
  const groups = { todas: items, aluno: items.filter((x) => x.intake.key !== "ok"), sara: items.filter((x) => !x.exam) };
  const list = groups[tab].filter((x) => norm(x.name).includes(norm(q)));
  const done = items.length - groups.aluno.length;
  return (
    <div className="space-y-5">
      <PageHeader title="Anamneses" sub={`${done} de ${items.length} ${items.length === 1 ? "aluno respondeu" : "alunos responderam"}`} />
      <label className="relative block"><span className="sr-only">Buscar aluno</span><Search size={18} className="absolute left-4 top-1/2 -translate-y-1/2 text-muted" aria-hidden /><input className="input pl-11" type="search" placeholder="Buscar por nome" value={q} onChange={(e) => setQ(e.target.value)} /></label>
      <div className="seg" role="tablist" aria-label="Filtrar anamneses">
        {([["todas", "Todas"], ["aluno", `Falta o aluno (${groups.aluno.length})`], ["sara", `Falta a Sara (${groups.sara.length})`]] as const).map(([k, l]) => (
          <button key={k} type="button" role="tab" aria-selected={tab === k} className="seg-item leading-tight" onClick={() => setTab(k)}>{l}</button>))}
      </div>
      {list.length === 0 ? <EmptyState icon={<ClipboardList />} title={q ? "Ninguém com esse nome" : tab === "todas" ? "Nenhum aluno em atividade" : "Tudo em dia"} /> : (
        <ul className="grid gap-4 lg:grid-cols-2">
          {list.map((x) => (
            <li key={x.id} className="card space-y-4">
              <Link href={`/master/alunos/${x.id}`} className="flex min-h-11 items-center gap-3.5"><Avatar name={x.name} photo={x.photo} /><span className="min-w-0 break-words font-serif text-xl leading-tight">{x.name}</span></Link>
              {x.risks.length > 0 && <p className="flex gap-2 rounded-2xl bg-[#fdf3f1] px-3.5 py-3 text-sm leading-snug text-danger"><ShieldAlert size={18} className="shrink-0" aria-hidden /><span><span className="sr-only">Atenção: </span>{x.risks.join(", ")}</span></p>}
              <div className="grid grid-cols-2 gap-3">
                <Box href={`/master/ficha/${x.id}?aba=aluno`} icon={<ClipboardList />} title="Anamnese do aluno" text={studentText(x)} ok={x.intake.key === "ok"} who={x.name} />
                <Box href={`/master/ficha/${x.id}`} icon={<Stethoscope />} title="Avaliação da Sara" text={x.exam ? `Feita em ${shortDate(x.exam)}` : "Falta fazer"} ok={!!x.exam} who={x.name} />
              </div>
              <IntakeRequest clientId={x.id} name={x.name} phone={x.phone} entered={x.entered} state={x.intake} quiet />
            </li>
          ))}
        </ul>
      )}
    </div>
  );
}
function Box({ href, icon, title, text, ok, who }: { href: string; icon: React.ReactNode; title: string; text: string; ok: boolean; who: string }) {
  return (
    <Link href={href} aria-label={`${title}, ${who}: ${text}`} className={`flex flex-col gap-2 rounded-2xl p-3.5 ring-1 ring-inset transition active:opacity-80 ${ok ? "bg-brand-soft ring-line" : "bg-gold-soft ring-gold/40"}`}>
      <span className={`[&>svg]:size-5 ${ok ? "text-brand" : "text-accent"}`} aria-hidden>{icon}</span>
      <span><span className="block text-sm font-medium leading-snug">{title}</span><span className={`mt-0.5 block text-sm leading-snug ${ok ? "text-muted" : "text-accent"}`}>{text}</span></span>
    </Link>
  );
}
