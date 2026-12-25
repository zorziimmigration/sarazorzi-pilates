"use client";
import Link from "next/link";
import { usePathname } from "next/navigation";
import { useCallback, useEffect, useState } from "react";
import { Bell, X } from "lucide-react";
import { unreadAlerts, markAlertRead, type StaffAlert } from "@/app/master/alerts-actions";

// Banner fixo no topo das telas da Sara: mostra o aviso mais recente não lido.
export function StaffAlertsBanner() {
  const pathname = usePathname();
  const [items, setItems] = useState<StaffAlert[]>([]);
  const [total, setTotal] = useState(0);
  const load = useCallback(() => { unreadAlerts().then((r) => { setItems(r.items); setTotal(r.total); }).catch(() => {}); }, []);
  useEffect(() => { load(); }, [load, pathname]);
  useEffect(() => {
    const t = setInterval(load, 60000);
    const v = () => document.visibilityState === "visible" && load();
    document.addEventListener("visibilitychange", v);
    return () => { clearInterval(t); document.removeEventListener("visibilitychange", v); };
  }, [load]);
  const a = items[0];
  if (!a) return null;
  const dismiss = () => { setItems((x) => x.slice(1)); setTotal((n) => Math.max(0, n - 1)); markAlertRead(a.id).catch(() => {}); };
  return (
    <div role="status" className="mb-6 flex items-start gap-3 rounded-3xl border border-gold/45 bg-gold-soft p-4">
      <Bell size={20} className="mt-0.5 shrink-0 text-accent" aria-hidden />
      <Link href={a.link ?? "/master#avisos"} onClick={dismiss} className="flex-1">
        <p className="font-semibold leading-tight">{a.title}</p>
        {a.body && <p className="text-sm text-muted">{a.body}</p>}
        {total > 1 && <p className="mt-1 text-xs text-accent">+{total - 1} {total - 1 === 1 ? "outro aviso" : "outros avisos"}</p>}
      </Link>
      <button type="button" onClick={dismiss} className="-m-2 grid size-11 shrink-0 place-items-center rounded-full text-muted" aria-label="Marcar como lido"><X size={18} /></button>
    </div>
  );
}
