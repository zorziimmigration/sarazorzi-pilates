import Image from "next/image";
import { ArrowDown, AtSign, CalendarPlus, Clock, Eye, MapPin, MessageCircle, UserRound } from "lucide-react";
import { TrialForm } from "@/app/aula-experimental/trial-form";
import { StudioVideo } from "@/components/studio-video";
import { crefitoLabel, type Studio } from "@/lib/public-studio";
import { mapsLink, openingHours } from "@/lib/studio";
import { phoneBR } from "@/lib/format";
import { SITE_URL } from "@/lib/site";
import { waLink } from "@/lib/wa";
import { Spine } from "./spine";

const GEAR = [
  ["reformer", "sala", "Reformer", "Um carrinho que desliza sobre trilhos, com molas que ajudam ou desafiam o movimento."],
  ["cadillac", "cadillac", "Cadillac", "Uma maca com estrutura alta, barras e molas, para trabalhar deitado, sentado ou em pé."],
  ["barrel", "barrel", "Ladder Barrel", "Um arco acolchoado de frente para uma escada, para alongar e fortalecer."],
  ["chair", "chair", "Chair", "Um assento com pedal de molas. Pequeno no tamanho, exigente no equilíbrio."],
  ["espaldar", "espaldar", "Espaldar", "Barras de madeira na parede, apoio para alongamentos e exercícios em pé."],
];
const STEPS = [
  ["Você pede a aula", "Leva um minuto, aqui mesmo. A Sara chama você no WhatsApp para combinar o dia."],
  ["Você conta do seu corpo", "Uma ficha de saúde com mapa do corpo mostra onde dói, o que já tratou e como é a sua rotina."],
  ["Você começa a se mover", "Horário marcado, turma pequena e acompanhamento de perto em cada movimento."],
];
const h2 = "font-serif text-[2.9rem] leading-[1] md:text-7xl";

