"use client";
import { useEffect, useRef } from "react";
import { usePathname, useRouter } from "next/navigation";
import { ArrowLeft } from "lucide-react";
import { answerGuard, goBack, isHome, useBackHidden, useBackStep, useGuardOpen, useNavMemory } from "@/lib/nav-memory";

/** Seta de voltar. Fica sempre no canto superior esquerdo, em todas as telas menos o Início. */
export function BackButton({ bar = false }: { bar?: boolean }) {
  const path = usePathname(), hidden = useBackHidden();
  if (isHome(path) || hidden) return null;
  return bar
    ? <button type="button" onClick={goBack} aria-label="Voltar" className="-ml-2 grid size-11 shrink-0 place-items-center rounded-full border border-[#e2c27a]/50 bg-white/10 text-[#f6ead0] transition active:scale-95"><ArrowLeft size={21} aria-hidden /></button>
    : <button type="button" onClick={goBack} className="btn -ml-3 mb-3 hidden h-11 px-3 text-muted md:inline-flex print:hidden"><ArrowLeft size={19} aria-hidden /> Voltar</button>;
}

/** Guarda o caminho percorrido e pergunta antes de perder texto não salvo. */
export function NavMemory() {
  useNavMemory(useRouter());
  const open = useGuardOpen(), ref = useRef<HTMLDialogElement>(null);
  useEffect(() => { const d = ref.current; if (open && !d?.open) d?.showModal(); else if (!open && d?.open) d.close(); }, [open]);
  return (
    <dialog ref={ref} onCancel={(e) => { e.preventDefault(); answerGuard(false); }} aria-labelledby="sair-titulo" className="m-auto w-[min(24rem,calc(100vw-2.5rem))] rounded-3xl bg-card p-6 text-ink shadow-2xl backdrop:bg-[#14243b]/55">
      <h2 id="sair-titulo" className="font-serif text-2xl leading-tight">Sair sem salvar?</h2>
      <p className="mt-2 text-muted">O que você escreveu nesta tela ainda não foi salvo.</p>
      <div className="mt-5 grid gap-2.5">
        <button type="button" className="btn-primary w-full" onClick={() => answerGuard(false)}>Continuar editando</button>
        <button type="button" className="btn w-full text-danger" onClick={() => answerGuard(true)}>Sair sem salvar</button>
      </div>
    </dialog>
  );
}
/** Para telas obrigatórias, em que não há para onde voltar. */
export function HideBack() { useBackStep("hide"); return null; }
