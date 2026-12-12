// Decorative isometric server and database. Service state is always rendered in text.
export function NetworkArt() {
  return (
    <svg
      aria-hidden="true"
      viewBox="0 0 460 220"
      fill="none"
      className="pointer-events-none absolute inset-y-0 -right-12 hidden h-full w-auto sm:block md:right-0"
    >
      <defs>
        <pattern id="grid" width="64" height="32" patternUnits="userSpaceOnUse">
          <path d="M0 16 32 0 64 16 32 32Z" stroke="#67e8f9" strokeOpacity=".14" strokeWidth=".8" />
        </pattern>
        <linearGradient id="fade">
          <stop stopColor="white" stopOpacity="0" />
          <stop offset=".62" stopColor="white" />
        </linearGradient>
        <mask id="grid-mask">
          <path fill="url(#fade)" d="M0 0h460v220H0z" />
        </mask>
        <linearGradient id="side">
          <stop stopColor="#14536a" />
          <stop offset=".5" stopColor="#0e344e" />
          <stop offset="1" stopColor="#0b213b" />
        </linearGradient>
        <linearGradient id="top" x2=".85" y2=".85">
          <stop stopColor="#209190" />
          <stop offset="1" stopColor="#123956" />
        </linearGradient>
        <radialGradient id="glow">
          <stop stopColor="#14b8a6" stopOpacity=".22" />
          <stop offset="1" stopColor="#14b8a6" stopOpacity="0" />
        </radialGradient>
      </defs>
      <ellipse cx="285" cy="110" rx="208" ry="126" fill="url(#glow)" />
      <path fill="url(#grid)" mask="url(#grid-mask)" d="M0 0h460v220H0z" />
      <g stroke="#2dd4bf" strokeWidth="1.4" strokeLinejoin="round">
        <path
          d="M82 165 133 139 167 156 257 111 330 147 402 111 421 120 470 96M224 137l66 33-74 37M345 141l81 41M188 125l-53-26-40 20"
          opacity=".8"
        />
        <path d="M130 127 203 90 276 127 203 164Z" fill="#0a3048" />
        <path d="M130 127v6l73 37 73-37v-6L203 164Z" fill="#0d5363" />
        {[86, 61, 36].map((y) => (
          <g key={y} transform={`translate(144,${y})`}>
            <path d="M0 30 59 0 118 30 59 60Z" fill="url(#top)" />
            <path d="M0 30v19l59 30 59-30V30L59 60Z" fill="url(#side)" />
            <path d="M59 60v19M9 44l20 10" strokeLinecap="round" />
            <path
              d="M92 53v-3m7 0v-3m7 0v-3"
              strokeWidth="3"
              strokeLinecap="round"
              stroke="#99f6e4"
            />
          </g>
        ))}
        <path d="m183 66 20-10 20 10-20 10Z" stroke="#99f6e4" />
        {[137, 117, 97].map((y) => (
          <g key={y} transform={`translate(334,${y})`}>
            <path d="M-40 0v18a40 17 0 0 0 80 0V0" fill="url(#side)" />
            <ellipse rx="40" ry="17" fill="url(#top)" />
          </g>
        ))}
        <ellipse cx="334" cy="97" rx="25" ry="9" stroke="#99f6e4" />
        {[
          [82, 165],
          [290, 170],
          [426, 182],
          [402, 111],
          [95, 119],
          [216, 207],
        ].map(([cx, cy]) => (
          <g key={cx}>
            <circle cx={cx} cy={cy} r="7" fill="#2dd4bf" opacity=".2" />
            <circle cx={cx} cy={cy} r="3" fill="#99f6e4" />
          </g>
        ))}
      </g>
    </svg>
  );
}
