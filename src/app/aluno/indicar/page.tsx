import { redirect } from "next/navigation";
import { HeartHandshake } from "lucide-react";
import { requireRole } from "@/lib/supabase/server";
import { appUrl } from "@/lib/app-url";
import { CopyButton } from "@/components/copy-button";
import { ShareButton } from "@/components/share-button";
import { PageHeader } from "@/components/ui";
import type { Growth } from "@/lib/studio";

export default async function Indicar() {
  const { sb } = await requireRole("student");
  const { data } = await sb.rpc("my_growth");
  const g = data as Growth | null;
  if (!g?.code) redirect("/aluno");
  const url = `${await appUrl()}/aula-experimental?i=${g.code}`;
  return (
    <div className="space-y-6">
      <PageHeader title="Indique um amigo" sub="Convide alguém para conhecer o estúdio." />
      <section className="card-hero text-center">
        <span className="mx-auto grid size-16 place-items-center rounded-full bg-white/10 text-[#f3dfae] ring-1 ring-[#e2c27a]/50"><HeartHandshake size={28} strokeWidth={1.6} aria-hidden /></span>
        <p className="mt-5 font-serif text-3xl leading-tight">Cuidar de si é melhor em boa companhia.</p>
        <p className="mt-3 text-white/85">Seu amigo pede uma aula experimental pelo link e a Sara combina o horário com ele.</p>
        <ShareButton className="btn-gold mt-6 w-full" url={url} text="Faço Pilates no Studio Sara Zorzi e lembrei de você. Peça uma aula experimental por aqui:">Enviar convite</ShareButton>
      </section>
      {g.note && <section className="card"><h2 className="font-serif text-2xl">Recado do estúdio</h2><p className="mt-2 whitespace-pre-line text-muted">{g.note}</p></section>}
      <section className="card space-y-3">
        <h2 className="font-serif text-2xl">Seu link</h2>
        <p className="break-all rounded-2xl bg-bg px-4 py-3 text-sm">{url}</p>
        <CopyButton text={url} className="btn-soft w-full">Copiar link</CopyButton>
        <p className="text-sm text-muted">Seu amigo não vê seu nome na página. Só a Sara sabe que a indicação foi sua.</p>
      </section>
    </div>
  );
}
