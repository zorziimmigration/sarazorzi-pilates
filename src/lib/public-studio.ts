import { supabaseServer } from "@/lib/supabase/server";

/** O que as páginas públicas podem mostrar (função public_studio). Nulo enquanto a Sara não abrir ao público. */
export type Studio = {
  live: boolean; whatsapp: string | null; address: string | null; instagram: string | null; maps_url: string | null; class_minutes: number; note: string | null; crefito: string | null;
  capacity: number | null; hours: { weekday: number; start_time: string }[]; services: { name: string; description: string | null; color: string }[];
};
export async function publicStudio() {
  const { data } = await (await supabaseServer()).rpc("public_studio");
  return data as Studio | null;
}
export const crefitoLabel = (c: string | null) => (c ? `CREFITO ${c.replace(/^crefito[\s:-]*/i, "")}` : null);
