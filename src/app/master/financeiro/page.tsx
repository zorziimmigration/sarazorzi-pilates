import { requireRole } from "@/lib/supabase/server";
export default async function Financeiro() {
  await requireRole("master");
  return (
    <div className="space-y-4">
      <h1 className="font-serif text-3xl">Financeiro</h1>
      <div className="card">
        <p className="font-semibold">Em construção (Fase 3)</p>
        <p className="text-muted text-sm mt-1">Mensalidades, pagamentos, despesas, DRE, fluxo de caixa, metas e simulador chegam na próxima etapa. Os valores de mensalidade e vencimento já cadastrados nos alunos serão usados automaticamente.</p>
      </div>
    </div>
  );
}
