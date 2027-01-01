"use client";
import { useState, useTransition } from "react";
import { BadgeCheck, Clock } from "lucide-react";
import { reportPayment } from "./actions";

export function PaidButton({ competence, report }: { competence: string; report: string | null }) {
  const [busy, start] = useTransition();
  const [error, setError] = useState("");
  if (report === "aguardando") return (
    <div role="status" className="mt-4 rounded-2xl bg-white/10 p-4"><p className="flex items-center gap-2 font-medium"><Clock size={18} className="text-[#f0dca9]" aria-hidden /> A Sara foi avisada</p>
      <p className="mt-1 text-sm text-white/85">Ela vai conferir no banco. Você recebe um aviso quando o pagamento for confirmado.</p></div>
  );
  return (
    <div className="mt-4">
      {report === "recusado" && <p className="mb-3 rounded-2xl bg-white/10 p-4 text-sm text-white/90">A Sara ainda não encontrou o seu pagamento. Envie o comprovante para ela ou avise de novo.</p>}
      {!report && <p className="mb-3 text-center text-sm text-white/75">Depois de pagar, toque em Já paguei para avisar a Sara.</p>}
      <button type="button" disabled={busy} onClick={() => start(async () => { try { setError((await reportPayment(competence))?.error ?? ""); } catch { setError("Sem conexão. Tente novamente."); } })} className="btn w-full bg-white text-[#1b3d69]"><BadgeCheck size={19} aria-hidden /> {busy ? "Avisando…" : "Já paguei"}</button>
      {error && <p role="alert" className="mt-2 text-center text-sm text-white">{error}</p>}
    </div>
  );
}
