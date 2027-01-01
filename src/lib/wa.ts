export function waLink(phone: string | null | undefined, text: string) {
  const d = (phone ?? "").replace(/\D/g, "");
  const n = d ? (d.length <= 11 ? "55" + d : d) : "";
  return `https://wa.me/${n}?text=${encodeURIComponent(text)}`;
}
export const firstName = (n: string | null | undefined) => (n ?? "").trim().split(/\s+/)[0] || "";
export function absenceText(name: string | null | undefined, date: string, today: string) {
  const quando = date === today ? "hoje" : `no dia ${date.slice(8, 10)}/${date.slice(5, 7)}`;
  const oi = firstName(name) ? `Oi, ${firstName(name)}!` : "Oi!";
  return `${oi} Tudo bem com você? Vi que você não veio na aula ${quando}. Posso ajudar com alguma coisa? Vamos remarcar a sua sessão? 💙 Sara Zorzi Pilates`;
}
