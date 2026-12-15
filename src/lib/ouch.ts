// Som curtinho de "ai" gerado no navegador (sem arquivo de áudio). Pode ser desligado.
let ctx: AudioContext | null = null;
const KEY = "sz-sound";
export const soundOn = () => typeof window === "undefined" || localStorage.getItem(KEY) !== "off";
export const setSound = (on: boolean) => localStorage.setItem(KEY, on ? "on" : "off");

export function playOuch(kind: "hurt" | "relief") {
  if (!soundOn()) return;
  try {
    ctx ??= new (window.AudioContext || (window as unknown as { webkitAudioContext: typeof AudioContext }).webkitAudioContext)();
    const t = ctx.currentTime;
    const o = ctx.createOscillator(), f = ctx.createBiquadFilter(), g = ctx.createGain();
    o.type = "triangle";
    f.type = "bandpass"; f.frequency.value = kind === "hurt" ? 900 : 1400; f.Q.value = 1.2;
    if (kind === "hurt") { o.frequency.setValueAtTime(620, t); o.frequency.exponentialRampToValueAtTime(260, t + 0.28); }
    else { o.frequency.setValueAtTime(420, t); o.frequency.exponentialRampToValueAtTime(760, t + 0.18); }
    g.gain.setValueAtTime(0.0001, t);
    g.gain.exponentialRampToValueAtTime(0.22, t + 0.02);
    g.gain.exponentialRampToValueAtTime(0.0001, t + (kind === "hurt" ? 0.32 : 0.2));
    o.connect(f).connect(g).connect(ctx.destination);
    o.start(t); o.stop(t + 0.35);
  } catch { /* sem áudio: ignora */ }
}
