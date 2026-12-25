"use client";
import { useState } from "react";
import { Star, X } from "lucide-react";
import { answerReview } from "@/app/aluno/growth-actions";

// Aparece uma vez, para todo aluno que chega ao marco. Não pergunta antes se gostou nem oferece nada em troca (regras do Google).
export function ReviewInvite({ url, milestone }: { url: string; milestone: number }) {
  const [open, setOpen] = useState(true);
  if (!open) return null;
  const close = (choice: "abriu" | "dispensou") => { setOpen(false); answerReview(choice).catch(() => {}); };
  return (
    <section className="card relative border-gold/45 bg-gold-soft" aria-label="Avaliar o estúdio">
      <button type="button" className="absolute right-1.5 top-1.5 grid size-11 place-items-center text-muted" aria-label="Agora não" onClick={() => close("dispensou")}><X size={18} /></button>
      <p className="eyebrow pr-10">Você chegou a {milestone} {milestone === 1 ? "aula" : "aulas"}</p>
      <p className="mt-2 font-serif text-2xl leading-tight">Como tem sido sua experiência?</p>
      <p className="mt-1.5 text-sm text-muted">Sua opinião sincera no Google ajuda outras pessoas a conhecer o estúdio.</p>
      <a href={url} target="_blank" rel="noreferrer" className="btn-primary mt-4 w-full" onClick={() => close("abriu")}><Star size={19} aria-hidden /> Avaliar no Google</a>
    </section>
  );
}
