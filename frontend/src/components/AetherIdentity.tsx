export function AetherLogo({ className = "w-5 h-5" }: { className?: string }) {
  return (
    <svg viewBox="0 0 32 32" fill="none" className={className} aria-hidden="true">
      <defs>
        <linearGradient id="aetherPastelGrad" x1="2" y1="2" x2="30" y2="30" gradientUnits="userSpaceOnUse">
          <stop offset="0%" stopColor="#A78BFA" />
          <stop offset="55%" stopColor="#8BB8F0" />
          <stop offset="100%" stopColor="#7C6AE6" />
        </linearGradient>
      </defs>
      <path
        d="M16 4L6.5 23.5M16 4L25.5 23.5M9.5 18.5H22.5M16 4V14.5M16 14.5L9.5 18.5M16 14.5L22.5 18.5"
        stroke="url(#aetherPastelGrad)"
        strokeWidth="2"
        strokeLinecap="round"
        strokeLinejoin="round"
      />
      <circle cx="16" cy="4.5" r="2.2" fill="#A78BFA" />
      <circle cx="6.5" cy="23.5" r="2.2" fill="#8BB8F0" />
      <circle cx="25.5" cy="23.5" r="2.2" fill="#A78BFA" />
      <circle cx="16" cy="14.5" r="2.3" fill="#27243A" />
    </svg>
  );
}

export function AetherOrb() {
  return (
    <div className="relative mx-auto w-24 h-24 flex items-center justify-center select-none" aria-hidden="true">
      <div className="absolute -inset-4 rounded-full bg-[radial-gradient(circle,rgba(196,181,253,0.45)_0%,rgba(165,200,245,0.28)_50%,transparent_75%)] blur-xl animate-orb" />
      <div className="absolute inset-1 rounded-full border border-[#C7C9FF] animate-[spin_20s_linear_infinite]">
        <span className="absolute -top-1 left-1/2 -translate-x-1/2 w-2 h-2 rounded-full bg-[#A78BFA]" />
        <span className="absolute -bottom-1 left-1/2 -translate-x-1/2 w-1.5 h-1.5 rounded-full bg-[#8BB8F0]" />
      </div>
      <div className="relative w-16 h-16 rounded-full bg-[linear-gradient(135deg,#FFFFFF_0%,#E9E2FF_55%,#DCEBFF_100%)] border border-[#E9E6F2] shadow-[0_10px_30px_rgba(167,139,250,0.2)] flex items-center justify-center">
        <AetherLogo className="w-8 h-8" />
      </div>
    </div>
  );
}
