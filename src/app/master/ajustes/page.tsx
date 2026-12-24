import { CalendarHeart, Clock, FileBarChart, FileSignature, LogOut, MapPin, Megaphone, ShieldCheck, Sparkles, X } from "lucide-react";
import { requireRole } from "@/lib/supabase/server";
import { ActionForm, Submit } from "@/components/action-form";
import { LinkRow, PageHeader, Pill } from "@/components/ui";
import { PushToggle } from "@/components/push-toggle";
import { hhmm } from "@/lib/format";
import { dateTimeBR, WEEKDAYS } from "@/lib/studio";
import { enablePush, saveStudioInfo } from "../manage-actions";
import { removeSlot, saveAdministrator, saveRules, saveSlot } from "./actions";

type Push = { configured: boolean; cron: boolean; last_call_at: string | null; students: number };
const F = ({ l, n, v, t = "text", hint, ...rest }: { l: string; n: string; v: string | number | null; t?: string; hint?: string } & Omit<React.InputHTMLAttributes<HTMLInputElement>, "defaultValue">) => (
  <div><label className="label" htmlFor={n}>{l}</label><input id={n} name={n} type={t} defaultValue={v ?? ""} className="input" {...rest} />{hint && <p className="mt-1.5 text-xs text-muted">{hint}</p>}</div>
);
function Block({ icon, title, sub, children }: { icon: React.ReactNode; title: string; sub: string; children: React.ReactNode }) {
  return (
    <details className="card sz-details">
      <summary><span className="flex min-w-0 items-center gap-3.5"><span className="grid size-10 shrink-0 place-items-center rounded-2xl bg-brand-soft text-brand [&>svg]:size-5" aria-hidden>{icon}</span><span className="min-w-0"><span className="block font-medium leading-snug">{title}</span><span className="block text-sm text-muted">{sub}</span></span></span></summary>
      <div className="mt-5 border-t border-line pt-5">{children}</div>
    </details>
  );
}

