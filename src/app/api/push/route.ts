import { createClient } from "@supabase/supabase-js";
import { supabaseConfig } from "@/lib/env";
import { sendPush } from "@/lib/webpush";

type Item = { id: string; title: string; body: string; url: string; subs: { endpoint: string; p256dh: string; auth: string }[] };

// Chamado pelo agendador do banco quando há avisos vencidos. O segredo é conferido dentro do banco.
export async function POST(req: Request) {
  const secret = req.headers.get("x-push-secret") ?? "";
  if (secret.length < 32) return new Response(null, { status: 401 });
  const { url, key } = supabaseConfig();
  const sb = createClient(url, key, { auth: { persistSession: false, autoRefreshToken: false } });
  const { data, error } = await sb.rpc("claim_push", { p_secret: secret });
  if (error) return new Response(null, { status: 401 });
  const cfg = { subject: data.subject as string, publicKey: data.public_key as string, privateJwk: data.private_jwk as JsonWebKey };
  const done: string[] = [], gone: string[] = [];
  let sent = 0;
  const jobs = (data.items as Item[]).map((it) => async () => {
    const payload = JSON.stringify({ title: it.title, body: it.body.slice(0, 300), url: it.url });
    const res = await Promise.all(it.subs.map((s) => sendPush(s, payload, cfg)));
    res.forEach((st, i) => { if (st === 404 || st === 410) gone.push(it.subs[i].endpoint); if (st >= 200 && st < 300) sent++; });
    // só tenta de novo quando nenhum aparelho recebeu e a falha foi temporária
    const retry = it.subs.length > 0 && res.every((st) => st === 0 || st === 429 || st >= 500);
    if (!retry) done.push(it.id);
  });
  for (let i = 0; i < jobs.length; i += 10) await Promise.all(jobs.slice(i, i + 10).map((j) => j()));
  const { error: finishError } = await sb.rpc("finish_push", { p_secret: secret, p_ids: done, p_gone: gone });
  if (finishError) console.error("push: falha ao registrar envio", finishError.message);
  return Response.json({ sent, items: jobs.length });
}
