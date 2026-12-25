import type { Metadata, Viewport } from "next";
import Image from "next/image";
import Link from "next/link";
import { redirect } from "next/navigation";
import { AtSign, CalendarPlus, Clock, Eye, HeartHandshake, MapPin, MessageCircle } from "lucide-react";
import { Logo } from "@/components/logo";
import { StudioVideo } from "@/components/studio-video";
import { supabaseConfig } from "@/lib/env";
import { supabaseServer } from "@/lib/supabase/server";
import { mapsLink, openingHours, serviceColor } from "@/lib/studio";
import { phoneBR } from "@/lib/format";
import { waLink } from "@/lib/wa";
import { TrialForm } from "./trial-form";

type Studio = {
  live: boolean; whatsapp: string | null; address: string | null; instagram: string | null; maps_url: string | null; class_minutes: number; note: string | null; crefito: string | null;
  capacity: number | null; hours: { weekday: number; start_time: string }[]; services: { name: string; description: string | null; color: string }[];
};
const title = "Aula experimental de Pilates | Studio Sara Zorzi";
const description = "Pilates em turmas pequenas, com a fisioterapeuta Sara Zorzi, em Jundiaí. Peça sua aula experimental.";
export const metadata: Metadata = {
  metadataBase: new URL(process.env.NEXT_PUBLIC_APP_URL || "https://sarazorzi-pilates.zorziimmigration.workers.dev"),
  title, description, alternates: { canonical: "/aula-experimental" },
  openGraph: { title, description, url: "/aula-experimental", locale: "pt_BR", type: "website", images: ["/brand/fotos/estudio.jpg"] },
};
export const viewport: Viewport = { maximumScale: 5, userScalable: true };
const GALLERY = [["estudio", "Sala de Pilates do estúdio"], ["reformer", "Aparelhos Reformer"], ["cadillac", "Aparelho Cadillac"], ["barrel", "Ladder Barrel"], ["recepcao", "Recepção do estúdio"], ["cantinho-do-cafe", "Cantinho do café"]];

