import QRCode from "qrcode";
import { requireRole } from "@/lib/supabase/server";
import { appUrl } from "@/lib/app-url";
import type { Trial } from "@/lib/studio";
import { GrowthView, type GrowthSettings } from "./growth-view";

export default async function NovosAlunos() {
  const { sb } = await requireRole("master");
  const url = `${await appUrl()}/aula-experimental`;
  const [{ data: s }, { data: trials }, qr] = await Promise.all([
    sb.from("settings").select("trial_enabled, trial_note, crefito, referral_note, google_review_url, review_milestone").single(),
    sb.from("trial_requests").select("id, name, phone, period, days, experience, status, created_at, referrer:clients(id, full_name, email)").order("created_at", { ascending: false }).limit(100),
    QRCode.toDataURL(url, { margin: 1, width: 600, color: { dark: "#1b3d69" } }),
  ]);
  if (!s) return <p role="alert" className="card">Não foi possível carregar. Tente novamente.</p>;
  return <GrowthView settings={s as GrowthSettings} trials={(trials ?? []) as unknown as Trial[]} url={url} qr={qr} />;
}
