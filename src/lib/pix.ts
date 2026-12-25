// Pix estático com valor (BR Code), conforme o Manual de Padrões para Iniciação do Pix, do Banco Central.
// O nome que o pagador vê no banco vem sempre do cadastro da chave (DICT); os campos 59 e 60 só completam o padrão.

const digits = (s: string) => s.replace(/\D/g, "");
function validCpf(d: string) {
  if (!/^\d{11}$/.test(d) || /^(\d)\1+$/.test(d)) return false;
  const dv = (n: number) => { let s = 0; for (let i = 0; i < n; i++) s += Number(d[i]) * (n + 1 - i); return ((s * 10) % 11) % 10; };
  return dv(9) === Number(d[9]) && dv(10) === Number(d[10]);
}
function validCnpj(c: string) {
  if (!/^[0-9A-Z]{12}\d{2}$/.test(c) || /^(\d)\1+$/.test(c)) return false;
  const dv = (n: number) => { let s = 0, w = n - 7; for (let i = 0; i < n; i++) { s += (c.charCodeAt(i) - 48) * w; w = w === 2 ? 9 : w - 1; } const r = s % 11; return r < 2 ? 0 : 11 - r; };
  return dv(12) === Number(c[12]) && dv(13) === Number(c[13]);
}

/** Deixa a chave no formato oficial, ou devolve null se ela não for reconhecida. */
export function normalizePixKey(raw?: string | null): string | null {
  const s = (raw ?? "").trim();
  if (/^[0-9a-f]{8}(-[0-9a-f]{4}){3}-[0-9a-f]{12}$/i.test(s)) return s.toLowerCase();
  if (s.includes("@")) return s.length <= 77 && /^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(s) ? s.toLowerCase() : null;
  if (s.startsWith("+")) { const d = digits(s); return /^55[1-9]\d9\d{8}$/.test(d) ? `+${d}` : null; }
  const d = digits(s), plain = s.replace(/[\s.\/-]/g, "").toUpperCase();
  if (/^(\d{11}|\d{3}\.\d{3}\.\d{3}-?\d{2})$/.test(s) && validCpf(d)) return d;
  if (validCnpj(plain)) return plain;
  return /^[\d\s()-]+$/.test(s) && /^[1-9]\d9\d{8}$/.test(d) ? `+55${d}` : null;
}
/** Onze números soltos podem ser celular ou CPF. Na dúvida, perguntar: chave errada manda o dinheiro para outra pessoa. */
export const ambiguousPixKey = (raw: string) => /^[1-9]\d9\d{8}$/.test(raw.trim());

const tlv = (id: string, v: string) => id + String(v.length).padStart(2, "0") + v;
const ascii = (s: string, max: number) => s.normalize("NFD").replace(/[^A-Za-z0-9 ]/g, "").replace(/\s+/g, " ").trim().slice(0, max).trim().toUpperCase();
function crc16(s: string) {
  let c = 0xffff;
  for (let i = 0; i < s.length; i++) { c ^= s.charCodeAt(i) << 8; for (let b = 0; b < 8; b++) c = (c & 0x8000 ? (c << 1) ^ 0x1021 : c << 1) & 0xffff; }
  return c.toString(16).toUpperCase().padStart(4, "0");
}
/** Código "Pix Copia e Cola". Sem cents, quem paga digita o valor no banco. O txid aparece no extrato de quem recebe. */
export function pixCode({ key, cents, name, city = "JUNDIAI", txid }: { key: string; cents?: number; name: string; city?: string; txid?: string }) {
  const body = tlv("00", "01") + tlv("26", tlv("00", "br.gov.bcb.pix") + tlv("01", key)) + tlv("52", "0000") + tlv("53", "986") + (cents ? tlv("54", (cents / 100).toFixed(2)) : "")
    + tlv("58", "BR") + tlv("59", ascii(name, 25) || "RECEBEDOR") + tlv("60", ascii(city, 15)) + tlv("62", tlv("05", (txid ?? "").replace(/[^A-Za-z0-9]/g, "").slice(0, 25) || "***")) + "6304";
  return body + crc16(body);
}
