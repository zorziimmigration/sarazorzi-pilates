// Web Push (RFC 8291 e RFC 8292) só com WebCrypto, para funcionar no Cloudflare Workers sem dependências.
const enc = new TextEncoder();
type Bytes = Uint8Array<ArrayBuffer>;
export const b64u = (b: ArrayBuffer | Uint8Array) => btoa(String.fromCharCode(...new Uint8Array(b as ArrayBuffer))).replace(/\+/g, "-").replace(/\//g, "_").replace(/=+$/, "");
export const unb64u = (s: string): Bytes => Uint8Array.from(atob(s.replace(/-/g, "+").replace(/_/g, "/")), (c) => c.charCodeAt(0));
const concat = (...p: Uint8Array[]): Bytes => { const o = new Uint8Array(p.reduce((n, x) => n + x.length, 0)); let i = 0; for (const x of p) { o.set(x, i); i += x.length; } return o; };

export async function generatePushKeys() {
  const k = await crypto.subtle.generateKey({ name: "ECDSA", namedCurve: "P-256" }, true, ["sign", "verify"]);
  return { publicKey: b64u(await crypto.subtle.exportKey("raw", k.publicKey)), privateJwk: await crypto.subtle.exportKey("jwk", k.privateKey), secret: b64u(crypto.getRandomValues(new Uint8Array(32))) };
}
async function hkdf(salt: Bytes, ikm: Bytes, info: Uint8Array, len: number) {
  const key = await crypto.subtle.importKey("raw", ikm, "HKDF", false, ["deriveBits"]);
  return new Uint8Array(await crypto.subtle.deriveBits({ name: "HKDF", hash: "SHA-256", salt, info: info as Bytes }, key, len * 8));
}
export async function encryptPayload(payload: string, p256dh: string, auth: string): Promise<Bytes> {
  const ua = unb64u(p256dh), salt = crypto.getRandomValues(new Uint8Array(16));
  const eph = await crypto.subtle.generateKey({ name: "ECDH", namedCurve: "P-256" }, true, ["deriveBits"]);
  const as = new Uint8Array(await crypto.subtle.exportKey("raw", eph.publicKey));
  const peer = await crypto.subtle.importKey("raw", ua, { name: "ECDH", namedCurve: "P-256" }, false, []);
  const shared = new Uint8Array(await crypto.subtle.deriveBits({ name: "ECDH", public: peer }, eph.privateKey, 256));
  const ikm = await hkdf(unb64u(auth), shared, concat(enc.encode("WebPush: info\0"), ua, as), 32);
  const cek = await hkdf(salt, ikm, enc.encode("Content-Encoding: aes128gcm\0"), 16);
  const nonce = await hkdf(salt, ikm, enc.encode("Content-Encoding: nonce\0"), 12);
  const key = await crypto.subtle.importKey("raw", cek, "AES-GCM", false, ["encrypt"]);
  const body = new Uint8Array(await crypto.subtle.encrypt({ name: "AES-GCM", iv: nonce }, key, concat(enc.encode(payload), new Uint8Array([2]))));
  return concat(salt, new Uint8Array([0, 0, 16, 0, as.length]), as, body); // registro de 4096 bytes
}
export async function vapidHeader(endpoint: string, subject: string, publicKey: string, privateJwk: JsonWebKey) {
  const key = await crypto.subtle.importKey("jwk", privateJwk, { name: "ECDSA", namedCurve: "P-256" }, false, ["sign"]);
  const part = (o: object) => b64u(enc.encode(JSON.stringify(o)));
  const data = `${part({ typ: "JWT", alg: "ES256" })}.${part({ aud: new URL(endpoint).origin, exp: Math.floor(Date.now() / 1000) + 12 * 3600, sub: subject })}`;
  const sig = await crypto.subtle.sign({ name: "ECDSA", hash: "SHA-256" }, key, enc.encode(data));
  return `vapid t=${data}.${b64u(sig)}, k=${publicKey}`;
}
/** Envia e devolve o status HTTP do serviço de push (0 = falha de rede). */
export async function sendPush(sub: { endpoint: string; p256dh: string; auth: string }, payload: string, cfg: { subject: string; publicKey: string; privateJwk: JsonWebKey }) {
  try {
    const res = await fetch(sub.endpoint, {
      method: "POST", redirect: "manual", signal: AbortSignal.timeout(10000), body: await encryptPayload(payload, sub.p256dh, sub.auth),
      headers: { TTL: "43200", Urgency: "high", "Content-Encoding": "aes128gcm", "Content-Type": "application/octet-stream", Authorization: await vapidHeader(sub.endpoint, cfg.subject, cfg.publicKey, cfg.privateJwk) },
    });
    return res.status;
  } catch { return 0; }
}
