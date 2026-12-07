/** Home backdrop: the Omani coast before dawn – a starry night sky over a glowing horizon,
 *  the silhouette of an industrial port (process columns, a flare, a crane, wind turbines,
 *  a solar field) and its lights reflected in the sea. Original artwork, drawn as a full-bleed scene. */
const STARS = Array.from({ length: 90 }, (_, k) => {
  const x = (k * 137.508) % 1440;
  const y = ((k * 71.3) % 380) + (k % 3) * 6;
  return { x, y, r: k % 7 === 0 ? 1.6 : k % 3 === 0 ? 1.1 : 0.7, o: 0.25 + ((k * 13) % 60) / 100 };
});

export default function HeroScene() {
  return (
    <svg className="hero-scene" viewBox="0 0 1440 720" preserveAspectRatio="xMidYMax slice" role="img" aria-label="Illustration: an Omani industrial port on the coast before dawn">
      <defs>
        <linearGradient id="hs-sky" x1="0" y1="0" x2="0" y2="1">
          <stop offset="0" stopColor="#2a1410" />
          <stop offset="0.45" stopColor="#4a2418" />
          <stop offset="0.72" stopColor="#8a4a30" />
          <stop offset="0.86" stopColor="#c98a5e" />
          <stop offset="1" stopColor="#f0c590" />
        </linearGradient>
        <radialGradient id="hs-dawn" cx="0.7" cy="1" r="0.6">
          <stop offset="0" stopColor="#ffbf6b" stopOpacity="0.55" />
          <stop offset="0.5" stopColor="#ff9a4a" stopOpacity="0.12" />
          <stop offset="1" stopColor="#ff9a4a" stopOpacity="0" />
        </radialGradient>
        <linearGradient id="hs-sea" x1="0" y1="0" x2="0" y2="1">
          <stop offset="0" stopColor="#4a2a20" />
          <stop offset="1" stopColor="#1c0e0a" />
        </linearGradient>
        <linearGradient id="hs-mist" x1="0" y1="0" x2="0" y2="1">
          <stop offset="0" stopColor="#f0c8a0" stopOpacity="0" />
          <stop offset="1" stopColor="#f0c8a0" stopOpacity="0.18" />
        </linearGradient>
      </defs>
      <rect width="1440" height="720" fill="url(#hs-sky)" />
      <g fill="#ffffff">
        {STARS.map((s, k) => (
          <circle key={k} cx={s.x} cy={s.y} r={s.r} opacity={s.o} />
        ))}
      </g>
      <rect y="300" width="1440" height="300" fill="url(#hs-dawn)" />
      {/* Hajar ridges */}
      <path d="M0 520 L90 470 L170 492 L260 440 L350 480 L440 452 L540 498 L620 470 L700 505 L1440 505 L1440 560 L0 560Z" fill="#5a3024" opacity="0.75" />
      <path d="M760 505 L860 462 L930 488 L1010 450 L1100 486 L1190 458 L1290 494 L1360 470 L1440 488 L1440 560 L760 560Z" fill="#68382a" opacity="0.6" />
      <rect y="440" width="1440" height="130" fill="url(#hs-mist)" />
      {/* industrial skyline */}
      <g fill="#24110c">
        <rect x="0" y="548" width="1440" height="30" />
        {/* solar field */}
        {Array.from({ length: 14 }, (_, k) => (
          <path key={`pv${k}`} d={`M${40 + k * 30} 560 l22 -10 l6 0 l-22 10z`} />
        ))}
        {/* tanks */}
        <path d="M520 560 v-26 a34 8 0 0 1 68 0 v26z" />
        <path d="M600 560 v-20 a26 6 0 0 1 52 0 v20z" />
        {/* columns */}
        <rect x="680" y="440" width="16" height="120" rx="7" />
        <rect x="706" y="470" width="20" height="90" rx="9" />
        <rect x="738" y="410" width="12" height="150" rx="6" />
        <path d="M676 486h56M676 520h56M734 452h20M734 498h20" stroke="#24110c" strokeWidth="3" />
        {/* flare stack */}
        <rect x="790" y="380" width="5" height="180" />
        <path d="M792.5 362 c-6 8 -4 14 0 18 c4 -4 6 -10 0 -18z" fill="#ffb347" />
        {/* port crane */}
        <path d="M940 560 v-120 h6 v120z M900 446 h150 v6 h-150z M946 440 l-30 -24 h6 l30 24z M1040 452 v24 h-3 v-24z" />
        <rect x="1030" y="476" width="18" height="12" />
        {/* stacked containers */}
        <path d="M980 560 v-22 h44 v22z M1060 560 v-34 h52 v34z M1118 560 v-16 h40 v16z" />
        {/* wind turbines */}
        {[1230, 1300, 1370].map((x, k) => (
          <g key={x} transform={`translate(${x} ${470 + k * 6})`}>
            <rect x="-2" y="0" width="4" height={90 - k * 6} />
            <path d="M0 0 L-3 -38 L3 -38Z M0 0 L32 18 L29 23Z M0 0 L-32 18 L-29 23Z" transform={`rotate(${k * 25})`} />
            <circle r="3.5" />
          </g>
        ))}
      </g>
      {/* plant lights */}
      <g fill="#ffd28a">
        {[[688, 452], [716, 482], [744, 424], [744, 470], [943, 452], [1039, 470], [552, 540], [626, 546], [688, 500], [1086, 534]].map(([x, y], k) => (
          <circle key={k} cx={x} cy={y} r="2.2" opacity="0.9" />
        ))}
      </g>
      {/* sea and reflections */}
      <rect y="578" width="1440" height="142" fill="url(#hs-sea)" />
      <g stroke="#ffcf8a" strokeLinecap="round" opacity="0.5">
        <path d="M680 596 h60 M700 612 h34 M712 628 h18" strokeWidth="2" />
        <path d="M930 600 h40 M940 616 h22" strokeWidth="2" />
        <path d="M780 592 h26 M786 606 h14" strokeWidth="2" stroke="#ffb347" />
      </g>
      <g stroke="#f0c8a0" strokeOpacity="0.16" strokeWidth="1.4">
        {Array.from({ length: 9 }, (_, k) => (
          <path key={k} d={`M${(k * 173) % 1300} ${600 + k * 13} h${120 + (k % 3) * 60}`} />
        ))}
      </g>
    </svg>
  );
}
