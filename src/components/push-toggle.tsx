"use client";
import { useEffect, useState } from "react";
import { BellRing } from "lucide-react";
import { supabaseBrowser } from "@/lib/supabase/client";

type State = "loading" | "hidden" | "install" | "denied" | "off" | "on" | "busy";
const bytes = (k: string) => Uint8Array.from(atob(k.replace(/-/g, "+").replace(/_/g, "/")), (c) => c.charCodeAt(0));

/** Liga ou desliga as notificações deste aparelho. Só aparece depois que o estúdio ativa o envio. */
export function PushToggle({ staff = false }: { staff?: boolean }) {
  const [state, setState] = useState<State>("loading");
  const [key, setKey] = useState("");
  const [error, setError] = useState(false);
  useEffect(() => {
    let on = true;
    (async () => {
      const { data } = await supabaseBrowser().rpc("push_public_key");
      if (!on) return;
      if (!data) return setState("hidden");
      setKey(data as string);
      const standalone = window.matchMedia("(display-mode: standalone)").matches;
      // No iPhone, a Apple só libera notificações para o app instalado na tela de início.
      if (!("serviceWorker" in navigator) || !("PushManager" in window) || !("Notification" in window)) return setState(/iphone|ipad|ipod/i.test(navigator.userAgent) && !standalone ? "install" : "hidden");
      if (Notification.permission === "denied") return setState("denied");
      const reg = await navigator.serviceWorker.getRegistration();
      const sub = await reg?.pushManager.getSubscription();
      if (!on) return;
      if (sub) { await store(sub); if (on) setState("on"); } else setState("off");
    })().catch(() => on && setState("hidden"));
    return () => { on = false; };
  }, []);

  const enable = async () => {
    setState("busy"); setError(false);
    try {
      if ((await Notification.requestPermission()) !== "granted") return setState(Notification.permission === "denied" ? "denied" : "off");
      const reg = await navigator.serviceWorker.ready;
      await store(await reg.pushManager.subscribe({ userVisibleOnly: true, applicationServerKey: bytes(key) }));
      setState("on");
    } catch { setError(true); setState("off"); }
  };
  const disable = async () => {
    setState("busy"); setError(false);
    try {
      const sub = await (await navigator.serviceWorker.ready).pushManager.getSubscription();
      if (sub) { await supabaseBrowser().rpc("delete_push_subscription", { p_endpoint: sub.endpoint }); await sub.unsubscribe(); }
      setState("off");
    } catch { setError(true); setState("on"); }
  };
  if (state === "loading" || state === "hidden") return null;
  const text = state === "install" ? "No iPhone, primeiro adicione o app à Tela de Início (Compartilhar, depois “Adicionar à Tela de Início”) e abra por lá."
    : state === "denied" ? "As notificações estão bloqueadas neste aparelho. Libere nos ajustes do navegador ou do celular."
    : staff ? "Agendamentos, cancelamentos, pedidos e assinaturas na hora." : "Lembretes das aulas, confirmações, vagas e comunicados.";
  return (
    <section className="card" aria-label="Notificações no celular">
      <div className="flex items-center gap-3.5">
        <span className="grid size-11 shrink-0 place-items-center rounded-2xl bg-gold-soft text-accent ring-1 ring-inset ring-gold/35"><BellRing size={20} aria-hidden /></span>
        <div className="min-w-0 flex-1"><p className="font-medium leading-snug">Notificações neste aparelho</p><p className="text-sm text-muted">{text}</p></div>
        {state !== "install" && state !== "denied" && (
          <button type="button" role="switch" aria-checked={state === "on"} aria-label="Notificações neste aparelho" disabled={state === "busy"} onClick={state === "on" ? disable : enable}
            className="grid h-11 w-14 shrink-0 place-items-center rounded-full focus-visible:outline-2 focus-visible:outline-brand disabled:opacity-50">
            <span className={`block h-8 w-14 rounded-full p-1 transition ${state === "on" ? "bg-brand" : "bg-[#c3cfdd]"}`}><span className={`block size-6 rounded-full bg-white shadow transition ${state === "on" ? "translate-x-6" : ""}`} /></span>
          </button>
        )}
      </div>
      {error && <p role="alert" className="mt-3 text-sm text-danger">Não foi possível alterar agora. Tente novamente.</p>}
    </section>
  );
}
async function store(sub: PushSubscription) {
  const j = sub.toJSON();
  const { error } = await supabaseBrowser().rpc("save_push_subscription", { p_endpoint: sub.endpoint, p_p256dh: j.keys!.p256dh, p_auth: j.keys!.auth });
  if (error) throw error;
}
