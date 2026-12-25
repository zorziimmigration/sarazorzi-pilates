"use client";
import { useEffect, useRef, useState, useSyncExternalStore } from "react";
import { usePathname } from "next/navigation";

/** Memória da navegação: telas por onde a pessoa passou, filtros de cada uma e texto ainda não salvo. */
const KEY = "sz_telas";
type Router = { push: (href: string) => void; replace: (href: string) => void };
type Handler = { run: () => void } | "hide";

let router: Router | null = null;
let popped: string | null = null; // tela aberta pelo voltar do navegador
let replacing = false;
let ask: (() => void) | null = null; // saída aguardando a resposta da pessoa
const handlers: { current: Handler }[] = [];
const kept = new Map<string, unknown>();
const touched = new Set<HTMLInputElement | HTMLTextAreaElement | HTMLSelectElement>();
const sent = new Set<HTMLFormElement>();
const flags = new Set<object>();
const listeners = new Set<() => void>();
const emit = () => listeners.forEach((l) => l());
const subscribe = (l: () => void) => { listeners.add(l); return () => { listeners.delete(l); }; };

const read = (): string[] => { try { const v = JSON.parse(sessionStorage.getItem(KEY) ?? "[]"); return Array.isArray(v) ? v : []; } catch { return []; } };
const write = (s: string[]) => { try { sessionStorage.setItem(KEY, JSON.stringify(s.slice(-50))); } catch { /* sem armazenamento: vale o destino padrão */ } };

export const isHome = (path: string) => path === "/master" || path === "/aluno";
/** Para onde voltar quando a tela foi aberta por um link direto. */
export function parentOf(path: string) {
  const [, area, page, id, sub] = path.split("/");
  if (area === "master") {
    if (page === "ficha") return sub ? `/master/ficha/${id}` : `/master/alunos/${id}`;
    if ((page === "alunos" && id) || page === "anamneses") return "/master/alunos";
    if (["calendario", "comunicados", "servicos", "termo", "relatorio", "exercicios"].includes(page)) return "/master/ajustes";
    return "/master";
  }
  return ["aulas", "anamnese", "pagamentos", "termo"].includes(page) ? "/aluno/perfil" : "/aluno";
}

export function isDirty() {
  for (const el of touched) if (!el.isConnected) touched.delete(el);
  for (const f of sent) if (!f.isConnected) sent.delete(f);
  if (flags.size) return true;
  for (const el of touched) if (!("defaultValue" in el) || el.value !== "" || el.defaultValue !== "") return true;
  for (const f of sent) if (f.querySelector("[role=alert]")) return true; // tentou salvar e deu erro
  return false;
}
function guard(go: () => void) {
  if (!isDirty()) return go();
  ask = go; emit();
}
export function answerGuard(leave: boolean) {
  const go = ask; ask = null; emit();
  if (leave && go) { touched.clear(); sent.clear(); flags.clear(); go(); }
}
export const useGuardOpen = () => useSyncExternalStore(subscribe, () => ask !== null, () => false);

/** Sai da tela inteira, pulando abas e filtros da mesma tela, e cai onde a pessoa estava (com a rolagem). */
function leave() {
  const from = location.pathname;
  const fallback = () => { replacing = true; router?.replace(parentOf(from)); };
  if (read().length < 2) return fallback();
  let steps = 0, timer: ReturnType<typeof setTimeout>;
  const onPop = () => { clearTimeout(timer); if (location.pathname === from && ++steps < 60) step(); else removeEventListener("popstate", onPop); };
  const step = () => { timer = setTimeout(() => { removeEventListener("popstate", onPop); fallback(); }, 700); history.back(); };
  addEventListener("popstate", onPop);
  step();
}
export const leaveScreen = () => guard(leave);
export function goBack() {
  const h = handlers.at(-1)?.current;
  if (h === "hide") return;
  guard(h ? h.run : leave);
}

