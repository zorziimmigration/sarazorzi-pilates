"use client";
import { useState } from "react";
import { Download, Share2 } from "lucide-react";
import type { Report } from "@/lib/report";

const canSend = () => typeof navigator !== "undefined" && !!navigator.canShare?.({ files: [new File([""], "a.pdf", { type: "application/pdf" })] });

/** Baixa o PDF ou abre o compartilhamento do celular (WhatsApp, e-mail, arquivos). */
export function ReportButtons({ report, main = "btn-primary" }: { report: Report; main?: string }) {
  const [busy, setBusy] = useState<"down" | "send" | null>(null);
  const [err, setErr] = useState<string | null>(null);
  const run = async (kind: "down" | "send") => {
    setBusy(kind); setErr(null);
    try {
      const { reportPdf } = await import("@/lib/report-pdf");
      const { blob, name } = await reportPdf(report);
      let sent = false;
      if (kind === "send" && canSend()) {
        try { await navigator.share({ files: [new File([blob], name, { type: "application/pdf" })] }); sent = true; }
        catch (e) { sent = e instanceof DOMException && e.name === "AbortError"; } // desistiu de enviar: não baixa
      }
      if (!sent) { const url = URL.createObjectURL(blob), a = document.createElement("a"); a.href = url; a.download = name; a.click(); setTimeout(() => URL.revokeObjectURL(url), 60000); }
    } catch { setErr("Não foi possível gerar o PDF. Tente novamente."); }
    setBusy(null);
  };
  return (
    <div className="space-y-2">
      <div className="flex gap-2">
        <button type="button" className={`${main} flex-1`} disabled={!!busy} onClick={() => run("down")}><Download size={17} aria-hidden /> {busy === "down" ? "Gerando…" : "Baixar PDF"}</button>
        <button type="button" className="btn-soft" disabled={!!busy} onClick={() => run("send")}><Share2 size={17} aria-hidden /> {busy === "send" ? "Gerando…" : "Enviar"}</button>
      </div>
      {err && <p role="alert" className="text-sm text-danger">{err}</p>}
    </div>
  );
}
