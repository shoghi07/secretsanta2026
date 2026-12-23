// Badge drawings: flat shapes on a scalloped patch, in the post office palette.
const C = { berry: "#b4232f", deep: "#8c1823", pine: "#2c5338", pineDeep: "#1c3a27", gold: "#d4ad57", snow: "#fffdf8", paper: "#ecdfc4", ink: "#231d17", sky: "#a9c4cf", blue: "#4f7ea3", night: "#1f2b40" };
const line = { fill: "none", strokeLinecap: "round", strokeLinejoin: "round" };

// Each badge: patch colour, ring colour, and a drawing that sits inside a 100 x 100 box.
const ART = {
  golden_fold: [C.pine, C.gold, (
    <>
      <rect x="29" y="31" width="42" height="38" rx="1.5" fill={C.gold} />
      <path d="M29 31 L47 50 L29 69 Z M71 31 L53 50 L71 69 Z" fill="#b98f3a" />
      <path d="M29 69 L50 47 L71 69 Z" fill="#ecd08a" />
      <path d="M29 31 L50 53 L71 31 Z" fill="#f6e3b0" />
      <rect x="45" y="46" width="10" height="10" fill={C.snow} opacity="0.85" transform="rotate(4 50 51)" />
    </>
  )],
  too_good_to_open: [C.night, C.sky, (
    <>
      <path d="M31 69 V46 a19 19 0 0 1 38 0 V69 Z" fill={C.sky} opacity="0.4" />
      <rect x="39" y="52" width="22" height="17" fill={C.berry} />
      <rect x="37" y="47" width="26" height="6" fill={C.deep} />
      <rect x="48" y="47" width="4" height="22" fill={C.gold} />
      <path d="M50 47 q-9 -1 -8 -6 q3 -4 8 6 q5 -10 8 -6 q1 5 -8 6" fill={C.gold} />
      <path d="M31 69 V46 a19 19 0 0 1 38 0 V69" stroke={C.snow} strokeWidth="2" {...line} />
      <path d="M36.5 55 V46 a13.5 13.5 0 0 1 5 -10" stroke={C.snow} strokeWidth="2" opacity="0.8" {...line} />
      <rect x="27" y="69" width="46" height="5" rx="1.5" fill={C.gold} />
      <circle cx="50" cy="25.5" r="2.5" fill={C.gold} />
    </>
  )],
  bow_down: [C.berry, C.paper, (
    <>
      <path d="M47 52 L34 75 L41 73 L45 78 L53 54 Z M53 52 L66 75 L59 73 L55 78 L47 54 Z" fill={C.paper} />
      <path d="M50 48 C40 30 25 28 24 36 V58 C25 66 40 64 50 50 Z M50 48 C60 30 75 28 76 36 V58 C75 66 60 64 50 50 Z" fill={C.snow} />
      <path d="M48 48 C41 41 33 40 31 44 V52 C33 56 41 55 48 50 Z M52 48 C59 41 67 40 69 44 V52 C67 56 59 55 52 50 Z" fill={C.deep} />
      <rect x="44" y="41" width="12" height="15" rx="4" fill={C.gold} />
    </>
  )],
  handle_with_care: [C.gold, C.berry, (
    <>
      <path d="M36 27 H64 C65 46 60 54 50 55 C40 54 35 46 36 27 Z" fill={C.snow} />
      <path d="M36.6 38 H63.4 C62.5 48 58.5 54 50 55 C41.5 54 37.5 48 36.6 38 Z" fill={C.berry} />
      <rect x="48" y="54" width="4" height="16" fill={C.snow} />
      <path d="M37 74 q13 -8 26 0 Z" fill={C.snow} />
      <path d="M57 26 L52 33 L57 37 L52 43" stroke={C.ink} strokeWidth="1.8" {...line} />
      <path d="M28 36 l-4 -2 M27 45 h-4 M72 36 l4 -2 M73 45 h4" stroke={C.berry} strokeWidth="2.5" {...line} />
    </>
  )],
  handmade_hero: [C.blue, C.snow, (
    <>
      <circle cx="45" cy="55" r="18" fill={C.gold} />
      <circle cx="45" cy="55" r="13.5" stroke="#b98f3a" strokeWidth="1.5" fill="none" />
      <g fill={C.night}><circle cx="41" cy="51" r="2.2" /><circle cx="49" cy="51" r="2.2" /><circle cx="41" cy="59" r="2.2" /><circle cx="49" cy="59" r="2.2" /></g>
      <path d="M41 51 L49 59 M49 51 L41 59" stroke={C.berry} strokeWidth="2.2" {...line} />
      <path d="M49 51 C60 46 52 30 63 34 C71 37 74 34 73 28" stroke={C.berry} strokeWidth="2.2" {...line} />
      <path d="M74.5 24 L58 71" stroke={C.snow} strokeWidth="3" {...line} />
      <path d="M73.6 26.5 L72 31" stroke={C.night} strokeWidth="1.3" {...line} />
    </>
  )],
  santas_workshop: [C.pineDeep, C.berry, (
    <>
      <path d="M31 61 C32 38 45 25 58 28 C68 30 73 41 74 51 C67 44 63 43 61 45 C64 51 67 56 68 61 Z" fill={C.berry} />
      <path d="M61 45 C57 38 52 36 48 37" stroke={C.deep} strokeWidth="2" {...line} />
      <circle cx="74" cy="54" r="5.5" fill={C.snow} />
      <rect x="26" y="59" width="48" height="12" rx="6" fill={C.snow} />
      <path d="M33 65 h.1 M42 66 h.1 M51 64.5 h.1 M60 66 h.1 M67 65 h.1" stroke={C.paper} strokeWidth="3" {...line} />
    </>
  )],
  fort_knox: [C.ink, C.gold, (
    <>
      <path d="M38 48 V39 a12 12 0 0 1 24 0 V48" stroke={C.sky} strokeWidth="6" {...line} />
      <rect x="30" y="46" width="40" height="29" rx="3" fill={C.berry} />
      <path d="M46 46 h8 v29 h-8 Z M30 57 h40 v7 h-40 Z" fill={C.gold} />
      <circle cx="50" cy="59" r="4" fill={C.ink} />
      <path d="M48.3 60 h3.4 l1.3 8 h-6 Z" fill={C.ink} />
    </>
  )],
  master_of_disguise: [C.sky, C.night, (
    <>
      <path d="M30 32 q8 -6 15 -1 M55 31 q8 -5 15 1" stroke={C.ink} strokeWidth="4" {...line} />
      <circle cx="38" cy="45" r="10" fill={C.snow} stroke={C.ink} strokeWidth="3.5" />
      <circle cx="62" cy="45" r="10" fill={C.snow} stroke={C.ink} strokeWidth="3.5" />
      <circle cx="40" cy="45" r="3" fill={C.ink} /><circle cx="64" cy="45" r="3" fill={C.ink} />
      <path d="M47 44 h6 C53 50 58 54 56 59 C54 63 46 63 44 59 C42 54 47 50 47 44 Z" fill="#e6b08f" />
      <path d="M50 62 C44 58 35 61 29 69 C36 73 46 73 50 67 C54 73 64 73 71 69 C65 61 56 58 50 62 Z" fill={C.ink} />
    </>
  )],
  wildcard: [C.deep, C.gold, (
    <>
      <rect x="30" y="31" width="27" height="38" rx="3" fill={C.blue} stroke={C.snow} strokeWidth="2" transform="rotate(-14 43 50)" />
      <g transform="rotate(10 57 50)">
        <rect x="42" y="30" width="29" height="40" rx="3" fill={C.snow} />
        <path d="M56.5 39 L59.7 46.5 L67.5 47 L61.5 52 L63.5 60 L56.5 55.6 L49.5 60 L51.5 52 L45.5 47 L53.3 46.5 Z" fill={C.berry} />
        <path d="M46 34 v4 M67 62 v4" stroke={C.berry} strokeWidth="2" {...line} />
      </g>
    </>
  )],
  main_character: [C.night, C.gold, (
    <>
      <path d="M44 20 H56 L74 72 H26 Z" fill={C.gold} opacity="0.35" />
      <ellipse cx="50" cy="72" rx="24" ry="4.5" fill={C.gold} opacity="0.75" />
      <path d="M50 31 L55.5 44 L69.5 45.2 L58.9 54.4 L62.2 68 L50 60.7 L37.8 68 L41.1 54.4 L30.5 45.2 L44.5 44 Z" fill={C.gold} />
      <path d="M45.5 51 v2.5 M54.5 51 v2.5 M45 57 q5 4 10 0" stroke={C.night} strokeWidth="2.2" {...line} />
    </>
  )],
  the_grin: [C.gold, C.pine, (
    <>
      <path d="M31 40 q5 -7 10 0 M59 40 q5 -7 10 0" stroke={C.ink} strokeWidth="4" {...line} />
      <path d="M28 49 H72 C71 65 62 74 50 74 C38 74 29 65 28 49 Z" fill={C.ink} />
      <path d="M31 49 H69 V55 q-19 4 -38 0 Z" fill={C.snow} />
      <path d="M38 69 C42 62 58 62 62 69 C58.5 72.5 54 74 50 74 C46 74 41.5 72.5 38 69 Z" fill={C.berry} />
    </>
  )],
  prankster: [C.pine, C.berry, (
    <>
      <path d="M32 62 C30 48 27 42 20 44 C22 32 36 30 42 44 C43 34 46 28 50 23 C54 28 57 34 58 44 C64 30 78 32 80 44 C73 42 70 48 68 62 Z" fill={C.gold} />
      <path d="M50 23 C54 28 57 34 58 44 L56 62 H44 L42 44 C43 34 46 28 50 23 Z" fill={C.berry} />
      <rect x="30" y="61" width="40" height="9" rx="4" fill={C.snow} />
      <g fill={C.snow}><circle cx="20" cy="46" r="4" /><circle cx="50" cy="22" r="4" /><circle cx="80" cy="46" r="4" /></g>
    </>
  )],
};

const SCALLOPS = Array.from({ length: 28 }, (_, i) => {
  const a = (i / 28) * Math.PI * 2;
  return [(50 + 43 * Math.cos(a)).toFixed(2), (50 + 43 * Math.sin(a)).toFixed(2)];
});

export function BadgeArt({ badge, className = "", style }) {
  const [patch, ring, drawing] = ART[badge] || ART.golden_fold;
  return (
    <svg viewBox="0 0 100 100" className={className} style={{ printColorAdjust: "exact", WebkitPrintColorAdjust: "exact", ...style }} aria-hidden>
      <g fill={ring}>
        <circle cx="50" cy="50" r="44" />
        {SCALLOPS.map(([x, y]) => (
          <circle key={`${x},${y}`} cx={x} cy={y} r="5" />
        ))}
      </g>
      <circle cx="50" cy="50" r="41" fill={patch} />
      <circle cx="50" cy="50" r="37.5" fill="none" stroke={ring} strokeWidth="1.2" strokeDasharray="3 2.5" strokeLinecap="round" />
      <g transform="translate(5.5 5.5) scale(0.89)">{drawing}</g>
    </svg>
  );
}
