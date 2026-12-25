import { headers } from "next/headers";
/** Endereço público do app, para links que saem dele. */
export async function appUrl() {
  return process.env.NEXT_PUBLIC_APP_URL || `https://${(await headers()).get("host")}`;
}
