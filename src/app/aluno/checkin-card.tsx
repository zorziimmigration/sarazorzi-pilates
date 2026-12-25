"use client";
import { useState, useTransition } from "react";
import { useRouter } from "next/navigation";
import { BatteryMedium, Check, HeartPulse, Moon } from "lucide-react";
import { PainButtons } from "@/components/pain-input";
import { ENERGY_TODAY, SLEEP_TODAY, type Checkin } from "@/lib/checkin";
import { friendlyError } from "@/lib/format";
import { supabaseBrowser } from "@/lib/supabase/client";

const labelOf = (o: readonly (readonly [string, string])[], v: string) => o.find(([id]) => id === v)?.[1] ?? "";

function Three({ icon, label, options, value, onChange }: { icon: React.ReactNode; label: string; options: readonly (readonly [string, string])[]; value: string; onChange: (v: string) => void }) {
  return (
    <fieldset>
      <legend className="label"><span className="flex items-center gap-1.5 [&>svg]:size-4 [&>svg]:text-accent">{icon}{label}</span></legend>
      <div className="grid grid-cols-3 gap-2">
        {options.map(([id, l]) => (
          <button key={id} type="button" aria-pressed={value === id} onClick={() => onChange(id)}
            className={`min-h-13 rounded-2xl border px-1.5 py-2 text-sm font-medium leading-tight transition active:scale-[.98] focus-visible:outline-2 focus-visible:outline-brand ${value === id ? "border-brand bg-brand text-brand-ink" : "border-line bg-card"}`}>{l}</button>
        ))}
      </div>
    </fieldset>
  );
}

/** "Como você está hoje?": três toques antes da aula. Depois de enviar, vira um resumo que pode ser corrigido até a aula começar. */
export function CheckinForm({ booking, time, saved }: { booking: string; time: string; saved: Checkin | null }) {
  const router = useRouter();
  const [sent, setSent] = useState<Pick<Checkin, "pain" | "sleep" | "energy" | "note"> | null>(saved);
  const [editing, setEditing] = useState(false);
  const [pain, setPain] = useState<number | null>(saved?.pain ?? null);
  const [sleep, setSleep] = useState(saved?.sleep ?? "");
  const [energy, setEnergy] = useState(saved?.energy ?? "");
  const [note, setNote] = useState(saved?.note ?? "");
  const [err, setErr] = useState<string | null>(null);
  const [pending, start] = useTransition();
  const ready = pain != null && !!sleep && !!energy;

  const send = () => start(async () => {
    if (!ready) return;
    setErr(null);
    try {
      const { error } = await supabaseBrowser().rpc("save_checkin", { p_booking: booking, p_pain: pain, p_sleep: sleep, p_energy: energy, p_note: note.trim() || null });
      if (error) { setErr(friendlyError(error.message)); return; }
      setSent({ pain, sleep, energy, note: note.trim() || null });
      setEditing(false);
      router.refresh();
    } catch { setErr("Sem conexão. Tente novamente."); }
  });

  if (sent && !editing) return (
    <section id="hoje" className="card scroll-mt-44 md:scroll-mt-8" aria-label="Como você está hoje">
      <div className="flex items-center gap-3.5" role="status">
        <span className="grid size-11 shrink-0 place-items-center rounded-full bg-gold-soft text-accent ring-1 ring-gold/40"><Check size={20} aria-hidden /></span>
        <div className="min-w-0 flex-1">
          <p className="font-serif text-xl leading-tight">A Sara já sabe como você está</p>
          <p className="mt-0.5 text-sm text-muted">{sent.pain === 0 ? "Sem dor" : `Dor ${sent.pain} de 10`} · {labelOf(SLEEP_TODAY, sent.sleep)} · Disposição {labelOf(ENERGY_TODAY, sent.energy).toLowerCase()}</p>
        </div>
        <button type="button" className="min-h-11 shrink-0 px-1 text-sm font-medium text-brand" onClick={() => setEditing(true)}>Alterar</button>
      </div>
    </section>
  );

  return (
    <section id="hoje" className="card scroll-mt-44 space-y-5 border-gold/50 md:scroll-mt-8" aria-labelledby="hoje-t">
      <div>
        <h2 id="hoje-t" className="flex items-center gap-2.5 font-serif text-2xl leading-tight"><HeartPulse size={22} className="text-accent" aria-hidden /> Como você está hoje?</h2>
        <p className="mt-1 text-sm text-muted">Três toques, e a Sara prepara sua aula das {time}.</p>
      </div>
      <PainButtons name="pain" label="Dor agora, de 0 a 10" defaultValue={pain} onChange={setPain} />
      <Three icon={<Moon aria-hidden />} label="Seu sono" options={SLEEP_TODAY} value={sleep} onChange={setSleep} />
      <Three icon={<BatteryMedium aria-hidden />} label="Sua disposição" options={ENERGY_TODAY} value={energy} onChange={setEnergy} />
      <label className="block"><span className="label">Quer contar algo? (opcional)</span>
        <input className="input" maxLength={200} value={note} onChange={(e) => setNote(e.target.value)} placeholder="Ex.: acordei com o pescoço travado" /></label>
      {err && <p role="alert" className="text-sm text-danger">{err}</p>}
      <div className="flex gap-2">
        {sent && <button type="button" className="btn flex-1" onClick={() => setEditing(false)}>Cancelar</button>}
        <button type="button" className="btn-primary flex-[2]" disabled={!ready || pending} onClick={send}>{pending ? "Enviando…" : "Enviar para a Sara"}</button>
      </div>
      <p className="text-xs text-muted">Só você e a administração do estúdio veem esta resposta.</p>
    </section>
  );
}
