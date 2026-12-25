import type { SupabaseClient } from "@supabase/supabase-js";

export const SLEEP_TODAY = [["bem", "Dormi bem"], ["mais_ou_menos", "Mais ou menos"], ["mal", "Dormi mal"]] as const;
export const ENERGY_TODAY = [["alta", "Alta"], ["normal", "Normal"], ["baixa", "Baixa"]] as const;

export type Checkin = { booking_id: string; client_id: string; class_date: string; pain: number; sleep: string; energy: string; note: string | null };
export const CHECKIN_FIELDS = "booking_id, client_id, class_date, pain, sleep, energy, note";
/** A partir de "dor intensa" a resposta entra em "Atenção antes da aula". O mesmo corte está na migração 0024. */
export const strongPain = (c?: Pick<Checkin, "pain"> | null) => !!c && c.pain >= 7;

const SLEEP_LABEL: Record<string, string> = { bem: "dormiu bem", mais_ou_menos: "dormiu mais ou menos", mal: "dormiu mal" };
const ENERGY_LABEL: Record<string, string> = { alta: "disposição alta", normal: "disposição normal", baixa: "disposição baixa" };
/** Como a Sara lê: "dor 3 de 10, dormiu mal, disposição baixa". */
export const checkinText = (c: Checkin) => [c.pain === 0 ? "sem dor" : `dor ${c.pain} de 10`, SLEEP_LABEL[c.sleep], ENERGY_LABEL[c.energy]].filter(Boolean).join(", ");
export const capital = (s: string) => s.charAt(0).toUpperCase() + s.slice(1);

/** Respostas de um dia, por aula. Sem a migração 0024, volta vazio e as telas seguem como antes. */
export async function checkinsOn(sb: SupabaseClient, date: string): Promise<Record<string, Checkin>> {
  const { data } = await sb.from("class_checkins").select(CHECKIN_FIELDS).eq("class_date", date);
  return Object.fromEntries(((data ?? []) as Checkin[]).map((c) => [c.booking_id, c]));
}
