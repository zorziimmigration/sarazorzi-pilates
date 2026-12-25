"use client";
import { useState } from "react";
import { BodyMap } from "@/components/body-map";
import { isSided, painBand, painColor, regionLabel, SIDE_LABEL, type RegionAnswer, type Side } from "@/lib/intake";

export function PainButtons({ name, label, defaultValue, onChange }: { name: string; label: string; defaultValue?: number | null; onChange?: (v: number | null) => void }) {
  const [v, setV] = useState<number | null>(defaultValue ?? null);
  return (
    <fieldset className="space-y-1">
      <legend className="label">{label}{v != null && <span style={{ color: painColor(v) }}> · {v} {painBand(v).toLowerCase()}</span>}</legend>
      <input type="hidden" name={name} value={v ?? ""} />
      <div className="grid grid-cols-11 gap-1">
        {Array.from({ length: 11 }, (_, n) => (
          <button key={n} type="button" aria-pressed={v === n} aria-label={`${n} – ${painBand(n)}`} onClick={() => { const x = v === n ? null : n; setV(x); onChange?.(x); }}
            className={`h-11 rounded-lg text-sm font-semibold text-white transition ${v === n ? "ring-2 ring-offset-1 ring-ink scale-110" : "opacity-55 hover:opacity-90"}`}
            style={{ background: painColor(n) }}>{n}</button>
        ))}
      </div>
    </fieldset>
  );
}

export function MapInput({ name, label, defaultValue, withIntensity, prefill, onChange }: {
  name: string; label: string; defaultValue?: RegionAnswer[] | null; withIntensity?: boolean; prefill?: { label: string; regions: RegionAnswer[] } | null; onChange?: (r: RegionAnswer[]) => void;
}) {
  const [r, save] = useState<RegionAnswer[]>(defaultValue ?? []);
  const setR = (v: RegionAnswer[]) => { save(v); onChange?.(v); };
  const set = (id: string, p: Partial<RegionAnswer>) => setR(r.map((x) => (x.id === id ? { ...x, ...p } : x)));
  return (
    <fieldset className="space-y-2">
      <legend className="label">{label}</legend>
      <input type="hidden" name={name} value={JSON.stringify(r)} />
      {prefill && prefill.regions.length > 0 && r.length === 0 && (
        <button type="button" className="btn-soft h-11 text-sm" onClick={() => setR(prefill.regions)}>{prefill.label}</button>
      )}
      <div className="rounded-2xl border border-line p-2 bg-card"><BodyMap regions={r} onChange={setR} /></div>
      {r.length > 0 && (
        <ul className="space-y-2">
          {r.map((x) => (
            <li key={x.id} className="text-sm space-y-1">
              <div className="flex items-center gap-2 flex-wrap">
                <b className="min-w-24">{regionLabel(x.id)}</b>
                {isSided(x.id) && (["D", "E", "A"] as Side[]).map((s) => (
                  <button key={s} type="button" onClick={() => set(x.id, { side: s })}
                    className={`h-11 px-3 rounded-xl border text-sm ${x.side === s ? "bg-brand text-brand-ink border-brand" : "border-line"}`}>{SIDE_LABEL[s]}</button>
                ))}
                <button type="button" className="ml-auto min-h-11 px-1 text-sm text-muted" onClick={() => setR(r.filter((y) => y.id !== x.id))}>remover</button>
              </div>
              {withIntensity && (
                <div className="grid grid-cols-11 gap-0.5">
                  {Array.from({ length: 11 }, (_, n) => (
                    <button key={n} type="button" onClick={() => set(x.id, { intensity: n })} aria-label={`${n}`}
                      className={`h-11 rounded-md text-xs font-semibold text-white ${x.intensity === n ? "ring-2 ring-ink" : "opacity-50"}`}
                      style={{ background: painColor(n) }}>{n}</button>
                  ))}
                </div>
              )}
            </li>
          ))}
        </ul>
      )}
    </fieldset>
  );
}

export const PROGRESS = [
  ["piorou", "Piorou", "😣", "#c0392b"], ["igual", "Igual", "😐", "#a8741a"],
  ["melhorou", "Melhorou", "🙂", "#3d7a52"], ["muito_melhor", "Muito melhor", "😄", "#1e8449"],
] as const;

export function ProgressButtons({ name, defaultValue }: { name: string; defaultValue?: string | null }) {
  const [v, setV] = useState(defaultValue ?? "");
  return (
    <fieldset className="space-y-1">
      <legend className="label">Como o paciente está em relação à última aula?</legend>
      <input type="hidden" name={name} value={v} />
      <div className="grid grid-cols-4 gap-1.5">
        {PROGRESS.map(([id, l, e, c]) => (
          <button key={id} type="button" aria-pressed={v === id} onClick={() => setV(v === id ? "" : id)}
            className={`rounded-2xl border py-3 text-xs font-medium transition ${v === id ? "text-white" : "border-line bg-card"}`}
            style={v === id ? { background: c, borderColor: c } : undefined}>
            <span className="block text-xl" aria-hidden>{e}</span>{l}
          </button>
        ))}
      </div>
    </fieldset>
  );
}
