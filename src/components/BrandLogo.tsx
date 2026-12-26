interface BrandLogoProps {
  tone?: 'dark' | 'light';
}

export function BrandLogo({ tone = 'light' }: BrandLogoProps) {
  return (
    <span
      className={`inline-flex items-center gap-2.5 font-display text-lg font-extrabold tracking-tight whitespace-nowrap shrink-0 ${
        tone === 'light' ? 'text-white' : 'text-[#050B18]'
      }`}
    >
      <svg
        width="26"
        height="26"
        viewBox="0 0 32 32"
        fill="none"
        aria-hidden="true"
        className="shrink-0"
      >
        <defs>
          <linearGradient id="pwLogoGrad" x1="0" y1="0" x2="32" y2="32" gradientUnits="userSpaceOnUse">
            <stop offset="0%" stopColor="#1D4ED8" />
            <stop offset="100%" stopColor="#0A1428" />
          </linearGradient>
        </defs>
        <rect width="32" height="32" rx="8" fill="url(#pwLogoGrad)" stroke="rgba(212,175,55,0.55)" strokeWidth="1" />
        <path
          d="M5.5 18.5C8.5 18.5 9.5 11.5 12.6 11.5C15.6 11.5 16.4 20.5 19.4 20.5C22.4 20.5 23.4 13 26.5 13"
          stroke="#F0C954"
          strokeWidth="2.4"
          strokeLinecap="round"
          strokeLinejoin="round"
        />
        <path
          d="M6.5 22.5C10.5 20 13.5 24 18 22C22 20.3 23.5 17 26.5 17"
          stroke="#38BDF8"
          strokeWidth="1.4"
          strokeLinecap="round"
          strokeOpacity="0.85"
        />
      </svg>
      <span>PESAWAVE</span>
    </span>
  );
}
