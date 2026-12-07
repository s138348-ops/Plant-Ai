// Original, stylised assistant avatar for the chat button: a friendly, generic face in the
// embroidered kuma cap and collar worn across Oman, animated with an idle blink and a gentle
// bob. It is an invented illustration, not a likeness of any real person – no photo is used or
// reproduced anywhere in the app.
export default function AssistantAvatar({ size = 44 }: { size?: number }) {
  return (
    <svg width={size} height={size} viewBox="0 0 64 64" className="assistant-avatar" role="img" aria-label="Assistant">
      <defs>
        <linearGradient id="aaBg" x1="0" y1="0" x2="1" y2="1">
          <stop offset="0" stopColor="#2dd4bf" />
          <stop offset="1" stopColor="#0f766e" />
        </linearGradient>
        <linearGradient id="aaCap" x1="0" y1="0" x2="0" y2="1">
          <stop offset="0" stopColor="#fdfdfb" />
          <stop offset="1" stopColor="#eef0ea" />
        </linearGradient>
      </defs>
      <circle cx="32" cy="32" r="31" fill="url(#aaBg)" />
      <circle cx="32" cy="32" r="31" fill="none" stroke="#ffffff" strokeOpacity="0.22" strokeWidth="1.4" />

      <g className="aa-bob">
        {/* collar / dishdasha shoulders */}
        <path d="M14 58C14 46 21.5 40 32 40C42.5 40 50 46 50 58Z" fill="#fbfbf9" />
        <path d="M27 41.5 L32 47 L37 41.5" fill="none" stroke="#cfd4ca" strokeWidth="1.3" strokeLinecap="round" strokeLinejoin="round" />

        {/* neck + head */}
        <rect x="27.5" y="33" width="9" height="9" rx="3" fill="#d9a876" />
        <circle cx="32" cy="27" r="12.5" fill="#e4b687" />

        {/* kuma cap */}
        <path d="M19.2 23.5C19.2 14.8 24.9 9 32 9C39.1 9 44.8 14.8 44.8 23.5C44.8 24.6 44.7 25.6 44.5 26.5C40.8 24 36.6 22.6 32 22.6C27.4 22.6 23.2 24 19.5 26.5C19.3 25.6 19.2 24.6 19.2 23.5Z" fill="url(#aaCap)" />
        <path d="M19.2 23.5C19.2 14.8 24.9 9 32 9C39.1 9 44.8 14.8 44.8 23.5" fill="none" stroke="#dcdfd5" strokeWidth="1" />
        {/* cap embroidery dots */}
        {[[24, 16.5], [28.3, 13.3], [32, 12.2], [35.7, 13.3], [40, 16.5], [22, 20.4], [42, 20.4], [32, 18.6]].map(([cx, cy], i) => (
          <circle key={i} cx={cx} cy={cy} r="0.85" fill="#cf8a1e" opacity="0.8" />
        ))}

        {/* face */}
        <g className="aa-eyes">
          <ellipse cx="27.3" cy="27.5" rx="1.5" ry="1.9" fill="#2a1a10" />
          <ellipse cx="36.7" cy="27.5" rx="1.5" ry="1.9" fill="#2a1a10" />
        </g>
        <path d="M27 32.5C28.6 34 35.4 34 37 32.5" fill="none" stroke="#7a4a28" strokeWidth="1.4" strokeLinecap="round" />
        <path d="M23.5 25.5C24.3 24.6 25.6 24.6 26.4 25.3M37.6 25.3C38.4 24.6 39.7 24.6 40.5 25.5" fill="none" stroke="#b9794a" strokeWidth="1" strokeLinecap="round" />
      </g>
    </svg>
  );
}
