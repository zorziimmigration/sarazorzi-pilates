import Image from "next/image";
import { AtSign, CalendarHeart, ExternalLink, HeartHandshake, Images, MapPin, MessageCircle, Sparkles, Star } from "lucide-react";
import { requireRole } from "@/lib/supabase/server";
import { ClosureLegend, YearCalendar } from "@/components/year-calendar";
import { LinkRow, Pill, SectionTitle } from "@/components/ui";
import { brl, hhmm, listDate, shortDate, todayISO } from "@/lib/format";
import { CLOSURE_KINDS, closureDates, mapsLink, REQUEST_STATUS, serviceColor, type Closure, type Growth, type Service } from "@/lib/studio";
import { waLink } from "@/lib/wa";
import { CancelRequest, RequestService } from "./request-service";

const PHOTO: Record<string, string> = { Pilates: "cadillac", Fisioterapia: "fisioterapia", "Liberação miofascial": "maca" };
const GALLERY = [["estudio", "Sala de Pilates do estúdio"], ["reformer", "Aparelhos Reformer"], ["barrel", "Ladder Barrel"], ["cantinho-do-cafe", "Cantinho do café"], ["aparelhos", "Aparelhos de Pilates"]];
type Req = { id: string; service_id: string | null; service_name: string; color: string; status: string; class_date: string | null; start_time: string | null; reply: string | null; created_at: string };

