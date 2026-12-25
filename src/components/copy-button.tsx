"use client";
import { useState } from "react";
import { Check, Copy } from "lucide-react";
export function CopyButton({ text, children, className = "btn-soft" }: { text: string; children: React.ReactNode; className?: string }) {
  const [done, setDone] = useState(false);
  return <button type="button" className={className} onClick={async () => { try { await navigator.clipboard.writeText(text); setDone(true); setTimeout(() => setDone(false), 2500); } catch {} }}>{done ? <><Check size={18} aria-hidden /> <span role="status">Copiado</span></> : <><Copy size={18} aria-hidden /> {children}</>}</button>;
}
