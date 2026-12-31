// src/app/Icons.js : one set of cute, puffy, rounded icons for the whole site.
//   <Ico name="search" className="w-5 h-5" />
//   <CuteText>🎯 Request</CuteText>   ->  swaps known emoji in the text for the matching icon
// Filled icons use a thick round stroke so every corner looks soft and "bubbly".

const FILLED = new Set(["play", "pause", "star", "send", "sparkle", "flame"]);

const P = {
  play: <path d="M8.6 6.2v11.6L18 12z" />,
  pause: (
    <>
      <rect x="7" y="6" width="3.2" height="12" rx="1.4" />
      <rect x="13.8" y="6" width="3.2" height="12" rx="1.4" />
    </>
  ),
  search: (
    <>
      <circle cx="10.5" cy="10.5" r="6.2" />
      <path d="M15.4 15.4 20 20" />
      <path d="M8 8.4a3.2 3.2 0 0 1 2-1.1" opacity=".55" />
    </>
  ),
  menu: <path d="M4.5 7h15M4.5 12h10M4.5 17h15" />,
  close: <path d="M6.6 6.6l10.8 10.8M17.4 6.6 6.6 17.4" />,
  "chevron-left": <path d="M14.5 6.5 9 12l5.5 5.5" />,
  "chevron-right": <path d="M9.5 6.5 15 12l-5.5 5.5" />,
  "chevron-down": <path d="M6.5 9.5 12 15l5.5-5.5" />,
  "arrow-up": <path d="M12 19V5.5M6 11l6-6 6 6" />,
  check: <path d="M5.5 12.5l4.3 4.3L18.5 8" />,
  star: <path d="M12 4.2l2.3 4.8 5.2.7-3.8 3.7.9 5.2L12 16.1 7.4 18.6l.9-5.2-3.8-3.7 5.2-.7z" />,
  send: <path d="M4.5 11.8 19.5 5l-4.2 14-3.1-5.4z" />,
  bell: (
    <>
      <path d="M12 4a5.2 5.2 0 0 0-5.2 5.2v2.6c0 .7-.2 1.300-.6 1.800l-.8 1.100c-.5.700 0 1.800.9 1.800h11.400c.9 0 1.400-1.100.9-1.800l-.8-1.100c-.4-.5-.6-1.100-.6-1.800V9.200A5.200 5.200 0 0 0 12 4z" />
      <path d="M9.700 19.300a2.500 2.500 0 0 0 4.600 0" />
    </>
  ),
  chat: (
    <>
      <path d="M5.500 6.500A3.200 3.200 0 0 1 8.700 3.500h6.600a3.200 3.200 0 0 1 3.200 3v5.200a3.200 3.200 0 0 1-3.200 3H12l-4 3.600v-3.600h-.1a3.200 3.200 0 0 1-2.400-3.200z" />
      <path d="M9 9.100h.01M12 9.100h.01M15 9.100h.01" strokeWidth="2.800" />
    </>
  ),
  clapper: (
    <>
      <rect x="3.500" y="8" width="17" height="11.500" rx="3" />
      <path d="M3.500 12.200h17" />
      <path d="M6.200 8 4.800 4.600M11 8 9.600 4.600M15.800 8 14.400 4.600" />
    </>
  ),
  tv: (
    <>
      <rect x="3" y="7" width="18" height="12" rx="3.500" />
      <path d="M8.500 3.800 12 7l3.500-3.200" />
    </>
  ),
  home: <path d="M4.200 11.300 12 4.300l7.800 7v7.200a1.500 1.500 0 0 1-1.500 1.500h-3.300v-5h-6v5H5.700a1.500 1.500 0 0 1-1.500-1.500z" />,
  gift: (
    <>
      <rect x="4" y="9.500" width="16" height="10.500" rx="3" />
      <path d="M12 9.500V20M4 14h16" />
      <path d="M12 9.500C9.400 9.500 7.800 8.300 7.800 6.800S9.500 4.300 11 5.500c.7.600 1 2.200 1 4zM12 9.500c2.600 0 4.200-1.200 4.200-2.700s-1.700-2.500-3.200-1.300c-.7.600-1 2.200-1 4z" />
    </>
  ),
  flame: <path d="M12 3.800c.4 2.800-2.700 4.100-2.700 7.200a2.700 2.700 0 0 0 5.400 0c0-.9-.3-1.600-.3-1.600 2.100 1.200 3.600 3.100 3.600 5.600a6 6 0 0 1-12 0c0-5.500 4.600-6.400 6-11.200z" />,
  sparkle: <path d="M12 3.500l1.900 5.400 5.400 1.900-5.400 1.900L12 18.100l-1.900-5.400-5.400-1.900 5.400-1.900z" />,
  sliders: (
    <>
      <path d="M4 8h9M17 8h3M4 16h3M11 16h9" />
      <circle cx="15" cy="8" r="2.200" />
      <circle cx="9" cy="16" r="2.200" />
    </>
  ),
  globe: (
    <>
      <circle cx="12" cy="12" r="8.500" />
      <path d="M3.500 12h17M12 3.500c2.500 2.500 3.500 5.400 3.500 8.500S14.500 18 12 20.500C9.500 18 8.500 15.100 8.500 12S9.500 6 12 3.500z" />
    </>
  ),
  lock: (
    <>
      <rect x="5.500" y="10.500" width="13" height="9.500" rx="3.200" />
      <path d="M8.500 10.500V8a3.500 3.500 0 0 1 7 0v2.500" />
    </>
  ),
  megaphone: (
    <>
      <path d="M4 10.500v3a1.500 1.500 0 0 0 1.500 1.500H8l6 3.500v-13L8 9H5.500A1.500 1.500 0 0 0 4 10.500z" />
      <path d="M17.500 9.500a3.500 3.500 0 0 1 0 5" />
    </>
  ),
  phone: (
    <>
      <rect x="7" y="3" width="10" height="18" rx="3" />
      <path d="M11 17.800h2" />
    </>
  ),
  popcorn: (
    <>
      <path d="M6.500 11.500 7.700 20h8.600l1.200-8.500z" />
      <path d="M10 11.500V20M14 11.500V20" />
      <circle cx="8.500" cy="8.600" r="2.300" />
      <circle cx="12" cy="7" r="2.500" />
      <circle cx="15.500" cy="8.600" r="2.300" />
    </>
  ),
  users: (
    <>
      <circle cx="9" cy="9" r="3.200" />
      <path d="M3.500 19a5.500 5.500 0 0 1 11 0" />
      <circle cx="17" cy="8.200" r="2.400" />
      <path d="M16.200 13.300a4.500 4.500 0 0 1 4.300 4" />
    </>
  ),
  bot: (
    <>
      <rect x="5" y="8.500" width="14" height="10.500" rx="4.500" />
      <path d="M12 8.500V5.800" />
      <circle cx="12" cy="4.600" r="1.200" />
      <path d="M9.500 13h.01M14.500 13h.01" strokeWidth="2.800" />
      <path d="M10 16.200q2 1.300 4 0" />
    </>
  ),
  shield: (
    <>
      <path d="M12 3.800 5 6.500v5.200c0 4 2.800 7 7 8.500 4.200-1.500 7-4.500 7-8.500V6.500z" />
      <path d="M9.200 12l2 2 3.800-4" />
    </>
  ),
  volume: (
    <>
      <path d="M4.500 9.800v4.400h3L12 18V6L7.500 9.800z" />
      <path d="M15.200 9.200a4 4 0 0 1 0 5.600M17.800 6.800a7.400 7.400 0 0 1 0 10.400" />
    </>
  ),
  mute: (
    <>
      <path d="M4.500 9.800v4.400h3L12 18V6L7.500 9.800z" />
      <path d="M16 9.500l4 5M20 9.500l-4 5" />
    </>
  ),
  cc: (
    <>
      <rect x="3" y="5.500" width="18" height="13" rx="4" />
      <path d="M10.300 10.200a2.100 2.100 0 1 0 0 3.600M16.300 10.200a2.100 2.100 0 1 0 0 3.600" />
    </>
  ),
  pip: (
    <>
      <rect x="3" y="5.500" width="18" height="13" rx="3.500" />
      <rect x="12" y="11.500" width="6.500" height="4.200" rx="1.400" fill="currentColor" />
    </>
  ),
  fullscreen: <path d="M4.500 9V7A2.500 2.500 0 0 1 7 4.500h2M15 4.500h2A2.500 2.500 0 0 1 19.500 7v2M19.500 15v2a2.500 2.500 0 0 1-2.500 2.500h-2M9 19.500H7A2.500 2.500 0 0 1 4.500 17v-2" />,
  "fullscreen-exit": <path d="M9 4.500v2A2.500 2.500 0 0 1 6.500 9h-2M15 4.500v2A2.500 2.500 0 0 0 17.500 9h2M19.500 15h-2a2.500 2.500 0 0 0-2.500 2.500v2M4.500 15h2A2.500 2.500 0 0 1 9 17.500v2" />,
  "skip-back": (
    <>
      <path d="M5.200 12a7 7 0 1 0 2.100-5" />
      <path d="M5 4.500V8h3.500" />
    </>
  ),
  "skip-fwd": (
    <>
      <path d="M18.800 12a7 7 0 1 1-2.100-5" />
      <path d="M19 4.500V8h-3.500" />
    </>
  ),
  "skip-back-10": (
    <>
      <path d="M5.200 12.500a7 7 0 1 0 2.100-5" />
      <path d="M5 4.800V8.300h3.500" />
      <text x="12" y="15.600" textAnchor="middle" fontSize="7.600" fontWeight="800" fill="currentColor" stroke="none" style={{ fontFamily: "system-ui, sans-serif" }}>10</text>
    </>
  ),
  "skip-fwd-10": (
    <>
      <path d="M18.800 12.500a7 7 0 1 1-2.100-5" />
      <path d="M19 4.800V8.300h-3.500" />
      <text x="12" y="15.600" textAnchor="middle" fontSize="7.600" fontWeight="800" fill="currentColor" stroke="none" style={{ fontFamily: "system-ui, sans-serif" }}>10</text>
    </>
  ),
  user: (
    <>
      <circle cx="12" cy="8.500" r="3.800" />
      <path d="M4.500 20a7.500 7.500 0 0 1 15 0" />
    </>
  ),
};