export default async function Estudio() {
  const { sb } = await requireRole("student");
  const today = todayISO(), year = Number(today.slice(0, 4));
  const [{ data: s }, { data: services }, { data: plans }, { data: reqs }, { data: cls }, { data: growthData }] = await Promise.all([
    sb.from("student_settings").select("*").single(),
    sb.from("studio_services").select("*").order("sort"),
    sb.from("studio_plans").select("weekly_sessions, price_cents").order("weekly_sessions"),
    sb.from("service_requests").select("id, service_id, service_name, color, status, class_date, start_time, reply, created_at").order("created_at", { ascending: false }).limit(12),
    sb.from("studio_closures").select("*").gte("ends_on", `${year}-01-01`).order("starts_on"),
    sb.rpc("my_growth"),
  ]);
  const growth = growthData as Growth | null;
  const requests = (reqs ?? []) as Req[], closures = (cls ?? []) as Closure[], upcoming = closures.filter((c) => c.ends_on >= today);
  const all = (services ?? []) as Service[], main = all.filter((x) => x.kind === "servico"), products = all.filter((x) => x.kind === "produto");
  const pending = new Set(requests.filter((r) => r.status === "pendente").map((r) => r.service_id));
  const maps = mapsLink(s?.address, s?.maps_url);
  // Em dezembro o calendário que interessa já é o do ano seguinte.
  const calYear = Number(today.slice(5, 7)) === 12 ? year + 1 : year, from = calYear > year ? 1 : Number(today.slice(5, 7));
  const inYear = closures.filter((c) => c.ends_on >= `${calYear}-01-01` && c.starts_on <= `${calYear}-12-31`);
  const contact = "flex min-h-24 flex-col items-center justify-center gap-2 rounded-3xl border border-line/80 bg-card p-3 text-center text-sm font-medium shadow-sm transition active:scale-[.98]";
  return (
    <div className="space-y-9">
      <header className="relative overflow-hidden rounded-[2rem] bg-brand-deep text-white">
        <div className="relative h-64 [mask-image:linear-gradient(#000_50%,transparent)] md:h-80"><Image src="/brand/fotos/recepcao.jpg" alt="Recepção do Studio Sara Zorzi" fill priority sizes="(max-width: 768px) 100vw, 672px" className="object-cover object-[50%_70%]" /></div>
        <div className="relative -mt-10 px-6 pb-7"><h1 className="font-serif text-4xl">Studio Sara Zorzi</h1>{s?.address && <p className="mt-2 max-w-md text-white/85">{s.address}</p>}</div>
      </header>

      <section aria-label="Contato" className="grid grid-cols-3 gap-2.5">
        {s?.whatsapp && <a className={contact} href={waLink(s.whatsapp, "Olá! Sou aluno do Studio Sara Zorzi.")} target="_blank" rel="noreferrer"><MessageCircle className="text-accent" size={24} aria-hidden />WhatsApp</a>}
        {maps && <a className={contact} href={maps} target="_blank" rel="noreferrer"><MapPin className="text-accent" size={24} aria-hidden />Como chegar</a>}
        {s?.instagram && <a className={contact} href={`https://www.instagram.com/${s.instagram}`} target="_blank" rel="noreferrer"><AtSign className="text-accent" size={24} aria-hidden />Instagram</a>}
      </section>

      {(growth?.code || growth?.review_url) && <ul className="card divide-y divide-line p-0">
        {growth.code && <LinkRow href="/aluno/indicar" icon={<HeartHandshake />} title="Indique um amigo" sub="Convite para uma aula experimental" />}
        {growth.review_url && <li><a href={growth.review_url} target="_blank" rel="noreferrer" className="flex min-h-16 items-center gap-3.5 px-5 py-3.5"><span className="grid size-10 shrink-0 place-items-center rounded-2xl bg-brand-soft text-brand" aria-hidden><Star size={20} /></span><span className="flex-1"><span className="block font-medium">Avaliar no Google</span><span className="block text-sm text-muted">Conte como é sua experiência no estúdio</span></span><ExternalLink size={17} className="text-muted/60" aria-hidden /></a></li>}
      </ul>}

      <section id="servicos" className="scroll-mt-44 md:scroll-mt-8">
        <SectionTitle icon={<Sparkles />}>Serviços</SectionTitle>
        <ul className="space-y-4">
          {main.map((v) => {
            const k = serviceColor(v.color);
            return (
              <li key={v.id} className="card overflow-hidden p-0">
                {PHOTO[v.name] && <div className="relative h-44"><Image src={`/brand/fotos/${PHOTO[v.name]}.jpg`} alt="" fill sizes="(max-width: 768px) 100vw, 672px" className="object-cover object-[50%_45%]" /></div>}
                <div className={`h-1.5 ${k.bg}`} aria-hidden />
                <div className="space-y-4 p-5">
                  <div><h3 className={`font-serif text-3xl leading-tight ${k.text}`}>{v.name}</h3>{v.description && <p className="mt-1.5 text-muted">{v.description}</p>}</div>
                  {v.name === "Pilates" && (plans ?? []).length > 0 ? (
                    <dl className="grid grid-cols-3 divide-x divide-line rounded-2xl bg-bg py-3.5">{(plans ?? []).map((p) => <div key={p.weekly_sessions} className="px-2 text-center"><dt className="text-xs text-muted">{p.weekly_sessions}x por semana</dt><dd className="mt-1 font-serif text-2xl leading-none">{brl(p.price_cents).replace(",00", "")}</dd></div>)}</dl>
                  ) : (v.price_cents != null || v.duration_min) && <p className="text-sm">{v.price_cents != null && <span className="font-serif text-2xl">{brl(v.price_cents)}</span>}{v.duration_min && <span className="text-muted"> {v.duration_min} min</span>}</p>}
                  {v.bookable && <RequestService service={v} pending={pending.has(v.id)} />}
                </div>
              </li>
            );
          })}
        </ul>
      </section>

      {products.length > 0 && (
        <section><SectionTitle>Para você usar</SectionTitle>
          <ul className="grid gap-3 sm:grid-cols-2">{products.map((v) => <li key={v.id} className="card space-y-3"><div><h3 className={`font-serif text-2xl leading-tight ${serviceColor(v.color).text}`}>{v.name}</h3>{v.description && <p className="text-sm text-muted">{v.description}</p>}{v.price_cents != null && <p className="mt-1 font-medium">{brl(v.price_cents)}</p>}</div>{v.bookable && <RequestService service={v} pending={pending.has(v.id)} />}</li>)}</ul></section>
      )}

      {requests.length > 0 && (
        <section id="pedidos" className="scroll-mt-44 md:scroll-mt-8"><SectionTitle>Seus pedidos</SectionTitle>
          <ul className="card divide-y divide-line p-0">{requests.map((r) => (
            <li key={r.id} className="px-5 py-3.5"><div className="flex items-center gap-3.5"><span className={`h-10 w-1 rounded-full ${serviceColor(r.color).bg}`} aria-hidden /><span className="min-w-0 flex-1"><span className="block font-medium">{r.service_name}</span><span className="block text-sm text-muted">{r.class_date ? `${listDate(r.class_date)}, às ${hhmm(r.start_time!)}` : `Pedido em ${shortDate(r.created_at.slice(0, 10))}`}</span></span><Pill tone={REQUEST_STATUS[r.status].tone}>{REQUEST_STATUS[r.status].label}</Pill></div>
              {r.reply && <p className="ml-4.5 mt-2 rounded-2xl bg-bg px-4 py-2.5 text-sm">{r.reply}</p>}{r.status === "pendente" && <CancelRequest id={r.id} />}</li>))}</ul></section>
      )}

      <section id="calendario" className="scroll-mt-44 space-y-4 md:scroll-mt-8">
        <SectionTitle icon={<CalendarHeart />}>Dias sem aula</SectionTitle>
        {upcoming.length > 0 && <ul className="card divide-y divide-line p-0">{upcoming.slice(0, 5).map((c) => <li key={c.id} className="flex items-center gap-3.5 px-5 py-3.5"><span className={`h-10 w-1 rounded-full ${c.blocks ? CLOSURE_KINDS[c.kind].dot : "bg-line"}`} aria-hidden /><span className="min-w-0 flex-1"><span className="block font-medium">{c.title}</span><span className="block text-sm text-muted">{c.ends_on > c.starts_on ? closureDates(c) : listDate(c.starts_on)}{c.note && `. ${c.note}`}</span></span>{!c.blocks && <Pill tone="gold">A confirmar</Pill>}</li>)}</ul>}
        <details className="card sz-details"><summary className="font-medium">Ver o ano de {calYear}</summary><div className="mt-4 space-y-4"><ClosureLegend closures={inYear} /><YearCalendar year={calYear} today={today} closures={inYear} from={from} /></div></details>
      </section>

      <section><SectionTitle icon={<Images />}>Nosso espaço</SectionTitle>
        <ul className="-mx-5 flex snap-x snap-mandatory gap-3 overflow-x-auto px-5 pb-2 [scrollbar-width:none] md:mx-0 md:px-0" tabIndex={0} aria-label="Fotos do estúdio, role para os lados">{GALLERY.map(([f, alt]) => <li key={f} className="relative h-72 w-52 shrink-0 snap-center overflow-hidden rounded-3xl"><Image src={`/brand/fotos/${f}.jpg`} alt={alt} fill sizes="210px" className="object-cover" /></li>)}</ul>
      </section>

      <section className="card overflow-hidden p-0"><div className="relative h-96"><Image src="/brand/fotos/sara.jpg" alt="Sara Zorzi" fill sizes="(max-width: 768px) 100vw, 672px" className="object-cover object-top" /></div><div className="p-6 text-center"><p className="font-serif text-4xl">Sara Zorzi</p><p className="mt-1 text-muted">Fisioterapeuta</p></div></section>
    </div>
  );
}
