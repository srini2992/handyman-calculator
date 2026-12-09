/** Brand mark and illustrations (inline SVG, so they work offline and theme with CSS). */

export function Logo({ className = 'h-9 w-9' }: { className?: string }) {
  return (
    <svg viewBox="0 0 40 40" className={className} aria-hidden>
      <defs>
        <linearGradient id="lg-b" x1="0" y1="0" x2="1" y2="1"><stop offset="0" stopColor="#fb923c" /><stop offset="1" stopColor="#ea580c" /></linearGradient>
      </defs>
      <rect width="40" height="40" rx="11" fill="url(#lg-b)" />
      <path d="M20 8 8 17.5h3.2V22h17.6v-4.5H32z" fill="#fff" />
      <rect x="11.2" y="24" width="17.6" height="8" rx="1.5" fill="#fff" fillOpacity=".55" />
      <rect x="17.5" y="15.5" width="5" height="6.5" rx="1" fill="#ea580c" />
    </svg>
  );
}

/** House cross-section with a finished, glowing basement. Gentle float + pulsing lights. */
export function BasementArt({ className = '' }: { className?: string }) {
  return (
    <svg viewBox="0 0 260 200" className={className} aria-hidden>
      <defs>
        <linearGradient id="ba-wall" x1="0" y1="0" x2="0" y2="1"><stop offset="0" stopColor="#ffffff" stopOpacity=".95" /><stop offset="1" stopColor="#eceef2" stopOpacity=".9" /></linearGradient>
        <linearGradient id="ba-base" x1="0" y1="0" x2="0" y2="1"><stop offset="0" stopColor="#fed7aa" /><stop offset="1" stopColor="#fb923c" /></linearGradient>
        <radialGradient id="ba-glow" cx=".5" cy=".2" r=".7"><stop offset="0" stopColor="#fff7ed" stopOpacity=".95" /><stop offset="1" stopColor="#fff7ed" stopOpacity="0" /></radialGradient>
        <linearGradient id="ba-soil" x1="0" y1="0" x2="0" y2="1"><stop offset="0" stopColor="#515c78" stopOpacity=".55" /><stop offset="1" stopColor="#2a3142" stopOpacity=".2" /></linearGradient>
      </defs>
      <g className="animate-float" style={{ transformOrigin: 'center' }}>
        {/* soil */}
        <rect x="10" y="104" width="240" height="90" rx="14" fill="url(#ba-soil)" />
        {/* house */}
        <path d="M130 18 48 74h16v32h132V74h16z" fill="url(#ba-wall)" />
        <path d="M130 18 48 74h16l66-44 66 44h16z" fill="#f97316" />
        <rect x="80" y="80" width="22" height="18" rx="2.5" fill="#b0b8c9" />
        <rect x="158" y="80" width="22" height="18" rx="2.5" fill="#b0b8c9" />
        <rect x="120" y="78" width="20" height="28" rx="2.5" fill="#424b62" />
        {/* basement room */}
        <rect x="64" y="110" width="132" height="68" rx="6" fill="url(#ba-base)" />
        <rect x="64" y="110" width="132" height="68" rx="6" fill="url(#ba-glow)" />
        {/* recessed lights */}
        {[86, 116, 146, 176].map((x, k) => (
          <g key={x}>
            <circle cx={x} cy="116" r="2.6" fill="#fff" />
            <path d={`M${x - 3} 118 L${x - 14} 150 L${x + 14} 150 L${x + 3} 118Z`} fill="#fff" opacity=".25">
              <animate attributeName="opacity" values=".12;.32;.12" dur="3.2s" begin={`${k * 0.4}s`} repeatCount="indefinite" />
            </path>
          </g>
        ))}
        {/* sofa */}
        <rect x="80" y="152" width="52" height="16" rx="5" fill="#2a3142" />
        <rect x="76" y="146" width="10" height="22" rx="4" fill="#1a1f2c" />
        <rect x="126" y="146" width="10" height="22" rx="4" fill="#1a1f2c" />
        {/* tv / screen */}
        <rect x="148" y="130" width="38" height="24" rx="3" fill="#1a1f2c" />
        <rect x="151" y="133" width="32" height="18" rx="2" fill="#38bdf8" opacity=".85">
          <animate attributeName="opacity" values=".6;.95;.6" dur="2.6s" repeatCount="indefinite" />
        </rect>
        {/* floor */}
        <rect x="64" y="170" width="132" height="8" rx="2" fill="#c2410c" opacity=".55" />
        {/* stairs */}
        <path d="M64 110h12v10h-6v10h-6z" fill="#fff" opacity=".5" />
      </g>
      {/* sparkles */}
      {[[30, 40], [228, 52], [214, 18]].map(([x, y], k) => (
        <path key={k} d={`M${x} ${y - 6}l1.6 4.4 4.4 1.6-4.4 1.6L${x} ${y + 6}l-1.6-4.4-4.4-1.6 4.4-1.6z`} fill="#fdba74">
          <animate attributeName="opacity" values="0;1;0" dur="2.8s" begin={`${k * 0.9}s`} repeatCount="indefinite" />
        </path>
      ))}
    </svg>
  );
}
