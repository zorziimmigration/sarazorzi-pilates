"use client";
import { useSyncExternalStore } from "react";
import { MessageCircle } from "lucide-react";
import { firstName } from "@/lib/format";
import { appLink } from "@/lib/app-link";
import { waLink } from "@/lib/wa";

const never = () => () => {};
/** Link direto da anamnese. Quem não está no app entra com o e-mail e cai na ficha pendente. */
export function useIntakeLink() {
  return useSyncExternalStore(never, () => appLink("/aluno/anamnese"), () => (process.env.NEXT_PUBLIC_APP_URL ?? "") + "/aluno/anamnese");
}
/** Abre o WhatsApp do aluno com a cobrança pronta e o link da ficha. */
export function ChargeIntake({ name, phone, again = false, className = "btn-primary w-full" }: { name: string; phone: string | null; again?: boolean; className?: string }) {
  const link = useIntakeLink(), who = firstName(name.includes("@") ? "" : name);
  const text = `${who ? `Oi, ${who}!` : "Oi!"} ${again ? "Precisamos atualizar a sua ficha de anamnese" : "Falta preencher a sua ficha de anamnese"} do pilates. Leva poucos minutos: abra o link, responda e assine.\n\n${link}\n\nSe o app pedir, entre com o e-mail cadastrado no estúdio. 💙 Sara Zorzi Pilates`;
  return (
    <a className={className} target="_blank" rel="noopener noreferrer" href={waLink(phone, text)} aria-label={`Cobrar anamnese de ${name} pelo WhatsApp`}>
      <MessageCircle size={18} aria-hidden /> Cobrar anamnese
    </a>
  );
}
