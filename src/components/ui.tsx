import Link from "next/link";
import { ChevronRight } from "lucide-react";

// Peças visuais compartilhadas por todas as telas. Sem estado, servem no servidor e no navegador.

export function PageHeader({ eyebrow, title, sub, action }: { eyebrow?: React.ReactNode; title: React.ReactNode; sub?: React.ReactNode; action?: React.ReactNode }) {
  return (
    <header className="flex items-end justify-between gap-3">
      <div className="min-w-0">
        {eyebrow && <p className="eyebrow mb-1.5">{eyebrow}</p>}
        <h1 className="font-serif text-4xl leading-[1.05]">{title}</h1>
        {sub && <p className="mt-1.5 text-muted">{sub}</p>}
      </div>
      {action && <div className="shrink-0">{action}</div>}
    </header>
  );
}

export function SectionTitle({ icon, action, children }: { icon?: React.ReactNode; action?: React.ReactNode; children: React.ReactNode }) {
  return (
    <div className="mb-2 flex min-h-11 items-center justify-between gap-3">
      <h2 className="font-serif text-2xl leading-tight flex items-center gap-2.5">{icon && <span className="text-accent [&>svg]:size-5" aria-hidden>{icon}</span>}{children}</h2>
      {action && <div className="shrink-0 whitespace-nowrap">{action}</div>}
    </div>
  );
}

const initials = (name?: string | null) => {
  const p = (name ?? "").split("@")[0].trim().split(/\s+/).filter((w) => !/^(da|de|do|das|dos|e)$/i.test(w));
  return ((p[0]?.[0] ?? "") + (p.length > 1 ? p[p.length - 1][0] : "")).toUpperCase() || "•";
};
const AV = { sm: "size-9 text-xs", md: "size-11 text-sm", lg: "size-16 text-xl", xl: "size-28 text-4xl" };
/** Foto do aluno, com aro dourado. Sem foto (ou se ela não abrir), aparece o monograma. */
export function Avatar({ name, photo, size = "md" }: { name?: string | null; photo?: string | null; size?: keyof typeof AV }) {
  return (
    <span aria-hidden className={`${AV[size]} relative inline-grid shrink-0 place-items-center rounded-full bg-gradient-to-br from-[#3d72b0] to-[#1b3d69] font-medium tracking-wide text-[#f6e7c2] ring-1 ring-gold/70 ring-offset-2 ring-offset-card`}>
      {initials(name)}
      {/* eslint-disable-next-line @next/next/no-img-element -- imagem privada, já no tamanho certo */}
      {photo && <img key={photo} src={`/foto/${photo}`} alt="" loading="lazy" decoding="async" className="absolute inset-0 size-full rounded-full object-cover" />}
    </span>
  );
}

const TONES = {
  presenca: "bg-st-presenca/12 text-[#22613f]", falta: "bg-st-falta/12 text-[#93372c]", avisada: "bg-st-avisada/20 text-[#74540a]",
  reposicao: "bg-st-reposicao/12 text-[#2a5589]", futura: "bg-st-futura/15 text-[#526074]",
  pilates: "bg-sv-pilates/12 text-[#2a5589]", fisio: "bg-sv-fisio/18 text-[#76591a]", miofascial: "bg-sv-miofascial/14 text-[#694569]",
  gold: "bg-gold-soft text-accent ring-1 ring-inset ring-gold/40", brand: "bg-brand-soft text-brand", ok: "bg-ok/12 text-ok",
  danger: "bg-danger/10 text-danger", warn: "bg-st-avisada/20 text-[#74540a]", neutral: "bg-line/70 text-muted",
};
export type Tone = keyof typeof TONES;
export function Pill({ tone = "neutral", children }: { tone?: Tone; children: React.ReactNode }) {
  return <span className={`inline-flex items-center gap-1 whitespace-nowrap rounded-full px-2.5 py-1 text-xs font-medium leading-none ${TONES[tone]}`}>{children}</span>;
}

/** Vagas da turma: um ponto por lugar, preenchido quando ocupado. */
export function SeatDots({ booked, capacity, light = false }: { booked: number; capacity: number; light?: boolean }) {
  const on = light ? "bg-[#ecd59b]" : "bg-brand", off = light ? "bg-white/25" : "bg-line";
  return (
    <span role="img" aria-label={`${booked} de ${capacity} vagas ocupadas`} className="inline-flex items-center gap-1.5">
      {Array.from({ length: Math.max(capacity, booked) }, (_, i) => <span key={i} className={`size-2.5 rounded-full ${i < booked ? on : off}`} />)}
    </span>
  );
}

export function EmptyState({ icon, title, children }: { icon?: React.ReactNode; title: string; children?: React.ReactNode }) {
  return (
    <div className="card flex flex-col items-center px-6 py-9 text-center">
      {icon && <span className="mb-3 grid size-14 place-items-center rounded-full bg-gold-soft text-accent ring-1 ring-gold/40 [&>svg]:size-6" aria-hidden>{icon}</span>}
      <p className="font-serif text-xl">{title}</p>
      {children && <div className="mt-1 text-sm text-muted">{children}</div>}
    </div>
  );
}

/** Linha de atalho. Use dentro de <ul className="card p-0 divide-y divide-line">. */
export function LinkRow({ href, icon, title, sub, right }: { href: string; icon?: React.ReactNode; title: React.ReactNode; sub?: React.ReactNode; right?: React.ReactNode }) {
  return (
    <li>
      <Link href={href} className="flex min-h-16 items-center gap-3.5 px-5 py-3.5 transition active:bg-brand-soft/70">
        {icon && <span className="grid size-10 shrink-0 place-items-center rounded-2xl bg-brand-soft text-brand [&>svg]:size-5" aria-hidden>{icon}</span>}
        <span className="min-w-0 flex-1"><span className="block font-medium leading-snug">{title}</span>{sub && <span className="block text-sm text-muted">{sub}</span>}</span>
        {right}
        <ChevronRight size={18} className="shrink-0 text-muted/60" aria-hidden />
      </Link>
    </li>
  );
}

/** Anel de progresso (0 a 1) em dourado. */
export function Ring({ value, size = 120, stroke = 8, light = false, children }: { value: number; size?: number; stroke?: number; light?: boolean; children?: React.ReactNode }) {
  const r = (size - stroke) / 2, len = 2 * Math.PI * r, v = Math.max(0, Math.min(1, value));
  return (
    <span className="relative inline-grid shrink-0 place-items-center" style={{ width: size, height: size }}>
      <svg viewBox={`0 0 ${size} ${size}`} className="absolute inset-0 -rotate-90" aria-hidden>
        <circle cx={size / 2} cy={size / 2} r={r} fill="none" stroke={light ? "rgba(255,255,255,.18)" : "var(--brand-soft)"} strokeWidth={stroke} />
        {v > 0 && <circle className="sz-ring" cx={size / 2} cy={size / 2} r={r} fill="none" stroke={light ? "#e2c27a" : "var(--gold)"} strokeWidth={stroke} strokeLinecap="round"
          strokeDasharray={len} strokeDashoffset={len * (1 - v)} style={{ "--len": len } as React.CSSProperties} />}
      </svg>
      <span className="relative text-center">{children}</span>
    </span>
  );
}

export function PageSkeleton() {
  return (
    <div className="space-y-5" role="status" aria-label="Carregando">
      <div className="sz-skel h-10 w-3/5" /><div className="sz-skel h-48" />
      <div className="grid grid-cols-2 gap-3"><div className="sz-skel h-28" /><div className="sz-skel h-28" /></div>
      <div className="sz-skel h-40" />
    </div>
  );
}
