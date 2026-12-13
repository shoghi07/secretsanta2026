// Placeholder scene art, drawn as flat vector so the moving pieces animate cleanly.
// Swap these for the studio's own illustrations later; keep the same viewBoxes.

export function Tree({ className = "", style }) {
  return (
    <svg viewBox="0 0 200 300" className={className} style={style} aria-hidden>
      <rect x="90" y="250" width="20" height="36" rx="3" fill="#5b3a26" />
      <path d="M100 70 L170 190 L30 190 Z" fill="#2c5338" />
      <path d="M100 40 L158 140 L42 140 Z" fill="#33603f" />
      <path d="M100 120 L184 262 L16 262 Z" fill="#2a4f35" />
      <path d="M100 18 L144 96 L56 96 Z" fill="#3a6a47" />
      {/* snow on the branches */}
      <path d="M56 96 Q78 88 92 98 Q108 86 144 96 L136 90 Q112 80 100 86 Q86 78 64 90 Z" fill="#f7f2e6" />
      <path d="M42 140 Q66 128 86 142 Q110 128 158 140 L150 132 Q118 120 100 128 Q80 118 52 132 Z" fill="#f7f2e6" />
      <path d="M30 190 Q60 176 92 192 Q124 176 170 190 L162 182 Q126 168 100 178 Q74 166 40 182 Z" fill="#f7f2e6" />
      <path d="M16 262 Q56 246 100 262 Q144 246 184 262 L176 254 Q140 238 100 250 Q60 238 24 254 Z" fill="#f7f2e6" />
      {/* baubles */}
      {[
        [80, 116, "#c8323a"], [122, 112, "#d9a441"], [66, 166, "#d9a441"], [134, 170, "#c8323a"],
        [100, 154, "#5f8fb0"], [56, 226, "#c8323a"], [100, 214, "#d9a441"], [146, 230, "#5f8fb0"],
      ].map(([cx, cy, f], i) => (
        <circle key={i} cx={cx} cy={cy} r="6" fill={f} />
      ))}
      <path d="M100 2 l6 12 13 2 -9 9 2 13 -12 -6 -12 6 2 -13 -9 -9 13 -2 Z" fill="#e9b949" />
    </svg>
  );
}

const GIFT_PALETTE = [
  ["#c8323a", "#f7f2e6"],
  ["#2f5a3c", "#e9b949"],
  ["#f7f2e6", "#c8323a"],
  ["#5f8fb0", "#f7f2e6"],
  ["#d9a441", "#2f5a3c"],
  ["#8c1823", "#e9b949"],
];

export function Gift({ i = 0, w = 40, h = 34, className = "", style }) {
  const [box, ribbon] = GIFT_PALETTE[i % GIFT_PALETTE.length];
  return (
    <svg viewBox="0 0 60 56" width={w} height={h} className={className} style={style} aria-hidden>
      <rect x="4" y="18" width="52" height="36" rx="2" fill={box} />
      <rect x="2" y="12" width="56" height="10" rx="2" fill={box} style={{ filter: "brightness(0.9)" }} />
      <rect x="26" y="12" width="8" height="42" fill={ribbon} />
      <path d="M30 12 C20 0 10 6 18 12 Z M30 12 C40 0 50 6 42 12 Z" fill={ribbon} />
      <rect x="4" y="50" width="52" height="4" fill="#000" opacity="0.08" />
    </svg>
  );
}

// Santa, sleigh and four reindeer, flying to the right.
export function Sleigh({ className = "", style, sack = true }) {
  const deer = (x, y, lift) => (
    <g transform={`translate(${x} ${y})`}>
      <path d="M0 22 Q4 8 22 8 L44 8 Q54 8 56 0 L62 -4 Q66 4 60 12 Q56 22 44 24 L14 26 Q4 28 0 22 Z" fill="#8a5a3a" />
      <path d="M54 -2 l-2 -12 M54 -8 l-6 -6 M60 -4 l4 -12 M62 -10 l6 -4" stroke="#5b3a26" strokeWidth="2.4" strokeLinecap="round" fill="none" />
      <circle cx="66" cy="2" r="2.4" fill={lift ? "#e03a3a" : "#3a2418"} />
      <path d={`M10 24 l-8 ${10 + lift} M18 24 l-2 ${12 - lift} M40 24 l6 ${12 - lift} M46 22 l12 ${6 + lift}`} stroke="#6e4630" strokeWidth="3" strokeLinecap="round" />
      <path d="M22 12 Q34 20 46 12" stroke="#c8323a" strokeWidth="3" fill="none" />
      <circle cx="34" cy="17" r="2" fill="#e9b949" />
    </g>
  );
  return (
    <svg viewBox="0 0 560 150" className={className} style={style} aria-hidden>
      {/* reins */}
      <path d="M150 74 Q260 50 330 60 Q400 44 470 40" stroke="#c8323a" strokeWidth="2" fill="none" />
      {deer(250, 60, 4)}
      {deer(330, 46, 0)}
      {deer(410, 38, 4)}
      {deer(488, 26, 0)}
      {/* sack of gifts */}
      {sack ? (
        <g>
          <rect x="22" y="40" width="30" height="26" fill="#2f5a3c" />
          <rect x="34" y="40" width="6" height="26" fill="#e9b949" />
          <rect x="48" y="30" width="28" height="36" fill="#c8323a" />
          <rect x="60" y="30" width="5" height="36" fill="#f7f2e6" />
          <path d="M14 66 Q8 40 30 44" stroke="#2c5338" strokeWidth="6" fill="none" strokeLinecap="round" />
        </g>
      ) : null}
      {/* Santa */}
      <rect x="90" y="40" width="40" height="34" rx="10" fill="#c8323a" />
      <circle cx="116" cy="34" r="12" fill="#f1c9a5" />
      <path d="M104 36 Q116 58 128 36 Q124 46 116 46 Q108 46 104 36 Z" fill="#fbfaf6" />
      <path d="M102 30 Q112 8 132 24 Q138 30 142 40" stroke="#c8323a" strokeWidth="9" fill="none" strokeLinecap="round" />
      <circle cx="144" cy="42" r="5" fill="#fbfaf6" />
      <rect x="102" y="26" width="28" height="6" rx="3" fill="#fbfaf6" />
      <path d="M128 52 L150 70" stroke="#c8323a" strokeWidth="8" strokeLinecap="round" />
      <circle cx="152" cy="72" r="4" fill="#2c5338" />
      {/* sleigh body */}
      <path d="M18 64 L150 64 Q170 64 166 84 Q160 104 130 104 L46 104 Q20 104 18 84 Z" fill="#b4232f" />
      <path d="M26 70 L146 70" stroke="#e9b949" strokeWidth="3" />
      <path d="M150 64 Q176 54 172 38" stroke="#b4232f" strokeWidth="10" fill="none" strokeLinecap="round" />
      <path d="M4 124 L150 124 Q182 124 184 104" stroke="#d9a441" strokeWidth="5" fill="none" strokeLinecap="round" />
      <path d="M50 104 L44 124 M124 104 L130 124" stroke="#d9a441" strokeWidth="5" />
    </svg>
  );
}

