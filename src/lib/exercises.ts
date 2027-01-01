// Exercícios para casa: tipos e textos usados pela Sara e pelo aluno.
export const EXERCISE_AREAS = ["Mobilidade", "Força", "Alongamento", "Respiração", "Equilíbrio", "Relaxamento"];
export const VIDEO_MAX_S = 180;

export type Exercise = {
  id: string; title: string; area: string | null; instructions: string | null; video_path: string | null; poster_path: string | null;
  video_s: number | null; video_ratio: number | null; active: boolean;
};
export type Dose = { sets: number | null; reps: number | null; hold_s: number | null; per_week: number };
/** Exercício no plano do aluno, como a função my_home_exercises devolve. */
export type HomeExercise = Dose & {
  id: string; title: string; area: string | null; instructions: string | null; note: string | null;
  video: string | null; poster: string | null; video_s: number | null; ratio: number | null; week: number; today: boolean; felt: Felt | null;
};
export type Felt = "bem" | "dificil" | "dor";
export const FELT: Record<Felt, { label: string; tone: "ok" | "gold" | "danger" }> = {
  bem: { label: "Foi bem", tone: "ok" }, dificil: { label: "Achei difícil", tone: "gold" }, dor: { label: "Senti dor", tone: "danger" },
};

const seconds = (n: number) => (n % 60 === 0 ? `${n / 60} min` : `${n} s`);
export const doseText = (d: Dose) => [
  d.sets && `${d.sets} ${d.sets === 1 ? "série" : "séries"}`,
  d.reps && `${d.reps} ${d.reps === 1 ? "repetição" : "repetições"}`,
  d.hold_s && `segurar ${seconds(d.hold_s)}`,
].filter(Boolean).join(" · ").replace(/^s/, "S");
export const weekText = (n: number) => (n === 7 ? "Todos os dias" : `${n}x por semana`);
export const clock = (s: number) => `${Math.floor(s / 60)}:${String(s % 60).padStart(2, "0")}`;
/** Meta da semana cumprida, de 0 a 1. Fazer além do combinado não compensa outro exercício. */
export const weekProgress = (list: { week: number; per_week: number }[]) => {
  const goal = list.reduce((n, x) => n + x.per_week, 0), done = list.reduce((n, x) => n + Math.min(x.week, x.per_week), 0);
  return { goal, done, value: goal ? done / goal : 0 };
};
