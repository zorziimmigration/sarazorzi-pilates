// Ilustração em traço fino de um reformer de pilates com aluna, bola e anel (sem imagens externas).
export function PilatesArt({ className = "", stroke = "currentColor" }: { className?: string; stroke?: string }) {
  return (
    <svg viewBox="0 0 420 170" fill="none" stroke={stroke} strokeWidth={2} strokeLinecap="round" strokeLinejoin="round" className={className} aria-hidden>
      {/* chão */}
      <path d="M8 150h404" opacity=".35" />
      {/* estrutura do reformer */}
      <rect x="30" y="112" width="300" height="10" rx="5" />
      <path d="M44 122v22M316 122v22M40 144h10M310 144h12" />
      {/* torres e cordas */}
      <path d="M322 112V52M330 112V52M318 52h16" />
      <path d="M326 56c-30 10-52 22-70 34" opacity=".7" />
      {/* barra de pés */}
      <path d="M58 112c0-18 4-34 12-46M70 66h-14" />
      {/* molas */}
      <path d="M70 104c4-6 8 6 12 0s8 6 12 0 8 6 12 0 8 6 12 0 8 6 12 0" opacity=".8" />
      {/* carro */}
      <rect x="138" y="94" width="130" height="16" rx="6" />
      <path d="M150 110v3M256 110v3" />
      {/* apoio de ombros e cabeça */}
      <path d="M232 94v-12M242 94v-12M252 94c4-6 10-8 14-8" />
      {/* aluna deitada, pernas na barra */}
      <circle cx="262" cy="80" r="8" />
      <path d="M252 86c-26 2-52 4-78 6" strokeWidth={2.6} />
      <path d="M174 92c-18-12-34-22-50-30M124 62c-18 2-36 4-52 4" strokeWidth={2.6} />
      <path d="M232 88c-6-10-4-20 2-26" opacity=".8" />
      {/* bola e anel */}
      <circle cx="376" cy="128" r="22" />
      <path d="M356 122c12 6 28 6 40 0" opacity=".6" />
      <ellipse cx="376" cy="78" rx="18" ry="14" opacity=".9" />
      <path d="M356 78h-4M396 78h4" />
    </svg>
  );
}
