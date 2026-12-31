"use client";

// src/app/Novie.js : "Novie", the virtual help assistant (floating chat button, bottom right).
// The answers come from novieBrain.js (no AI service, no cost). Replies in English or Sinhala.
// The animations live in NOVIE_CSS (NovieLogo.js) which page.js adds to the global style.
import { useEffect, useRef, useState } from "react";
import { createPortal } from "react-dom";
import { QUICK, reply } from "./novieBrain";
import NovieLogo from "./NovieLogo";
import { CuteText, Ico } from "./Icons";

const SINHALA = /[\u0D80-\u0DFF]/;
const CUTE_FONT = "'Fredoka','Yaldevi','Noto Sans Sinhala','Nirmala UI',system-ui,sans-serif";
const POP = "nv-pop .38s cubic-bezier(.34,1.56,.64,1) both";

const WELCOME = {
  from: "bot",
  en: "Hi, I'm **Novie** ✨ your CineLabz guide. Ask me to find a film, recommend something to watch, or help with requests, downloads, subtitles and playback.",
  si: "හායි, මම **Novie** ✨ ඔයාගේ CineLabz ගයිඩ්. Film එකක් හොයන්න, බලන්න යෝජනා කරන්න, request / download / subtitles / play වෙන්නේ නැති ප්‍රශ්න වලට උදව් කරන්න මට කියන්න.",
  chips: QUICK,
};

const bold = (text) =>
  String(text)
    .split("**")
    .map((p, i) =>
      i % 2 ? (
        <b key={i} className="text-white font-semibold">
          <CuteText>{p}</CuteText>
        </b>
      ) : (
        <span key={i}>
          <CuteText>{p}</CuteText>
        </span>
      )
    );

const Sparkle = ({ className, delay = 0 }) => (
  <span className={`absolute text-yellow-300 pointer-events-none ${className}`} style={{ animation: `nv-sparkle 2.4s ease-in-out ${delay}s infinite` }}>
    <Ico name="sparkle" className="w-full h-full" />
  </span>
);

