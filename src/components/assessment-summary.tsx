import { BodyMap } from "@/components/body-map";
import { shortDate } from "@/lib/format";
import { historyOf, measuresOf, planOf, type AssessmentData } from "@/lib/assessment";

/** Resumo da avaliação. Com `first`, mostra cada medida ao lado da primeira avaliação. */
export function AssessmentSummary({ d, first }: { d: AssessmentData; first: { on: string; data: AssessmentData } | null }) {
  const now = measuresOf(d), old = first ? measuresOf(first.data) : [];
  const rows = now.map((m, i) => ({ ...m, before: old[i]?.text ?? "", trend: m.rank != null && old[i]?.rank != null ? Math.sign(m.rank - old[i].rank!) : 0 })).filter((m) => m.text || m.before);
  const groups = [...new Set(rows.map((r) => r.group))];
  const notes: Record<string, string | undefined> = { Postura: d.posture_notes, "Mobilidade e flexibilidade": d.mobility_notes, "Equilíbrio e respiração": [d.strength_notes, d.breathing_notes].filter(Boolean).join("\n"), "Testes funcionais": d.func_notes, Testes: d.tests_notes };
  const extra = Object.entries(notes).filter(([g, v]) => v && !groups.includes(g)) as [string, string][];
  return (
    <div className="space-y-4">
      <Texts title="Queixa e histórico" rows={historyOf(d)} />
      {!!d.pain_map?.length && <section className="card"><h3 className="mb-3 font-serif text-xl">Mapa de dor</h3><div className="mx-auto max-w-xs"><BodyMap regions={d.pain_map} /></div></section>}
      {rows.length > 0 && (
        <section className="card">
          <h3 className="font-serif text-xl">{first ? "Comparação com a primeira" : "Exame físico"}</h3>
          {first && <p className="mt-1 text-sm text-muted">Primeira avaliação em {shortDate(first.on)}. <span className="text-ok">Verde melhorou</span>, <span className="text-danger">vermelho piorou</span>.</p>}
          {groups.map((g) => (
            <div key={g} className="mt-4 break-inside-avoid">
              <p className="eyebrow">{g}</p>
              <table className="w-full text-[.95rem]">
                <thead className={first ? "text-left text-xs text-muted" : "sr-only"}><tr><th className="py-1 font-normal">Item</th>{first && <th className="w-[30%] px-2 font-normal">Primeira</th>}<th className={first ? "w-[32%] font-normal" : ""}>{first ? "Agora" : "Resultado"}</th></tr></thead>
                <tbody className="divide-y divide-line">
                  {rows.filter((r) => r.group === g).map((r) => (
                    <tr key={r.key} className="align-top"><th scope="row" className="py-2.5 pr-2 text-left font-normal text-muted">{r.label}</th>
                      {first && <td className="px-2 py-2.5">{r.before || "Não avaliado"}</td>}
                      <td className={`py-2.5 font-medium ${first ? "" : "text-right"} ${r.trend > 0 ? "text-ok" : r.trend < 0 ? "text-danger" : ""}`}>{r.text || "Não avaliado"}{r.trend !== 0 && <span className="sr-only">{r.trend > 0 ? ", melhorou" : ", piorou"}</span>}</td></tr>
                  ))}
                </tbody>
              </table>
              {notes[g] && <p className="mt-2 whitespace-pre-line text-sm">{notes[g]}</p>}
            </div>
          ))}
        </section>
      )}
      {extra.length > 0 && <Texts title="Observações" rows={extra} />}
      <Texts title="Diagnóstico e plano" rows={planOf(d)} />
    </div>
  );
}
function Texts({ title, rows }: { title: string; rows: [string, string][] }) {
  return (
    <section className="card"><h3 className="mb-2 font-serif text-xl">{title}</h3>
      <dl className="divide-y divide-line">{rows.map(([t, v]) => (
        <div key={t} className="break-inside-avoid py-3 sm:grid sm:grid-cols-[1fr_1.6fr] sm:gap-5"><dt className="text-sm text-muted">{t}</dt><dd className={`mt-0.5 whitespace-pre-line break-words leading-snug sm:mt-0 ${v ? "font-medium" : "text-sm text-muted"}`}>{v || "Não preenchido"}</dd></div>
      ))}</dl>
    </section>
  );
}
