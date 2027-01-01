"use client";
import { isDirty } from "@/lib/nav-memory";

const MINE = process.env.SZ_BUILD;
/** Nunca recarregar no meio de um preenchimento. */
const filling = () => isDirty() || /\/(avaliacao|anamnese)$/.test(location.pathname);
/** Versão publicada, se for diferente da aberta e puder recarregar sem perder nada. */
export async function newVersion(): Promise<string | null> {
  if (!MINE || filling()) return null;
  const r = await fetch("/api/versao", { cache: "no-store" }).then((x) => x.json() as Promise<{ v?: string }>).catch(() => null);
  return r?.v && r.v !== MINE && !filling() && sessionStorage.getItem("sz_versao") !== r.v ? r.v : null;
}
/** Uma tentativa por versão, para nunca entrar em repetição. */
export function reloadTo(v: string) { sessionStorage.setItem("sz_versao", v); location.reload(); }
