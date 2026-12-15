import { revalidatePath } from "next/cache";
import { redirect } from "next/navigation";
import { requireRole } from "@/lib/supabase/server";
import { hhmm } from "@/lib/format";

const DAYS = ["", "Segunda", "Terça", "Quarta", "Quinta", "Sexta", "Sábado"];

async function saveSettings(fd: FormData) {
  "use server";
  const { sb } = await requireRole("owner");
  const n = (k: string) => Number(fd.get(k));
  await sb.from("settings").update({ studio_name: String(fd.get("studio_name")), whatsapp: String(fd.get("whatsapp") || "") || null,
    class_minutes: n("class_minutes"), min_advance_minutes: n("min_advance_minutes"), max_days_ahead: n("max_days_ahead"),
    cancel_limit_hours: n("cancel_limit_hours"), max_active_bookings: n("max_active_bookings"), updated_at: new Date().toISOString() }).eq("id", 1);
  revalidatePath("/master/ajustes");
}
async function saveAdministrator(fd: FormData) {
  "use server";
  const { sb } = await requireRole("owner");
  const email = String(fd.get("admin_email") ?? "").trim();
  const { error } = await sb.rpc("set_studio_admin", { p_email: email || null });
  revalidatePath("/master/ajustes");
  redirect("/master/ajustes?admin=" + (error ? "erro" : "salvo"));
}
async function addSlot(fd: FormData) {
  "use server";
  const { sb } = await requireRole("master");
  await sb.from("time_slots").upsert({ weekday: Number(fd.get("weekday")), start_time: String(fd.get("start_time")), capacity: Number(fd.get("capacity")), active: true }, { onConflict: "weekday,start_time" });
  revalidatePath("/master/ajustes");
}
async function removeSlot(fd: FormData) {
  "use server";
  const { sb } = await requireRole("master");
  await sb.from("time_slots").update({ active: false }).eq("id", String(fd.get("id")));
  revalidatePath("/master/ajustes");
}

const F = ({ l, n, v, t = "number" }: { l: string; n: string; v: string | number; t?: string }) => (
    <div><label className="label" htmlFor={n}>{l}</label><input id={n} name={n} type={t} defaultValue={v} className="input" /></div>
  );

export default async function Ajustes({ searchParams }: { searchParams: Promise<{ admin?: string }> }) {
  const { sb, role } = await requireRole("master");
  const result = (await searchParams).admin;
  const owner = role === "master";
  const [{ data: s }, { data: slots }] = await Promise.all([
    sb.from("settings").select("*").single(),
    sb.from("time_slots").select("*").eq("active", true).order("weekday").order("start_time"),
  ]);
  if (!s) return <p role="alert" className="card">Não foi possível carregar os ajustes. Tente novamente.</p>;
  return (
    <div className="space-y-6">
      <h1 className="font-serif text-3xl">Ajustes</h1>
      {owner && <form action={saveSettings} className="card space-y-3">
        <h2 className="font-semibold">Estúdio e regras</h2>
        <F l="Nome do estúdio" n="studio_name" v={s.studio_name} t="text" />
        <F l="WhatsApp do estúdio" n="whatsapp" v={s.whatsapp ?? ""} t="tel" />
        <div className="grid grid-cols-2 gap-3">
          <F l="Duração da aula (min)" n="class_minutes" v={s.class_minutes} />
          <F l="Antecedência mínima (min)" n="min_advance_minutes" v={s.min_advance_minutes} />
          <F l="Reservar até (dias à frente)" n="max_days_ahead" v={s.max_days_ahead} />
          <F l="Cancelar sem penalidade até (h)" n="cancel_limit_hours" v={s.cancel_limit_hours} />
          <F l="Máx. aulas futuras por aluno" n="max_active_bookings" v={s.max_active_bookings} />
        </div>
        <button className="btn-primary w-full">Salvar</button>
      </form>}
      {owner && <form action={saveAdministrator} className="card space-y-3">
        <h2 className="font-semibold">Acesso da administradora</h2>
        <p className="text-sm text-muted">Somente o Master pode conceder ou revogar o acesso. Deixe o campo vazio para revogar.</p>
        <F l="E-mail da administradora" n="admin_email" v={s.admin_email ?? ""} t="email" />
        <button className="btn-primary w-full">Salvar acesso</button>
        {result === "salvo" && <p role="status" className="text-ok text-sm">Acesso atualizado.</p>}
        {result === "erro" && <p role="alert" className="text-danger text-sm">Não foi possível alterar o acesso. Confira o e-mail e se já existe cadastro de aluno.</p>}
      </form>}
      <section className="card space-y-3">
        <h2 className="font-semibold">Horários e vagas</h2>
        <form action={addSlot} className="grid grid-cols-4 gap-2 items-end">
          <div><label className="label" htmlFor="weekday">Dia</label><select id="weekday" name="weekday" className="input">{DAYS.slice(1).map((d, i) => <option key={d} value={i + 1}>{d}</option>)}</select></div>
          <div><label className="label" htmlFor="start_time">Horário</label><input id="start_time" name="start_time" type="time" required className="input" /></div>
          <div><label className="label" htmlFor="capacity">Vagas</label><input id="capacity" name="capacity" type="number" min={1} max={20} defaultValue={4} className="input" /></div>
          <button className="btn-primary">Adicionar</button>
        </form>
        {[1, 2, 3, 4, 5, 6].map((w) => {
          const ds = (slots ?? []).filter((x) => x.weekday === w);
          return (
            <div key={w}>
              <p className="text-sm font-medium mt-2">{DAYS[w]}</p>
              <div className="flex flex-wrap gap-2 mt-1">
                {ds.length === 0 && <span className="text-sm text-muted">Sem aulas</span>}
                {ds.map((x) => (
                  <form key={x.id} action={removeSlot} className="inline-flex items-center gap-1 rounded-full bg-brand-soft pl-3 pr-1 h-9 text-sm">
                    {hhmm(x.start_time)} · {x.capacity} vagas
                    <input type="hidden" name="id" value={x.id} />
                    <button aria-label={`Remover ${DAYS[w]} ${hhmm(x.start_time)}`} className="w-7 h-7 rounded-full text-muted hover:text-danger">×</button>
                  </form>
                ))}
              </div>
            </div>
          );
        })}
        <p className="text-xs text-muted">Para bloquear um dia/horário específico (feriado, férias) ou mudar vagas só numa data, use os botões do horário na Agenda.</p>
      </section>
      <form action="/sair" method="post"><button className="btn w-full text-danger">Sair da conta</button></form>
    </div>
  );
}
