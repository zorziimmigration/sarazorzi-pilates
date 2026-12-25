"use client";
import Image from "next/image";
import { useRef, useState } from "react";
import { Check, Copy, MessageCircle, QrCode } from "lucide-react";

export function PixPay({ code, qr, amount, receiptUrl }: { code: string; qr: string; amount: string; receiptUrl: string | null }) {
  const [state, setState] = useState<"idle" | "copied" | "manual">("idle");
  const field = useRef<HTMLTextAreaElement>(null);
  async function copy() {
    try { await navigator.clipboard.writeText(code); setState("copied"); }
    catch { setState("manual"); setTimeout(() => field.current?.select(), 50); }
  }
  return (
    <div className="mt-5">
      <button type="button" onClick={copy} className="btn-gold h-14 w-full text-base">{state === "copied" ? <><Copy size={19} aria-hidden /> Copiar de novo</> : <><Copy size={19} aria-hidden /> Pagar agora com Pix</>}</button>
      <div role="status">
        {state === "copied" && <div className="mt-4 rounded-2xl bg-white/10 p-4">
          <p className="flex items-center gap-2 font-medium"><Check size={18} className="text-[#f0dca9]" aria-hidden /> Código Pix copiado</p>
          <ol className="mt-2 list-decimal space-y-1 pl-5 text-sm text-white/90"><li>Abra o aplicativo do seu banco.</li><li>Entre em Pix e escolha <strong>Pix Copia e Cola</strong>.</li><li>Cole o código, digite o valor <strong className="whitespace-nowrap">{amount}</strong>, confira o nome e confirme.</li></ol>
        </div>}
        {state === "manual" && <p className="mt-4 text-sm text-white/90">Seu navegador não deixou copiar sozinho. Copie o código abaixo e cole em Pix Copia e Cola, no aplicativo do seu banco. Depois, digite o valor: <strong className="whitespace-nowrap">{amount}</strong></p>}
      </div>
      {state === "manual" && <textarea ref={field} readOnly rows={4} value={code} aria-label="Código Pix Copia e Cola" onFocus={(e) => e.currentTarget.select()} className="mt-3 w-full break-all rounded-2xl bg-white p-3 text-sm text-[#1b3d69]" />}
      <details className="mt-3 text-center"><summary className="inline-flex min-h-11 cursor-pointer list-none items-center gap-2 text-sm text-white/85 underline underline-offset-4"><QrCode size={17} aria-hidden /> Ver QR Code</summary>
        <p className="mt-1 text-sm text-white/85">De outro aparelho, leia o código no aplicativo do banco e digite o valor: <strong className="whitespace-nowrap text-white">{amount}</strong></p>
        <Image src={qr} alt="QR Code Pix desta mensalidade" width={220} height={220} unoptimized className="mx-auto mt-2 rounded-2xl bg-white p-2" />
      </details>
      {receiptUrl && <a href={receiptUrl} target="_blank" rel="noopener noreferrer" className="btn mt-2 w-full border border-white/35 text-white"><MessageCircle size={18} aria-hidden /> Enviar comprovante</a>}
      <p className="mt-3 text-center text-sm text-white/75">O estúdio confirma o recebimento e depois atualiza esta tela.</p>
    </div>
  );
}