export function Site({ s, login }: { s: Studio; login: string }) {
  const hours = openingHours(s.hours);
  const maps = mapsLink(s.address, s.maps_url);
  const wa = s.whatsapp ? waLink(s.whatsapp, "Olá! Vim pelo site e quero saber mais sobre o estúdio.") : null;
  const size = s.capacity ?? 4;
  const crefito = crefitoLabel(s.crefito);
  const place = (s.address ?? "").split(",");
  const business = {
    "@context": "https://schema.org", "@type": "LocalBusiness", name: "Studio Sara Zorzi", description: "Pilates e fisioterapia em Jundiaí", url: SITE_URL, image: `${SITE_URL}/brand/fotos/sala.jpg`,
    ...(s.whatsapp && { telephone: `+55${s.whatsapp.replace(/\D/g, "").replace(/^55(?=\d{10,11}$)/, "")}` }), ...(s.address && { address: s.address }), ...(s.instagram && { sameAs: [`https://www.instagram.com/${s.instagram}`] }),
  };
  return (
    <div className="site bg-bg text-ink">
      <script type="application/ld+json" dangerouslySetInnerHTML={{ __html: JSON.stringify(business).replace(/</g, "\\u003c") }} />
      <a href="#conteudo" className="sr-only z-50 rounded-xl bg-white p-3 text-ink focus:not-sr-only focus:fixed focus:left-3 focus:top-3">Ir para o conteúdo</a>
      <header className="fixed inset-x-0 top-0 z-40 bg-[#0e2341]/92 pt-[env(safe-area-inset-top)] text-white backdrop-blur-lg">
        <div className="mx-auto flex h-16 max-w-6xl items-center justify-between gap-4 px-5 md:h-[4.5rem] md:px-8">
          <a href="#topo" aria-label="Studio Sara Zorzi, início"><Image src="/brand/logo-ouro.png" alt="Sara Zorzi Fisioterapia e Pilates" width={900} height={201} priority className="h-8 w-auto md:h-10" /></a>
          <nav aria-label="Seções" className="ml-auto hidden gap-7 text-[.95rem] text-white/80 lg:flex">
            {[["#sara", "A Sara"], ["#estudio", "O estúdio"], ["#servicos", "Serviços"], ["#onde", "Onde fica"]].map(([href, l]) => <a key={href} href={href} className="py-3 transition hover:text-white">{l}</a>)}
          </nav>
          <a href={login} className="inline-flex h-11 shrink-0 items-center gap-2 rounded-full border border-[#e2c27a]/60 px-4 text-[.95rem] font-medium text-[#f3dfae] transition hover:bg-[#e2c27a]/15"><UserRound size={17} aria-hidden /> Área do aluno</a>
        </div>
        {!s.live && <p className="flex items-center justify-center gap-2 bg-gold-soft px-4 py-2 text-center text-sm text-ink"><Eye size={16} aria-hidden /> Prévia. O público ainda não vê este site.</p>}
      </header>

      <main id="topo">
        <Spine ending={<>
          <p className="font-serif text-[2.6rem] leading-[1.02] md:text-6xl">Uma vértebra de cada vez. Uma pessoa de cada vez.</p>
          <p className="mt-5 max-w-md text-lg text-white/80">Enrolar e desenrolar a coluna é um dos movimentos mais conhecidos do Pilates. Aqui você aprende com uma fisioterapeuta por perto.</p>
        </>}>
          <h1 className="font-serif text-[3.35rem] leading-[.95] md:text-[5.6rem]">Pilates, vértebra por vértebra.</h1>
          <p className="mt-5 max-w-md text-lg text-white/80">Com a fisioterapeuta Sara Zorzi, em Jundiaí. Turmas de até {size} pessoas.</p>
          <div className="mt-7 flex flex-wrap items-center gap-x-6 gap-y-3">
            <a href="#aula" className="btn-gold h-14 px-6"><CalendarPlus size={19} aria-hidden /> Agendar aula experimental</a>
            <span className="site-hint inline-flex items-center gap-2 text-sm text-white/65"><ArrowDown size={16} aria-hidden /> Role para desenrolar</span>
          </div>
        </Spine>

        <section id="sara" className="mx-auto grid max-w-6xl scroll-mt-20 md:grid-cols-[1.05fr_1fr] md:px-8 md:pt-28">
          <div id="conteudo" className="site-photo relative aspect-[4/5] overflow-hidden md:rounded-[2rem]"><Image src="/brand/fotos/sara.jpg" alt="Sara Zorzi, de jaleco branco, sentada à mesa ao lado de um modelo de coluna" fill sizes="(max-width: 768px) 100vw, 600px" className="object-cover object-[60%_30%]" /></div>
          <div className="px-6 pt-10 md:self-end md:pb-6 md:pl-16 md:pr-0">
            <h2 className={h2}>Primeiro ela ouve. Depois vem o exercício.</h2>
            <p className="mt-6 text-lg text-muted">Onde dói, o que você já tratou, como é a sua rotina. Essas respostas ficam na sua ficha e acompanham você no estúdio.</p>
            <div className="mt-8 border-l-2 border-gold pl-5"><p className="font-serif text-3xl">Sara Zorzi</p><p className="mt-1 text-muted">Fisioterapeuta{crefito && `, ${crefito}`}</p></div>
          </div>
        </section>

        <section id="estudio" className="scroll-mt-16 pt-20 md:pt-32">
          <div className="relative h-[58svh] overflow-hidden bg-brand-deep md:h-[88svh]">
            <StudioVideo clip="estudio" />
            <div className="absolute inset-0 bg-[linear-gradient(to_top,rgba(14,35,65,.86),transparent_58%)]" aria-hidden />
            <h2 className={`${h2} absolute inset-x-0 bottom-0 mx-auto max-w-6xl px-6 pb-10 text-white md:px-8 md:pb-16`}>Luz do dia, madeira e um cantinho do café.</h2>
          </div>
        </section>

        <section className="pt-16 md:pt-24" aria-labelledby="aparelhos">
          <div className="mx-auto max-w-6xl px-6 md:px-8"><h2 id="aparelhos" className={h2}>Os aparelhos</h2><p className="mt-4 max-w-xl text-lg text-muted">Molas, barras e apoios. Cada um tem o seu jeito de ajudar o corpo.</p></div>
          <ul className="site-rail mt-9 flex snap-x snap-mandatory gap-4 overflow-x-auto pb-4 md:gap-6" tabIndex={0} aria-label="Aparelhos do estúdio">
            {GEAR.map(([k, file, name, text]) => (
              <li key={k} className="w-[78vw] max-w-[25rem] shrink-0 snap-start">
                <div className="relative aspect-[3/4] overflow-hidden rounded-[1.75rem] bg-brand-soft"><Image src={`/brand/fotos/${file}.jpg`} alt={`${name} do estúdio`} fill sizes="(max-width: 520px) 78vw, 400px" className={`object-cover ${k === "reformer" ? "object-[62%_50%]" : ""}`} /></div>
                <h3 className="mt-5 font-serif text-3xl">{name}</h3><p className="mt-1.5 text-muted">{text}</p>
              </li>))}
          </ul>
        </section>

        {s.services.length > 0 && <section id="servicos" className="mx-auto max-w-6xl scroll-mt-20 px-6 pt-20 md:px-8 md:pt-32">
          <h2 className={h2}>O que você encontra aqui</h2>
          <ul className="mt-9 border-t border-ink/15">{s.services.map((v) => (
            <li key={v.name} className="grid gap-1.5 border-b border-ink/15 py-6 md:grid-cols-[1.1fr_1fr] md:items-baseline md:gap-10 md:py-8"><h3 className="font-serif text-[2rem] leading-tight md:text-5xl">{v.name}</h3>{v.description && <p className="text-lg text-muted">{v.description}</p>}</li>))}</ul>
        </section>}

        <section className="mx-auto max-w-6xl px-6 pt-20 md:px-8 md:pt-32" aria-labelledby="comeco">
          <h2 id="comeco" className={h2}>Como é o começo</h2>
          <ol className="mt-10 grid gap-9 md:grid-cols-3 md:gap-12">{STEPS.map(([t, d], i) => (
            <li key={t}><span className="font-serif text-6xl leading-none text-gold" aria-hidden>{i + 1}</span><h3 className="mt-3 font-serif text-3xl">{t}</h3><p className="mt-2 text-muted">{d}</p></li>))}</ol>
        </section>

        <section className="mt-20 overflow-hidden bg-[#0e2341] text-white md:mt-32" aria-labelledby="app">
          <div className="mx-auto grid max-w-6xl gap-12 px-6 pt-16 md:grid-cols-2 md:px-8 md:pt-24">
            <div className="md:self-center md:pb-24">
              <h2 id="app" className={h2}>O estúdio também cabe no bolso</h2>
              <p className="mt-6 max-w-md text-lg text-white/80">Aluno da Sara tem aplicativo próprio: marca aulas e reposições, vê os pagamentos e acompanha a própria evolução.</p>
              <a href={login} className="btn mt-8 h-14 border border-[#e2c27a]/60 px-6 text-[#f3dfae] hover:bg-[#e2c27a]/15"><UserRound size={19} aria-hidden /> Entrar na Área do aluno</a>
              <p className="mt-4 max-w-sm text-sm text-white/65">Sem senha para lembrar. Você digita o e-mail cadastrado no estúdio e recebe um código para entrar.</p>
            </div>
            <div className="mx-auto w-[17.5rem] rounded-t-[2.9rem] border-x-[9px] border-t-[9px] border-[#07162b] bg-[#07162b] shadow-[0_0_0_1px_rgba(226,194,122,.45),0_40px_90px_-20px_#000] md:w-[21rem]"><Image src="/brand/app-agenda.webp" alt="Tela do aplicativo com a agenda de aulas e uma reposição disponível" width={601} height={970} sizes="340px" className="w-full rounded-t-[2.3rem]" /></div>
          </div>
        </section>

        <section id="aula" className="mx-auto grid max-w-6xl scroll-mt-20 gap-12 px-5 py-16 md:grid-cols-[1fr_28rem] md:gap-16 md:px-8 md:py-28">
          <div>
            <h2 className={h2}>Venha experimentar</h2>
            <p className="mt-5 max-w-md text-lg text-muted">Deixe seu nome e WhatsApp. A Sara chama você para combinar.</p>
            {s.note && <p className="mt-3 max-w-md whitespace-pre-line text-lg font-medium">{s.note}</p>}
            <div id="onde" className="mt-10 scroll-mt-24 space-y-6">
              {s.address && <div className="flex gap-4"><MapPin size={22} className="mt-1 shrink-0 text-accent" aria-hidden /><p className="text-lg"><span className="block font-medium">{place.slice(0, 2).join(",")}</span><span className="text-muted">{place.slice(2).join(",").trim()}</span>{maps && <a href={maps} target="_blank" rel="noreferrer" className="flex min-h-11 items-center text-base font-medium text-brand underline underline-offset-4">Como chegar</a>}</p></div>}
              {hours.length > 0 && <div className="flex gap-4"><Clock size={22} className="mt-1 shrink-0 text-accent" aria-hidden /><p className="text-lg">{hours.map((h) => <span key={h.days} className="block"><span className="block font-medium">{h.days}</span><span className="text-muted">{h.hours}</span></span>)}</p></div>}
              <div className="flex flex-wrap gap-2.5">
                {wa && <a href={wa} target="_blank" rel="noreferrer" className="btn-soft"><MessageCircle size={19} aria-hidden /> {phoneBR(s.whatsapp)}</a>}
                {s.instagram && <a href={`https://www.instagram.com/${s.instagram}`} target="_blank" rel="noreferrer" className="btn-soft"><AtSign size={19} aria-hidden /> {s.instagram}</a>}
              </div>
            </div>
          </div>
          <TrialForm whatsapp={s.whatsapp} code={null} />
        </section>
      </main>
      <footer className="bg-[#0e2341] px-6 pb-[max(2rem,env(safe-area-inset-bottom))] pt-10 text-white/70 md:px-8"><div className="mx-auto flex max-w-6xl flex-col gap-3 text-sm md:flex-row md:items-center md:justify-between"><p>Studio Sara Zorzi. Sara Zorzi, fisioterapeuta{crefito && `, ${crefito}`}.</p><a href={login} className="inline-flex min-h-11 items-center font-medium text-[#f3dfae]">Área do aluno</a></div></footer>
    </div>
  );
}