export default function Novie({ items = [], onOpenTitle, actions = {}, fallback }) {
  const [mounted, setMounted] = useState(false);
  const [open, setOpen] = useState(false);
  const [lang, setLang] = useState("en");
  const [msgs, setMsgs] = useState([]);
  const [input, setInput] = useState("");
  const [typing, setTyping] = useState(false);
  const [teaser, setTeaser] = useState(false);
  const [happy, setHappy] = useState(false);
  const listRef = useRef(null);
  const timer = useRef(null);

  useEffect(() => {
    setMounted(true);
    return () => clearTimeout(timer.current);
  }, []);

  // a small "Need help?" bubble, once per browser
  useEffect(() => {
    let seen = false;
    try {
      seen = localStorage.getItem("novie-seen") === "1";
    } catch {
      /* ignore */
    }
    if (seen) return;
    const a = setTimeout(() => setTeaser(true), 6000);
    const b = setTimeout(() => setTeaser(false), 17000);
    return () => {
      clearTimeout(a);
      clearTimeout(b);
    };
  }, []);

  useEffect(() => {
    const el = listRef.current;
    if (el) el.scrollTop = el.scrollHeight;
  }, [msgs, typing, open]);

  const toggle = () => {
    setTeaser(false);
    try {
      localStorage.setItem("novie-seen", "1");
    } catch {
      /* ignore */
    }
    setOpen((o) => !o);
    setMsgs((m) => (m.length ? m : [WELCOME]));
  };

  const send = (text) => {
    const q = String(text || "").trim();
    if (!q || typing) return;
    const si = SINHALA.test(q);
    if (si) setLang("si");
    setMsgs((m) => [...m, { from: "user", en: q, si: q }]);
    setInput("");
    setTyping(true);
    clearTimeout(timer.current);
    timer.current = setTimeout(() => {
      const r = reply(q, { items, lang: si ? "si" : lang });
      setMsgs((m) => [...m, { from: "bot", ...r }]);
      setTyping(false);
      if (r.intent === "thanks" || r.intent === "greet") {
        setHappy(true);
        setTimeout(() => setHappy(false), 2200);
      }
    }, 500 + Math.random() * 400);
  };

  const run = (id) => {
    actions[id]?.();
    setOpen(false);
  };

  if (!mounted) return null;
  const mood = typing ? "think" : happy ? "happy" : "idle";
  const fresh = msgs.length === 1 && !typing;

  return createPortal(
    <>
      {/* ------------ floating button ------------ */}
      <div className="fixed z-[85] right-4 sm:right-6 flex items-center gap-3" style={{ bottom: "calc(1rem + env(safe-area-inset-bottom))", fontFamily: CUTE_FONT }}>
        {teaser && !open && (
          <button
            onClick={toggle}
            className="hidden sm:flex items-center gap-2 bg-neutral-900 border border-white/10 rounded-2xl rounded-br-md pl-4 pr-3 py-2.5 text-sm font-semibold shadow-2xl cursor-pointer"
            style={{ animation: POP }}
          >
            Need help? Ask <span className="text-red-400">Novie</span>
            <Ico name="sparkle" className="w-4 h-4 text-yellow-300" />
          </button>
        )}
        <button
          onClick={toggle}
          aria-label={open ? "Close Novie" : "Ask Novie"}
          className="nv-fab relative w-16 h-16 rounded-full cursor-pointer active:scale-90 hover:scale-105 transition-transform duration-200"
          style={{ animation: open ? "none" : "nv-ring 2.6s ease-out infinite" }}
        >
          <span className="absolute inset-0 rounded-full bg-gradient-to-br from-neutral-800 to-neutral-950 border border-white/15 shadow-2xl" />
          <span className="absolute inset-0 flex items-center justify-center">
            {open ? <Ico name="chevron-down" className="w-7 h-7 text-white" /> : <NovieLogo size={46} mood={mood} />}
          </span>
          {teaser && !open && <span className="absolute -top-0.5 -right-0.5 w-4 h-4 rounded-full bg-red-500 border-2 border-neutral-950 animate-ping" />}
        </button>
      </div>

      {/* ------------ chat panel ------------ */}
      {open && (
        <div
          className="fixed z-[90] inset-x-3 sm:inset-x-auto sm:right-6 sm:w-[24.5rem] flex flex-col rounded-[1.75rem] bg-neutral-950 border border-white/10 shadow-2xl shadow-black/80 overflow-hidden"
          style={{ bottom: "calc(5.75rem + env(safe-area-inset-bottom))", height: "min(35rem, calc(100dvh - 8.5rem))", animation: "nv-open .4s cubic-bezier(.34,1.4,.64,1) both", transformOrigin: "bottom right", fontFamily: CUTE_FONT }}
          role="dialog"
          aria-label="Novie, virtual assistant"
        >
          {/* header */}
          <div
            className="relative flex items-center gap-3 px-4 py-3.5 border-b border-white/10 overflow-hidden"
            style={{ background: "linear-gradient(110deg,rgba(239,68,68,.28),rgba(217,70,239,.2),rgba(99,102,241,.28),rgba(239,68,68,.28))", backgroundSize: "200% 100%", animation: "nv-shimmer 7s linear infinite" }}
          >
            <Sparkle className="w-3 h-3 top-2 left-16" delay={0} />
            <Sparkle className="w-2.5 h-2.5 bottom-2 left-1/2" delay={0.8} />
            <Sparkle className="w-3.5 h-3.5 top-3 right-24" delay={1.5} />
            <div className="relative w-12 h-12 rounded-2xl bg-neutral-950/70 border border-white/15 flex items-center justify-center flex-shrink-0">
              <NovieLogo size={38} mood={mood} />
            </div>
            <div className="relative min-w-0 flex-1">
              <p className="font-bold text-lg leading-tight">Novie</p>
              <p className="text-[11px] text-gray-200/80 flex items-center gap-1.5">
                <span className="w-2 h-2 rounded-full bg-green-400 animate-pulse" /> Your CineLabz guide • online
              </p>
            </div>
            <div className="relative flex rounded-full bg-black/40 p-0.5 text-[11px] font-bold">
              {[["en", "EN"], ["si", "සිං"]].map(([k, l]) => (
                <button key={k} onClick={() => setLang(k)} className={`px-2.5 py-1 rounded-full cursor-pointer transition ${lang === k ? "bg-white text-neutral-900" : "text-gray-200"}`}>
                  {l}
                </button>
              ))}
            </div>
          </div>

          {/* messages */}
          <div ref={listRef} className="flex-1 overflow-y-auto px-4 py-4 space-y-4">
            {fresh && (
              <div className="flex flex-col items-center text-center pt-2 pb-1" style={{ animation: POP }}>
                <div className="relative">
                  <Sparkle className="w-4 h-4 -top-1 -left-4" delay={0} />
                  <Sparkle className="w-3 h-3 top-2 -right-5" delay={1} />
                  <NovieLogo size={78} mood="happy" />
                </div>
                <p className="mt-2 text-xl font-bold">
                  Hi! I'm <span className="text-red-400">Novie</span>
                </p>
              </div>
            )}

            {msgs.map((m, i) =>
              m.from === "user" ? (
                <div key={i} className="flex justify-end" style={{ animation: POP }}>
                  <div className="max-w-[85%] rounded-[1.25rem] rounded-br-md px-4 py-2.5 text-[15px] whitespace-pre-wrap break-words text-white shadow-lg shadow-red-600/20 bg-gradient-to-br from-red-500 to-fuchsia-600">{m.en}</div>
                </div>
              ) : (
                <div key={i} className="flex gap-2 items-end" style={{ animation: POP }}>
                  <NovieLogo size={30} className="flex-shrink-0 !animate-none" />
                  <div className="min-w-0 max-w-[88%] space-y-2">
                    <div className="bg-neutral-800/90 rounded-[1.25rem] rounded-bl-md px-4 py-2.5 text-[15px] text-gray-200 whitespace-pre-line break-words leading-relaxed">{bold(m[lang] ?? m.en)}</div>

                    {m.cards?.length > 0 && (
                      <div className="flex gap-2.5 overflow-x-auto pb-1" style={{ scrollbarWidth: "none" }}>
                        {m.cards.map((c, j) => (
                          <button
                            key={c.id}
                            onClick={() => {
                              onOpenTitle?.(c);
                              setOpen(false);
                            }}
                            className="flex-shrink-0 w-[5.75rem] text-left cursor-pointer group"
                            style={{ animation: `nv-pop .4s cubic-bezier(.34,1.56,.64,1) ${j * 70}ms both` }}
                          >
                            <div className="aspect-[2/3] rounded-2xl overflow-hidden bg-neutral-700 border border-white/10 group-hover:border-red-500 group-hover:-translate-y-1 transition duration-200">
                              <img src={c.poster || fallback} alt={c.title} loading="lazy" className="w-full h-full object-cover" onError={(e) => fallback && e.target.src !== fallback && (e.target.src = fallback)} />
                            </div>
                            <p className="text-[11px] font-medium mt-1 line-clamp-2 leading-snug">{c.title}</p>
                          </button>
                        ))}
                      </div>
                    )}

                    {m.actions?.length > 0 && (
                      <div className="flex flex-wrap gap-2">
                        {m.actions.map((a, j) => (
                          <button
                            key={a.id}
                            onClick={() => run(a.id)}
                            className="bg-gradient-to-r from-red-500 to-fuchsia-600 hover:brightness-110 active:scale-95 text-white text-xs font-bold px-4 py-2 rounded-full cursor-pointer transition shadow-lg shadow-red-600/25"
                            style={{ animation: `nv-pop .4s cubic-bezier(.34,1.56,.64,1) ${j * 80}ms both` }}
                          >
                            {a.label[lang] ?? a.label.en}
                          </button>
                        ))}
                      </div>
                    )}

                    {i === msgs.length - 1 && m.chips?.length > 0 && (
                      <div className="flex flex-wrap gap-1.5">
                        {m.chips.map((c, j) => (
                          <button
                            key={j}
                            onClick={() => send(c[lang] ?? c.en)}
                            className="bg-white/10 hover:bg-white/20 active:scale-95 border border-white/10 text-[13px] font-medium px-3.5 py-1.5 rounded-full cursor-pointer transition"
                            style={{ animation: `nv-pop .4s cubic-bezier(.34,1.56,.64,1) ${150 + j * 70}ms both` }}
                          >
                            {c[lang] ?? c.en}
                          </button>
                        ))}
                      </div>
                    )}
                  </div>
                </div>
              )
            )}

            {typing && (
              <div className="flex gap-2 items-end" style={{ animation: POP }}>
                <NovieLogo size={30} mood="think" className="flex-shrink-0 !animate-none" />
                <div className="bg-neutral-800/90 rounded-[1.25rem] rounded-bl-md px-4 py-3.5 flex gap-1.5">
                  {[0, 1, 2].map((d) => (
                    <span key={d} className="w-2 h-2 rounded-full bg-gradient-to-br from-red-400 to-fuchsia-500 animate-bounce" style={{ animationDelay: `${d * 0.14}s` }} />
                  ))}
                </div>
              </div>
            )}
          </div>

          {/* input */}
          <form
            onSubmit={(e) => {
              e.preventDefault();
              send(input);
            }}
            className="flex gap-2 p-3 border-t border-white/10 bg-black/30"
          >
            <input
              value={input}
              onChange={(e) => setInput(e.target.value)}
              placeholder={lang === "si" ? "Novie ගෙන් අහන්න…" : "Ask Novie anything…"}
              maxLength={200}
              className="flex-1 min-w-0 bg-white/10 rounded-full px-4 py-2.5 text-[15px] text-white placeholder-gray-500 focus:outline-none focus:ring-2 focus:ring-fuchsia-500/60 transition"
            />
            <button
              type="submit"
              disabled={!input.trim() || typing}
              className="group w-11 h-11 rounded-full bg-gradient-to-br from-red-500 to-fuchsia-600 disabled:opacity-40 flex items-center justify-center cursor-pointer active:scale-90 hover:brightness-110 transition flex-shrink-0 shadow-lg shadow-red-600/30"
              aria-label="Send"
            >
              <Ico name="send" className="w-5 h-5 text-white group-hover:translate-x-0.5 group-hover:-translate-y-0.5 transition-transform" />
            </button>
          </form>
        </div>
      )}
    </>,
    document.body
  );
}
