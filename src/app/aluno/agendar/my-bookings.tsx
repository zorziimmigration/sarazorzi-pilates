"use client";
import { useState, useTransition } from "react";
import { useRouter } from "next/navigation";
import { supabaseBrowser } from "@/lib/supabase/client";
import { longDate, hhmm, endTime, friendlyError } from "@/lib/format";

type B = { id: string; class_date: string; start_time: string; status: string };
export function MyBookings({ items, minutes }: { items: B[]; minutes: number }) {
  const [pending, start] = useTransition();
  const [confirmId, setConfirmId] = useState<string | null>(null);
  const [err, setErr] = useState<string | null>(null);
  const router = useRouter();
  const cancel = (id: string) => start(async () => {
    const { error } = await supabaseBrowser().rpc("cancel_booking", { p_id: id });
    if (error) setErr(friendlyError(error.message)); else { setConfirmId(null); router.refresh(); }
  });
  return (
    <section id="meus" aria-labelledby="meus-h">
      <h2 id="meus-h" className="text-lg font-semibold mb-3">Meus agendamentos</h2>
      {items.length === 0 ? <p className="text-muted">Nenhuma aula agendada por enquanto.</p> : (
        <ul className="space-y-2">
          {items.map((b) => (
            <li key={b.id} className="card flex items-center justify-between gap-3">
              <div>
                <p className="font-medium">{longDate(b.class_date)}</p>
                <p className="text-muted text-sm">{hhmm(b.start_time)} – {endTime(b.start_time, minutes)}</p>
              </div>
              {confirmId === b.id ? (
                <div className="flex gap-2">
                  <button className="btn h-10 text-sm text-muted" onClick={() => setConfirmId(null)}>Manter</button>
                  <button className="btn h-10 text-sm bg-danger text-white" disabled={pending} onClick={() => cancel(b.id)}>Cancelar aula</button>
                </div>
              ) : (
                <button className="btn h-10 text-sm text-danger" onClick={() => setConfirmId(b.id)}>Cancelar</button>
              )}
            </li>
          ))}
        </ul>
      )}
      {err && <p role="alert" className="text-danger text-sm mt-2">{err}</p>}
    </section>
  );
}