export const EMOJI_ICON = {
  "⭐": "star", "🎬": "clapper", "📺": "tv", "🎯": "gift", "💬": "chat", "🗨️": "chat", "🔔": "bell", "🔍": "search",
  "🏠": "home", "🔥": "flame", "✨": "sparkle", "🛠️": "sliders", "🌐": "globe", "🔒": "lock", "📢": "megaphone",
  "📲": "phone", "👋": "sparkle", "🍿": "popcorn", "👥": "users", "🤖": "bot", "🔞": "shield",
};

const EMOJI_RE = new RegExp(`(${Object.keys(EMOJI_ICON).sort((a, b) => b.length - a.length).join("|")})`, "u");

export function Ico({ name, className = "w-5 h-5", title }) {
  const filled = FILLED.has(name);
  return (
    <svg
      viewBox="0 0 24 24"
      className={className}
      fill={filled ? "currentColor" : "none"}
      stroke="currentColor"
      strokeWidth={filled ? 2.2 : 2.1}
      strokeLinecap="round"
      strokeLinejoin="round"
      aria-hidden={title ? undefined : "true"}
      aria-label={title}
      role={title ? "img" : undefined}
    >
      {P[name] || P.sparkle}
    </svg>
  );
}

// Text with emoji -> text with cute icons (non-text children are returned untouched)
export function CuteText({ children }) {
  if (typeof children !== "string") return children;
  return children.split(EMOJI_RE).map((part, i) =>
    EMOJI_ICON[part] ? (
      <Ico key={i} name={EMOJI_ICON[part]} className="inline-block w-[1.1em] h-[1.1em] align-[-0.18em]" />
    ) : (
      <span key={i}>{part}</span>
    )
  );
}

// small helper: icon for an emoji (used by menus that store an emoji in their data)
export const emojiIcon = (emoji, className = "w-5 h-5") => (EMOJI_ICON[emoji] ? <Ico name={EMOJI_ICON[emoji]} className={className} /> : emoji);