export default async function Gestao() {
  const { sb, role } = await requireRole("master");
  const owner = role === "master";
  const [{ data: s }, { data: slots }, { data: push }, { count: requests }, { data: terms }] = await Promise.all([
    sb.from("settings").select("*").single(),
    sb.from("time_slots").select("*").eq("active", true).order("weekday").order("start_time"),
    sb.rpc("push_status"),
    sb.from("service_requests").select("id", { count: "exact", head: true }).eq("status", "pendente"),
    sb.from("studio_terms").select("version").order("version", { ascending: false }).limit(1),
  ]);
  if (!s) return <p role="alert" className="card">Não foi possível carregar os ajustes. Tente novamente.</p>;
  const p = push as Push | null;
  return (
    <div className="space-y-6">
      <PageHeader title="Gestão" sub="Tudo do estúdio em um só lugar." />
      <ul className="card divide-y divide-line p-0">
        <LinkRow href="/master/calendario" icon={<CalendarHeart />} title="Calendário" sub="Feriados, emendas e férias" />
        <LinkRow href="/master/comunicados" icon={<Megaphone />} title="Comunicados" sub="Avisos para todos os alunos" />
        <LinkRow href="/master/servicos" icon={<Sparkles />} title="Serviços" sub="Pedidos, valores e divulgação" right={requests ? <Pill tone="gold">{requests} {requests === 1 ? "pedido" : "pedidos"}</Pill> : undefined} />
        <LinkRow href="/master/termo" icon={<FileSignature />} title="Contrato e regras" sub="Texto, versões e assinaturas" right={terms?.length ? undefined : <Pill tone="gold">Aprovar</Pill>} />
        <LinkRow href="/master/relatorio" icon={<FileBarChart />} title="Relatório mensal" sub="Presenças, faltas e recebimentos" />
      </ul>

      {p && !p.configured && (
        <ActionForm action={enablePush} className="card space-y-4">
          <div><p className="font-serif text-2xl">Notificações no celular</p><p className="mt-1 text-sm text-muted">Ligue uma vez para o estúdio. Depois, cada pessoa ativa no próprio aparelho. Sem isso, os avisos aparecem só dentro do app.</p></div>
          <Submit pendingText="Ligando…">Ligar notificações</Submit>
        </ActionForm>
      )}
      {p?.configured && (
        <div className="space-y-2">
          <PushToggle staff />
          <p className="px-2 text-sm text-muted">{p.students === 0 ? "Nenhum aluno ativou ainda." : `${p.students} ${p.students === 1 ? "aluno ativou" : "alunos ativaram"}.`} {!p.cron ? "O envio automático não está ativo no banco de dados." : p.last_call_at ? `Último envio verificado em ${dateTimeBR(p.last_call_at)}.` : ""}</p>
        </div>
      )}

      <div className="space-y-3">
        <Block icon={<MapPin />} title="Estúdio e reposições" sub="Contato, endereço, Pix e prazos">
          <ActionForm action={saveStudioInfo} className="space-y-4">
            <F l="WhatsApp" n="whatsapp" v={s.whatsapp} t="tel" maxLength={40} />
            <F l="Endereço" n="address" v={s.address} maxLength={300} />
            <F l="Instagram" n="instagram" v={s.instagram ? `@${s.instagram}` : ""} maxLength={200} />
            <F l="Link do Google Maps (opcional)" n="maps_url" v={s.maps_url} t="url" pattern="https://.*" hint="Sem o link, o app abre o mapa pelo endereço." />
            <F l="Chave Pix para receber mensalidades" n="pix_key" v={s.pix_key} maxLength={140} hint="Prefira a chave aleatória. O aluno vê o botão Pagar agora com Pix, já com o valor do mês." />
            <F l="Desmarcar até (horas antes)" n="cancel_limit_hours" v={s.cancel_limit_hours} t="number" min={0} max={72} />
            <div className="grid grid-cols-2 gap-3"><F l="Prazo da reposição (dias)" n="makeup_days" v={s.makeup_days} t="number" min={1} max={365} placeholder="Sem prazo" /><F l="Reposições por mês" n="makeup_month_limit" v={s.makeup_month_limit} t="number" min={0} max={31} placeholder="Sem limite" /></div>
            <label className="flex min-h-12 items-center gap-3.5"><input type="checkbox" name="closure_gives_makeup" defaultChecked={s.closure_gives_makeup} className="size-5 shrink-0 accent-brand" /><span><span className="block font-medium leading-snug">Feriado gera reposição</span><span className="block text-sm text-muted">Sugestão para novas datas do calendário</span></span></label>
            <Submit>Salvar</Submit>
          </ActionForm>
        </Block>

        <Block icon={<Clock />} title="Horários da semana" sub="Dias, vagas e tipo de aula">
          <ActionForm action={saveSlot} className="space-y-4">
            <fieldset><legend className="label">Dias</legend><div className="grid grid-cols-5 gap-1.5">{[1, 2, 3, 4, 5].map((d) => <label key={d} className="cursor-pointer"><input type="checkbox" name="weekday" value={d} className="peer sr-only" /><span className="grid h-12 place-items-center rounded-2xl bg-brand-soft text-sm font-medium text-brand-deep transition peer-checked:bg-brand peer-checked:text-white peer-focus-visible:outline-2 peer-focus-visible:outline-offset-2 peer-focus-visible:outline-brand">{WEEKDAYS[d].slice(0, 3)}</span></label>)}</div></fieldset>
            <div className="grid grid-cols-3 gap-3">
              <F l="Horário" n="start_time" v="" t="time" required />
              <div><label className="label" htmlFor="kind">Aula</label><select id="kind" name="kind" className="input px-3"><option value="grupo">Grupo</option><option value="individual">Individual</option></select></div>
              <div><label className="label" htmlFor="capacity">Vagas</label><select id="capacity" name="capacity" className="input px-3" defaultValue="4">{[1, 2, 3, 4].map((n) => <option key={n}>{n}</option>)}</select></div>
            </div>
            <Submit className="btn-soft w-full">Adicionar ou alterar</Submit>
          </ActionForm>
          <div className="mt-6 space-y-4">
            {[1, 2, 3, 4, 5, 6].map((w) => {
              const ds = (slots ?? []).filter((x) => x.weekday === w);
              if (w === 6 && !ds.length) return null;
              return (
                <div key={w}><p className="mb-2 text-sm font-medium">{WEEKDAYS[w]}</p>
                  <div className="flex flex-wrap gap-2">
                    {ds.length === 0 && <span className="text-sm text-muted">Sem aulas</span>}
                    {ds.map((x) => <form key={x.id} action={removeSlot.bind(null, x.id)} className="inline-flex h-11 items-center rounded-full bg-brand-soft pl-4 text-sm"><span>{hhmm(x.start_time)}{x.kind === "individual" ? " individual" : x.capacity !== 4 ? `, ${x.capacity} vagas` : ""}</span><button aria-label={`Retirar ${WEEKDAYS[w]} às ${hhmm(x.start_time)}`} className="grid size-11 place-items-center rounded-full text-muted hover:text-danger"><X size={16} /></button></form>)}
                  </div></div>
              );
            })}
          </div>
          <p className="mt-5 text-sm text-muted">Retirar um horário não apaga as aulas já marcadas nele. Para bloquear só uma data, use a Agenda.</p>
        </Block>

        {owner && (
          <Block icon={<ShieldCheck />} title="Configurações do Master" sub="Regras do app e acesso da administradora">
            <ActionForm action={saveRules} className="space-y-4">
              <F l="Nome do estúdio" n="studio_name" v={s.studio_name} required />
              <div className="grid grid-cols-2 items-end gap-3"><F l="Duração da aula (min)" n="class_minutes" v={s.class_minutes} t="number" /><F l="Agendar com antecedência de (min)" n="min_advance_minutes" v={s.min_advance_minutes} t="number" /><F l="Agendar até (dias à frente)" n="max_days_ahead" v={s.max_days_ahead} t="number" /><F l="Aulas avulsas futuras por aluno" n="max_active_bookings" v={s.max_active_bookings} t="number" /></div>
              <Submit>Salvar regras</Submit>
            </ActionForm>
            <ActionForm action={saveAdministrator} className="mt-6 space-y-4 border-t border-line pt-6">
              <F l="E-mail da administradora" n="admin_email" v={s.admin_email} t="email" hint="Somente o Master pode dar ou retirar o acesso. Deixe vazio para retirar." />
              <Submit className="btn-soft w-full">Salvar acesso</Submit>
            </ActionForm>
          </Block>
        )}
      </div>
      <form action="/sair" method="post"><button className="btn w-full text-danger"><LogOut size={18} aria-hidden /> Sair da conta</button></form>
    </div>
  );
}
