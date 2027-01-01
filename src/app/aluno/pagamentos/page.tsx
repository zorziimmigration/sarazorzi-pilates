import Link from "next/link";
import QRCode from "qrcode";
import { Wallet } from "lucide-react";
import { requireRole } from "@/lib/supabase/server";
import { EmptyState, PageHeader, Pill, SectionTitle } from "@/components/ui";
import { CopyButton } from "@/components/copy-button";
import { brl, monthYear, shortDate } from "@/lib/format";
import { PAY_METHOD, PAY_STATUS } from "@/lib/studio";
import { normalizePixKey, pixCode } from "@/lib/pix";
import { waLink } from "@/lib/wa";
import { PixPay } from "./pix-pay";
import { PaidButton } from "./paid-button";

type Pay = { competence: string; due_on: string; amount_cents: number; paid_cents: number; paid_on: string | null; method: string | null; status: string };
export default async function Pagamentos({ searchParams }: { searchParams: Promise<{ mes?: string }> }) {
  const { mes } = await searchParams;
  const { sb } = await requireRole("student");
  const [{ data, error }, { data: s }, { data: me }, { data: reports }] = await Promise.all([sb.rpc("my_payments"), sb.from("student_settings").select("pix_key, whatsapp").single(), sb.from("student_profile").select("due_day").single(), sb.rpc("my_payment_reports")]);
  const reported = new Map(((reports ?? []) as { competence: string; status: string }[]).map((r) => [r.competence, r.status]));
  const list = (data ?? []) as Pay[], open = list.filter((p) => p.status !== "pago").sort((a, b) => a.due_on.localeCompare(b.due_on)), next = open.find((p) => p.competence === mes) ?? open[0];
  const key = normalizePixKey(s?.pix_key), due = next ? next.amount_cents - next.paid_cents : 0;
  const code = next && key ? pixCode({ key, name: "Sara Zorzi", txid: `MENSALIDADE${next.competence.slice(0, 7).replace("-", "")}` }) : null;
  const qr = code ? await QRCode.toDataURL(code, { margin: 2, width: 440, color: { dark: "#1b3d69" } }) : "";
  const receipt = next && s?.whatsapp ? waLink(s.whatsapp, `Oi, Sara! Paguei por Pix a mensalidade de ${monthYear(next.competence)}, ${brl(due)}. Segue o comprovante.`) : null;
  return (
    <div className="space-y-7">
      <PageHeader title="Pagamentos" sub={`Mensalidade até o dia ${me?.due_day ?? 10}.`} />
      {error ? <p role="alert" className="card">Não foi possível consultar agora. Tente novamente.</p> : list.length === 0 ? <EmptyState icon={<Wallet />} title="Nenhuma mensalidade lançada">Quando o estúdio lançar, ela aparece aqui.</EmptyState> : <>
        <section className="card-hero">
          <div className="flex items-center justify-between gap-3"><p className="text-[.7rem] font-semibold uppercase tracking-[.2em] text-[#f0dca9]">{next ? (next.status === "atrasado" ? "Em aberto" : "Próxima mensalidade") : "Tudo certo"}</p>{open.length > 1 && <span className="text-sm text-white/80">{open.length} em aberto</span>}</div>
          {next && open.length > 1 && <nav aria-label="Escolher a mensalidade" className="mt-4 flex flex-wrap gap-2">{open.map((p) => <Link key={p.competence} href={`/aluno/pagamentos?mes=${p.competence}`} scroll={false} aria-label={monthYear(p.competence)} aria-current={p === next ? "true" : undefined} className={`inline-flex min-h-11 items-center rounded-full px-4 text-sm capitalize ${p === next ? "bg-white font-medium text-[#1b3d69]" : "bg-white/12 text-white"}`}>{monthYear(p.competence).slice(0, 3)}/{p.competence.slice(2, 4)}</Link>)}</nav>}
          {next ? <><p className="mt-4 font-serif text-5xl leading-none">{brl(next.amount_cents - next.paid_cents)}</p><p className="mt-2 text-white/85">{next.status === "atrasado" ? "Venceu" : "Vence"} em {shortDate(next.due_on)}</p>{code ? <PixPay key={code} paid={<PaidButton key={next.competence} competence={next.competence} report={reported.get(next.competence) ?? null} />} code={code} qr={qr} amount={brl(due)} receiptUrl={receipt} /> : s?.pix_key && <div className="mt-5"><CopyButton text={s.pix_key} className="btn-gold w-full">Copiar chave Pix</CopyButton><p className="mt-2 break-all text-center text-sm text-white/80">{s.pix_key}</p></div>}{!code && <PaidButton key={next.competence} competence={next.competence} report={reported.get(next.competence) ?? null} />}</>
            : <p className="mt-3 font-serif text-3xl">Suas mensalidades estão em dia.</p>}
        </section>
        <section><SectionTitle icon={<Wallet />}>Mensalidades</SectionTitle>
          <ul className="card divide-y divide-line p-0">{list.map((p) => <li key={p.competence + p.due_on} className="flex items-center justify-between gap-3 px-5 py-3.5"><span><span className="block font-medium first-letter:uppercase">{monthYear(p.competence)}</span><span className="block text-sm text-muted">{p.status === "pago" && p.paid_on ? `Pago em ${shortDate(p.paid_on)}${p.method ? `, ${PAY_METHOD[p.method] ?? p.method}` : ""}` : `Vencimento ${shortDate(p.due_on)}`}</span></span><span className="text-right"><span className="mb-1.5 block">{brl(p.amount_cents)}</span>{p.status !== "pago" && reported.get(p.competence) === "aguardando" ? <Pill tone="brand">Em conferência</Pill> : <Pill tone={PAY_STATUS[p.status].tone}>{PAY_STATUS[p.status].label}</Pill>}</span></li>)}</ul>
        </section></>}
    </div>
  );
}
