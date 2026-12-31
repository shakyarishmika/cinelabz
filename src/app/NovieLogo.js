// src/app/NovieLogo.js : Novie's face (a cute round robot). Blinks, bobs and wiggles its antenna.
//   <NovieLogo size={48} mood="idle|think|happy" />
// NOVIE_CSS holds the animations (page.js puts it in the global style).
import { useId } from "react";

export const NOVIE_CSS = `
@keyframes nv-bob{0%,100%{transform:translateY(0)}50%{transform:translateY(-2.5px)}}
@keyframes nv-blink{0%,90%,100%{transform:scaleY(1)}93%,97%{transform:scaleY(.1)}}
@keyframes nv-ant{0%,100%{transform:rotate(-7deg)}50%{transform:rotate(7deg)}}
@keyframes nv-glow{0%,100%{opacity:.55;transform:scale(1)}50%{opacity:1;transform:scale(1.35)}}
@keyframes nv-look{0%,100%{transform:translateX(-1.4px)}50%{transform:translateX(1.4px)}}
@keyframes nv-ring{0%{box-shadow:0 0 0 0 rgba(239,68,68,.55)}100%{box-shadow:0 0 0 16px rgba(239,68,68,0)}}
@keyframes nv-open{from{opacity:0;transform:translateY(14px) scale(.86)}to{opacity:1;transform:none}}
@keyframes nv-pop{from{opacity:0;transform:translateY(10px) scale(.92)}to{opacity:1;transform:none}}
@keyframes nv-sparkle{0%,100%{opacity:.15;transform:scale(.6) rotate(0)}50%{opacity:1;transform:scale(1) rotate(25deg)}}
@keyframes nv-shimmer{0%{background-position:0% 50%}100%{background-position:200% 50%}}
@keyframes nv-wiggle{0%,100%{transform:rotate(0)}25%{transform:rotate(-9deg)}75%{transform:rotate(9deg)}}
.nv-bob{animation:nv-bob 3.2s ease-in-out infinite}
.nv-eye{transform-box:fill-box;transform-origin:center;animation:nv-blink 4.6s infinite}
.nv-eye2{animation-delay:.04s}
.nv-ant{transform-box:fill-box;transform-origin:50% 100%;animation:nv-ant 2.4s ease-in-out infinite}
.nv-tip{transform-box:fill-box;transform-origin:center;animation:nv-glow 1.8s ease-in-out infinite}
.nv-look{animation:nv-look 1.1s ease-in-out infinite}
.nv-fab:hover .nv-face{animation:nv-wiggle .6s ease-in-out}
`;

export default function NovieLogo({ size = 40, mood = "idle", className = "" }) {
  const id = useId().replace(/:/g, "");
  const think = mood === "think";
  const happy = mood === "happy";
  return (
    <svg
      viewBox="0 0 64 64"
      width={size}
      height={size}
      className={`nv-bob nv-face ${className}`}
      role="img"
      aria-label="Novie"
      style={{ overflow: "visible" }}
    >
      <defs>
        <linearGradient id={`g${id}`} x1="0" y1="0" x2="1" y2="1">
          <stop offset="0" stopColor="#ff5a5a" />
          <stop offset=".55" stopColor="#d946ef" />
          <stop offset="1" stopColor="#6366f1" />
        </linearGradient>
        <radialGradient id={`t${id}`}>
          <stop offset="0" stopColor="#fff7ae" />
          <stop offset="1" stopColor="#fbbf24" />
        </radialGradient>
      </defs>
      {/* antenna */}
      <g className="nv-ant">
        <path d="M32 13V6.500" stroke={`url(#g${id})`} strokeWidth="2.600" strokeLinecap="round" />
        <circle className="nv-tip" cx="32" cy="5" r="3" fill={`url(#t${id})`} />
      </g>
      {/* ears */}
      <circle cx="6.500" cy="33" r="4.200" fill={`url(#g${id})`} />
      <circle cx="57.500" cy="33" r="4.200" fill={`url(#g${id})`} />
      {/* head */}
      <rect x="8" y="12" width="48" height="42" rx="19" fill={`url(#g${id})`} />
      <rect x="9.500" y="13.500" width="45" height="39" rx="17.500" fill="none" stroke="#fff" strokeOpacity=".28" strokeWidth="1.400" />
      {/* face */}
      <rect x="13.500" y="19" width="37" height="27.500" rx="13.500" fill="#14121f" />
      {/* cheeks */}
      <ellipse cx="18.500" cy="38.500" rx="3.200" ry="2.100" fill="#ff7aa8" opacity=".7" />
      <ellipse cx="45.500" cy="38.500" rx="3.200" ry="2.100" fill="#ff7aa8" opacity=".7" />
      {/* eyes */}
      <g className={think ? "nv-look" : ""}>
        {happy ? (
          <>
            <path d="M20 33.500q4-5.500 8 0M36 33.500q4-5.500 8 0" fill="none" stroke="#fff" strokeWidth="2.800" strokeLinecap="round" />
          </>
        ) : (
          <>
            <g className="nv-eye">
              <ellipse cx="24" cy="32" rx="4.800" ry="5.600" fill="#fff" />
              <circle cx={think ? 25.500 : 24.800} cy="32.800" r="2.600" fill="#1a1530" />
              <circle cx="26" cy="30.600" r="1.200" fill="#fff" />
            </g>
            <g className="nv-eye nv-eye2">
              <ellipse cx="40" cy="32" rx="4.800" ry="5.600" fill="#fff" />
              <circle cx={think ? 41.500 : 40.800} cy="32.800" r="2.600" fill="#1a1530" />
              <circle cx="42" cy="30.600" r="1.200" fill="#fff" />
            </g>
          </>
        )}
      </g>
      {/* mouth */}
      {think ? (
        <circle cx="32" cy="41.200" r="2" fill="#fff" opacity=".9" />
      ) : (
        <path d={happy ? "M25 39q7 8 14 0z" : "M26.500 40q5.500 4.800 11 0"} fill={happy ? "#fff" : "none"} stroke="#fff" strokeWidth="2.200" strokeLinecap="round" strokeLinejoin="round" />
      )}
    </svg>
  );
}
