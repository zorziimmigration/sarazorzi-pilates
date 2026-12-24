"use client";
import { FileSpreadsheet, Printer } from "lucide-react";
import type { ReportRow } from "./page";

export function ReportTools({ rows, month }: { rows: ReportRow[]; month: string }) {
  const csv = () => {
    // aspas e prefixo impedem que um nome seja lido como fórmula pela planilha
    const cell = (v: string | number) => { const s = String(v); return `"${(/^[=+\-@\t]/.test(s) ? "'" + s : s).replace(/"/g, '""')}"`; };
    const money = (c: number) => (c / 100).toFixed(2).replace(".", ",");
    const lines = [["Aluno", "Aulas", "Presenças", "Faltas sem aviso", "Faltas avisadas", "Avisos fora do prazo", "Reposições", "Mensalidade", "Recebido", "Situação"],
      ...rows.map((r) => [r.nome, r.aulas, r.presencas, r.faltas, r.avisadas, r.fora_prazo, r.reposicoes, money(r.devido), money(r.pago), r.pagamento ?? "não lançada"])];
    const url = URL.createObjectURL(new Blob(["\ufeff" + lines.map((l) => l.map(cell).join(";")).join("\r\n")], { type: "text/csv;charset=utf-8" }));
    const a = document.createElement("a"); a.href = url; a.download = `relatorio-sara-zorzi-${month}.csv`; a.click();
    setTimeout(() => URL.revokeObjectURL(url), 10000);
  };
  return <div className="flex gap-2 print:hidden"><button className="btn-soft flex-1" onClick={csv}><FileSpreadsheet size={18} aria-hidden /> Planilha</button><button className="btn-soft flex-1" onClick={() => window.print()}><Printer size={18} aria-hidden /> Imprimir ou PDF</button></div>;
}