export function Cottage({ className = "", style, lit = false, onChimney }) {
  return (
    <svg viewBox="0 0 170 150" className={className} style={style} aria-hidden={!onChimney}>
      <rect x="22" y="70" width="126" height="72" fill="#c9a77c" />
      <path d="M8 76 L85 18 L162 76 Z" fill="#8c3b2a" />
      <path d="M0 80 L85 12 L170 80 Q150 74 140 82 Q128 72 112 80 Q98 70 85 78 Q70 70 56 80 Q40 72 28 82 Q16 74 0 80 Z" fill="#fbfaf6" />
      <g
        onClick={onChimney}
        role={onChimney ? "button" : undefined}
        aria-label={onChimney ? "Chimney" : undefined}
        tabIndex={onChimney ? 0 : undefined}
        onKeyDown={(e) => onChimney && (e.key === "Enter" || e.key === " ") && onChimney()}
        style={{ cursor: onChimney ? "pointer" : "default", pointerEvents: onChimney ? "auto" : "none" }}
      >
        <rect x="110" y="20" width="18" height="34" fill="#9b3a2a" />
        <rect x="106" y="16" width="26" height="8" fill="#fbfaf6" />
        <rect x="100" y="0" width="40" height="60" fill="transparent" />
      </g>
      {[
        [38, 92],
        [108, 92],
      ].map(([x, y]) => (
        <g key={x}>
          <rect x={x} y={y} width="24" height="22" fill={lit ? "#f5c45b" : "#4c6170"} />
          <path d={`M${x + 12} ${y} v22 M${x} ${y + 11} h24`} stroke="#8c3b2a" strokeWidth="2.5" />
          <rect x={x - 3} y={y + 22} width="30" height="4" fill="#fbfaf6" />
        </g>
      ))}
      <rect x="72" y="104" width="26" height="38" fill="#8c3b2a" />
      <circle cx="92" cy="124" r="2" fill="#e9b949" />
      <path d="M68 104 q17 -10 34 0" stroke="#2f5a3c" strokeWidth="5" fill="none" />
      <circle cx="85" cy="100" r="3" fill="#c8323a" />
    </svg>
  );
}

export function Pine({ className = "", style, fill = "#2f5a3c" }) {
  return (
    <svg viewBox="0 0 40 70" className={className} style={style} aria-hidden>
      <path d="M20 0 L36 30 L28 30 L40 52 L22 52 L22 70 L18 70 L18 52 L0 52 L12 30 L4 30 Z" fill={fill} />
      <path d="M20 0 L28 16 Q20 12 12 16 Z" fill="#fbfaf6" opacity="0.9" />
    </svg>
  );
}

// Rolling snow hills that stretch to any width.
export function Hills({ className = "" }) {
  return (
    <svg viewBox="0 0 1600 300" preserveAspectRatio="none" className={className} aria-hidden>
      <path d="M0 120 Q260 40 560 110 T1100 90 T1600 70 L1600 300 L0 300 Z" fill="var(--hill-far)" />
      <path d="M0 190 Q300 120 700 180 T1600 150 L1600 300 L0 300 Z" fill="var(--hill-mid)" />
      <path d="M0 250 Q400 200 900 240 T1600 220 L1600 300 L0 300 Z" fill="var(--hill-near)" />
    </svg>
  );
}

export function WaxSeal({ size = 64, letter = "NP" }) {
  return (
    <svg viewBox="0 0 64 64" width={size} height={size} aria-hidden>
      <path
        d="M32 2 C40 4 44 0 50 6 C56 12 54 16 60 22 C64 30 60 36 62 42 C60 50 52 52 48 58 C40 64 34 60 28 62 C20 62 16 56 10 52 C4 46 6 40 2 32 C2 24 6 20 8 14 C14 6 20 6 32 2 Z"
        fill="#a3202b"
      />
      <circle cx="32" cy="32" r="20" fill="#b4232f" stroke="#7d141d" strokeWidth="2" />
      <circle cx="32" cy="32" r="15" fill="none" stroke="#e7a6a6" strokeOpacity="0.5" strokeWidth="1" strokeDasharray="2 3" />
      <text x="32" y="37" textAnchor="middle" fontFamily="Fraunces, Georgia, serif" fontWeight="900" fontSize="15" fill="#f3c9c9">
        {letter}
      </text>
    </svg>
  );
}
