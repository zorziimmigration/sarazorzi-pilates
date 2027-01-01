"use client";
import { Check } from "lucide-react";

export function Chip({ on, onClick, children, className = "" }: { on: boolean; onClick: () => void; children: React.ReactNode; className?: string }) {
  return (
    <button type="button" aria-pressed={on} onClick={onClick}
      className={`min-h-13 rounded-2xl border px-4 py-2.5 text-[.95rem] leading-snug text-left transition active:scale-[.98] focus-visible:outline-2 focus-visible:outline-brand ${on ? "border-brand bg-brand text-brand-ink shadow-[0_8px_18px_-10px_rgba(27,61,105,.7)]" : "bg-card border-line"} ${className}`}>
      {on && <Check size={14} className="inline -mt-0.5 mr-1" aria-hidden />}{children}
    </button>
  );
}
export function Multi({ options, value = [], onChange }: { options: readonly (readonly [string, string])[]; value?: string[]; onChange: (v: string[]) => void }) {
  return (
    <div className="grid grid-cols-2 gap-2.5">
      {options.map(([id, l]) => <Chip key={id} on={value.includes(id)} onClick={() => onChange(value.includes(id) ? value.filter((x) => x !== id) : [...value, id])}>{l}</Chip>)}
    </div>
  );
}
/** Opção que exclui as demais ("Nenhuma", "Alinhado"…). */
export function exclusive(prev: string[] = [], next: string[], none: string) {
  return next.includes(none) && !prev.includes(none) ? [none] : next.filter((x) => x !== none || next.length === 1);
}
export function Single({ options, value, onChange }: { options: readonly (readonly [string, string])[]; value?: string; onChange: (v: string) => void }) {
  return (
    <div className="grid grid-cols-2 gap-2.5" role="radiogroup">
      {options.map(([id, l]) => <Chip key={id} on={value === id} onClick={() => onChange(id)}>{l}</Chip>)}
    </div>
  );
}
export function Other({ v, on, ph, label: l }: { v?: string; on: (s: string) => void; ph: string; label?: string }) {
  return (
    <label className="block">
      {l && <span className="label">{l}</span>}
      <input className="input" maxLength={300} value={v ?? ""} placeholder={ph} onChange={(e) => on(e.target.value)} />
    </label>
  );
}