/** Registra a tela atual e protege links e formulários. Usado uma vez por área. */
export function useNavMemory(r: Router) {
  const path = usePathname();
  useEffect(() => { router = r; }, [r]);
  useEffect(() => {
    let stack = read();
    const at = stack.lastIndexOf(path);
    if (replacing) stack = [path];
    else if (popped === path && at >= 0) stack = stack.slice(0, at + 1);
    else if (stack.at(-1) !== path) stack = [...stack, path];
    replacing = false; popped = null;
    write(stack);
    touched.clear(); sent.clear();
    for (const k of kept.keys()) if (!stack.includes(k.split("|")[0])) kept.delete(k);
  }, [path]);
  useEffect(() => {
    const onPop = () => { popped = location.pathname; };
    const onInput = (e: Event) => {
      const el = e.target as HTMLInputElement;
      if (el instanceof HTMLElement && el.type !== "search" && el.closest("main form") && !el.closest("[data-autosave]")) touched.add(el);
    };
    const onSubmit = (e: Event) => { const f = e.target as HTMLFormElement; for (const el of touched) if (f.contains(el)) touched.delete(el); sent.add(f); };
    const onClick = (e: MouseEvent) => {
      const a = e.target instanceof Element ? e.target.closest("a") : null;
      if (!a?.href || e.button || e.metaKey || e.ctrlKey || e.shiftKey || e.altKey || a.target === "_blank" || a.hasAttribute("download")) return;
      const to = new URL(a.href);
      if (to.origin !== location.origin || (to.pathname === location.pathname && to.search === location.search)) return;
      popped = null;
      if (to.pathname !== location.pathname) for (const k of kept.keys()) if (k.startsWith(`${to.pathname}|`)) kept.delete(k); // entrada nova começa sem filtro
      if (isDirty()) { e.preventDefault(); e.stopPropagation(); guard(() => router?.push(to.pathname + to.search + to.hash)); }
    };
    const onUnload = (e: BeforeUnloadEvent) => { if (isDirty()) e.preventDefault(); };
    addEventListener("popstate", onPop); addEventListener("input", onInput, true); addEventListener("submit", onSubmit, true);
    addEventListener("click", onClick, true); addEventListener("beforeunload", onUnload);
    return () => {
      removeEventListener("popstate", onPop); removeEventListener("input", onInput, true); removeEventListener("submit", onSubmit, true);
      removeEventListener("click", onClick, true); removeEventListener("beforeunload", onUnload);
    };
  }, []);
}

/** Telas dentro da tela (formulário aberto, etapas): a seta desfaz esse passo primeiro. `"hide"` esconde a seta. */
export function useBackStep(step: (() => void) | "hide" | null) {
  const ref = useRef<{ current: Handler }>({ current: "hide" });
  useEffect(() => { if (step) ref.current.current = step === "hide" ? "hide" : { run: step }; });
  const on = step === null ? 0 : step === "hide" ? 2 : 1;
  useEffect(() => {
    if (!on) return;
    const h = ref.current;
    handlers.push(h); emit();
    return () => { handlers.splice(handlers.indexOf(h), 1); emit(); };
  }, [on]);
}
export const useBackHidden = () => useSyncExternalStore(subscribe, () => handlers.at(-1)?.current === "hide", () => false);

/** Avisa que há algo por salvar fora de um formulário comum. */
export function useUnsaved(dirty: boolean) {
  useEffect(() => {
    if (!dirty) return;
    const f = {};
    flags.add(f);
    return () => { flags.delete(f); };
  }, [dirty]);
}

/** Estado que volta igual quando a pessoa retorna à tela (aba, busca). Fica só na memória do aparelho. */
export function useKept<T>(name: string, initial: T): [T, (v: T) => void] {
  const key = `${usePathname()}|${name}`;
  const [v, set] = useState<T>(() => (kept.has(key) ? (kept.get(key) as T) : initial));
  return [v, (x) => { kept.set(key, x); set(x); }];
}
export function keep(path: string, name: string, v: unknown) { kept.set(`${path}|${name}`, v); }