export default async function AulaExperimental({ searchParams }: { searchParams: Promise<{ i?: string }> }) {
  if (!supabaseConfig().ok) redirect("/entrar");
  const sp = await searchParams;
  const { data } = await (await supabaseServer()).rpc("public_studio");
  const s = data as Studio | null;
  if (!s) redirect("/entrar");
  const code = /^[0-9a-f]{10}$/.test(sp.i ?? "") ? sp.i! : null;
  const maps = mapsLink(s.address, s.maps_url), hours = openingHours(s.hours);
  const wa = s.whatsapp && waLink(s.whatsapp, "Olá! Quero saber mais sobre a aula experimental.");
  return (
    <main className="bg-bg">
      {!s.live && <p className="flex items-center justify-center gap-2 bg-gold-soft px-5 py-3 text-center text-sm font-medium text-accent"><Eye size={17} aria-hidden /> Prévia. O público ainda não vê esta página.</p>}

      <section className="relative overflow-hidden bg-brand-deep text-white lg:grid lg:min-h-[38rem] lg:grid-cols-2">
        <div className="relative h-[19rem] [mask-image:linear-gradient(#000_65%,transparent)] sm:h-[26rem] lg:order-2 lg:h-auto lg:[mask-image:linear-gradient(to_left,#000_70%,transparent)]" aria-hidden><StudioVideo /></div>
        <div className="relative mx-auto flex max-w-xl flex-col items-center px-6 pb-12 text-center lg:items-start lg:justify-center lg:py-16 lg:pl-12 lg:text-left">
          <Logo className="[&_img]:h-16" />
          {code && <p className="mt-6 inline-flex items-center gap-2 rounded-full border border-[#e2c27a]/50 bg-white/10 px-4 py-2 text-sm text-[#f6ead0]"><HeartHandshake size={17} aria-hidden /> Você recebeu um convite</p>}
          <h1 className="mt-6 font-serif text-[2.7rem] leading-[1.05] sm:text-6xl">Pilates com atenção em cada movimento.</h1>
          <p className="mt-4 text-lg text-white/85">Turmas de até {s.capacity ?? 4} alunos, com a fisioterapeuta Sara Zorzi, em Jundiaí.</p>
          <a href="#agendar" className="btn-gold mt-7 h-14 w-full text-base sm:w-auto sm:px-8"><CalendarPlus size={20} aria-hidden /> Agendar aula experimental</a>
          {wa && <a href={wa} target="_blank" rel="noreferrer" className="btn mt-2 text-white/90"><MessageCircle size={19} aria-hidden /> Tirar uma dúvida</a>}
        </div>
      </section>

      <div className="mx-auto max-w-5xl space-y-14 px-5 py-12 md:px-8 lg:space-y-20 lg:py-20">
        <section aria-label="Como funciona">
          <h2 className="text-center font-serif text-4xl">Como funciona</h2>
          <ol className="mt-7 grid gap-3 md:grid-cols-3">
            {[["Você pede", "Deixe seu nome, WhatsApp e o período que prefere."], ["A Sara combina", "Ela chama você no WhatsApp e acerta o dia e o horário."], ["Você conhece", `Uma aula de ${s.class_minutes} minutos, no estúdio.`]].map(([t, d], i) => (
              <li key={t} className="card flex items-start gap-4 md:flex-col"><span className="grid size-11 shrink-0 place-items-center rounded-full bg-gradient-to-br from-[#3d72b0] to-[#1b3d69] font-serif text-xl text-[#f3dfae]" aria-hidden>{i + 1}</span><div><h3 className="font-serif text-2xl leading-tight">{t}</h3><p className="mt-1 text-muted">{d}</p></div></li>))}
          </ol>
        </section>

        <section className="grid items-start gap-6 lg:grid-cols-2 lg:gap-12">
          <div id="agendar" className="scroll-mt-6 lg:order-2">
            <h2 className="font-serif text-4xl">Peça sua aula</h2>
            {s.note && <p className="mt-2 whitespace-pre-line text-muted">{s.note}</p>}
            <div className="mt-5"><TrialForm whatsapp={s.whatsapp} code={code} /></div>
          </div>
          <div className="card overflow-hidden p-0">
            <div className="relative h-[26rem] lg:h-[34rem]"><Image src="/brand/fotos/sara.jpg" alt="Sara Zorzi, fisioterapeuta" fill sizes="(max-width: 1024px) 100vw, 480px" className="object-cover object-top" /></div>
            <div className="p-6 text-center"><p className="eyebrow">Quem cuida de você</p><p className="mt-2 font-serif text-4xl">Sara Zorzi</p><p className="mt-1 text-muted">Fisioterapeuta{s.crefito && <span className="block">CREFITO {s.crefito.replace(/^crefito[\s:-]*/i, "")}</span>}</p></div>
          </div>
        </section>

        <section>
          <h2 className="font-serif text-4xl">Nosso espaço</h2>
          <ul className="-mx-5 mt-5 flex snap-x snap-mandatory gap-3 overflow-x-auto px-5 pb-2 [scrollbar-width:none] md:mx-0 md:grid md:grid-cols-3 md:px-0" tabIndex={0} aria-label="Fotos do estúdio">
            {GALLERY.map(([f, alt]) => <li key={f} className="relative h-80 w-60 shrink-0 snap-center overflow-hidden rounded-3xl md:h-72 md:w-auto"><Image src={`/brand/fotos/${f}.jpg`} alt={alt} fill sizes="(max-width: 768px) 240px, 320px" className="object-cover" /></li>)}
          </ul>
        </section>

        {s.services.length > 0 && <section>
          <h2 className="font-serif text-4xl">O que fazemos</h2>
          <ul className="mt-5 grid gap-3 md:grid-cols-2">{s.services.map((v) => (
            <li key={v.name} className="card flex gap-4"><span className={`w-1 shrink-0 rounded-full ${serviceColor(v.color).bg}`} aria-hidden /><div><h3 className={`font-serif text-2xl leading-tight ${serviceColor(v.color).text}`}>{v.name}</h3>{v.description && <p className="mt-1 text-muted">{v.description}</p>}</div></li>))}</ul>
        </section>}

        <section className="card-hero" aria-label="Onde estamos">
          <h2 className="font-serif text-4xl">Venha nos visitar</h2>
          <ul className="mt-5 grid gap-5 md:grid-cols-2">
            {s.address && <li className="flex gap-3.5"><MapPin size={21} className="mt-0.5 shrink-0 text-[#e2c27a]" aria-hidden /><span>{s.address}{maps && <a href={maps} target="_blank" rel="noreferrer" className="flex min-h-11 items-center font-medium text-[#f3dfae] underline underline-offset-4">Como chegar</a>}</span></li>}
            {hours.length > 0 && <li className="flex gap-3.5"><Clock size={21} className="mt-0.5 shrink-0 text-[#e2c27a]" aria-hidden /><span>{hours.map((h) => <span key={h.days} className="block"><span className="block">{h.days}</span><span className="block text-white/80">{h.hours}</span></span>)}</span></li>}
          </ul>
          <div className="mt-6 grid gap-2.5 sm:grid-cols-2">
            {wa && <a href={wa} target="_blank" rel="noreferrer" className="btn border border-white/25 bg-white/10"><MessageCircle size={19} aria-hidden /> {phoneBR(s.whatsapp)}</a>}
            {s.instagram && <a href={`https://www.instagram.com/${s.instagram}`} target="_blank" rel="noreferrer" className="btn border border-white/25 bg-white/10"><AtSign size={19} aria-hidden /> {s.instagram}</a>}
          </div>
        </section>
        <p className="text-center text-sm text-muted">Já é aluno? <Link href="/entrar" className="inline-flex min-h-11 items-center font-medium text-brand">Entrar no app</Link></p>
      </div>
    </main>
  );
}
