"use client";

// src/app/Novie.js : "Novie", the virtual help assistant (floating chat button, bottom right).
// The answers come from novieBrain.js (no AI service, no cost). Replies in English or Sinhala.
import { useEffect, useRef, useState } from "react";
import { createPortal } from "react-dom";
import { QUICK, reply } from "./novieBrain";

const SINHALA = /[\u0D80-\u0DFF]/;

const WELCOME = {
  from: "bot",
  en: "Hi, I'm **Novie** ✨ your CineLabz guide. Ask me to find a film, recommend something to watch, or help with requests, downloads, subtitles and playback.",
  si: "හායි, මම **Novie** ✨ ඔයාගේ CineLabz ගයිඩ්. Film එකක් හොයන්න, බලන්න යෝජනා කරන්න, request / download / subtitles / play වෙන්නේ නැති ප්‍රශ්න වලට උදව් කරන්න මට කියන්න.",
  chips: QUICK,
};

const bold = (text) =>
  String(text)
    .split("**")
    .map((p, i) => (i % 2 ? <b key={i} className="text-white">{p}</b> : <span key={i}>{p}</span>));

function Avatar({ size = "w-8 h-8", text = "text-sm" }) {
  return (
    <span className={`${size} rounded-full flex-shrink-0 flex items-center justify-center font-black ${text} text-white bg-gradient-to-br from-red-500 via-fuchsia-600 to-indigo-600 shadow-lg shadow-red-600/30`}>
      N
    </span>
  );
}

export default function Novie({ items = [], onOpenTitle, actions = {}, fallback }) {
  const [mounted, setMounted] = useState(false);
  const [open, setOpen] = useState(false);
  const [lang, setLang] = useState("en");
  const [msgs, setMsgs] = useState([]);
  const [input, setInput] = useState("");
  const [typing, setTyping] = useState(false);
  const [teaser, setTeaser] = useState(false);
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
    const b = setTimeout(() => setTeaser(false), 16000);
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
      setMsgs((m) => [...m, { from: "bot", ...reply(q, { items, lang: si ? "si" : lang }) }]);
      setTyping(false);
    }, 450 + Math.random() * 350);
  };

  const run = (id) => {
    actions[id]?.();
    setOpen(false);
  };

  if (!mounted) return null;
  return createPortal(
    <>
      {/* floating button */}
      <div className="fixed z-[85] right-4 sm:right-6 flex items-center gap-3" style={{ bottom: "calc(1rem + env(safe-area-inset-bottom))" }}>
        {teaser && !open && (
          <button
            onClick={toggle}
            className="hidden sm:block bg-neutral-900 border border-white/10 rounded-2xl rounded-br-md px-4 py-2.5 text-sm font-semibold shadow-2xl cursor-pointer"
            style={{ animation: "fadeIn .5s ease" }}
          >
            Need help? Ask <span className="text-red-400">Novie</span> 👋
          </button>
        )}
        <button
          onClick={toggle}
          aria-label={open ? "Close Novie" : "Ask Novie"}
          className="relative w-14 h-14 rounded-full cursor-pointer active:scale-95 transition-transform"
        >
          <span className="absolute -inset-1 rounded-full opacity-80 blur-[3px] animate-spin" style={{ background: "conic-gradient(from 0deg,#ef4444,#f97316,#a855f7,#ef4444)", animationDuration: "6s" }} />
          <span className="relative flex w-full h-full rounded-full bg-neutral-950 items-center justify-center text-white text-lg font-black">
            {open ? "✕" : <span>N<span className="text-yellow-300 text-xs align-top">✦</span></span>}
          </span>
        </button>
      </div>

      {/* chat panel */}
      {open && (
        <div
          className="fixed z-[90] inset-x-3 sm:inset-x-auto sm:right-6 sm:w-[24rem] flex flex-col rounded-3xl bg-neutral-950 border border-white/10 shadow-2xl shadow-black/80 overflow-hidden"
          style={{ bottom: "calc(5.25rem + env(safe-area-inset-bottom))", height: "min(34rem, calc(100dvh - 8rem))" }}
          role="dialog"
          aria-label="Novie, virtual assistant"
        >
          <div className="flex items-center gap-3 px-4 py-3 border-b border-white/10 bg-gradient-to-r from-red-600/20 via-fuchsia-600/10 to-transparent">
            <Avatar size="w-10 h-10" text="text-base" />
            <div className="min-w-0 flex-1">
              <p className="font-black leading-tight">Novie</p>
              <p className="text-[11px] text-gray-400 flex items-center gap-1.5">
                <span className="w-1.5 h-1.5 rounded-full bg-green-400 animate-pulse" /> Virtual assistant • online
              </p>
            </div>
            <div className="flex rounded-full bg-white/10 p-0.5 text-[11px] font-bold">
              {[["en", "EN"], ["si", "සිං"]].map(([k, l]) => (
                <button key={k} onClick={() => setLang(k)} className={`px-2.5 py-1 rounded-full cursor-pointer transition ${lang === k ? "bg-red-600 text-white" : "text-gray-300"}`}>
                  {l}
                </button>
              ))}
            </div>
          </div>

          <div ref={listRef} className="flex-1 overflow-y-auto px-4 py-4 space-y-4">
            {msgs.map((m, i) =>
              m.from === "user" ? (
                <div key={i} className="flex justify-end">
                  <div className="max-w-[85%] bg-red-600 rounded-2xl rounded-br-md px-3.5 py-2.5 text-sm whitespace-pre-wrap break-words">{m.en}</div>
                </div>
              ) : (
                <div key={i} className="flex gap-2 items-end">
                  <Avatar />
                  <div className="min-w-0 max-w-[88%] space-y-2">
                    <div className="bg-neutral-800 rounded-2xl rounded-bl-md px-3.5 py-2.5 text-sm text-gray-200 whitespace-pre-line break-words leading-relaxed">{bold(m[lang] ?? m.en)}</div>

                    {m.cards?.length > 0 && (
                      <div className="flex gap-2 overflow-x-auto pb-1" style={{ scrollbarWidth: "none" }}>
                        {m.cards.map((c) => (
                          <button
                            key={c.id}
                            onClick={() => {
                              onOpenTitle?.(c);
                              setOpen(false);
                            }}
                            className="flex-shrink-0 w-[5.5rem] text-left cursor-pointer group"
                          >
                            <div className="aspect-[2/3] rounded-xl overflow-hidden bg-neutral-700 border border-white/10 group-hover:border-red-600/60 transition">
                              <img src={c.poster || fallback} alt={c.title} loading="lazy" className="w-full h-full object-cover" onError={(e) => fallback && e.target.src !== fallback && (e.target.src = fallback)} />
                            </div>
                            <p className="text-[11px] font-semibold mt-1 line-clamp-2 leading-snug">{c.title}</p>
                          </button>
                        ))}
                      </div>
                    )}

                    {m.actions?.length > 0 && (
                      <div className="flex flex-wrap gap-2">
                        {m.actions.map((a) => (
                          <button key={a.id} onClick={() => run(a.id)} className="bg-red-600 hover:bg-red-700 text-white text-xs font-bold px-3.5 py-2 rounded-full cursor-pointer transition">
                            {a.label[lang] ?? a.label.en}
                          </button>
                        ))}
                      </div>
                    )}

                    {i === msgs.length - 1 && m.chips?.length > 0 && (
                      <div className="flex flex-wrap gap-1.5">
                        {m.chips.map((c, j) => (
                          <button key={j} onClick={() => send(c[lang] ?? c.en)} className="bg-white/10 hover:bg-white/20 border border-white/10 text-xs font-semibold px-3 py-1.5 rounded-full cursor-pointer transition">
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
              <div className="flex gap-2 items-end">
                <Avatar />
                <div className="bg-neutral-800 rounded-2xl rounded-bl-md px-4 py-3 flex gap-1">
                  {[0, 1, 2].map((d) => (
                    <span key={d} className="w-1.5 h-1.5 rounded-full bg-gray-400 animate-bounce" style={{ animationDelay: `${d * 0.15}s` }} />
                  ))}
                </div>
              </div>
            )}
          </div>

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
              placeholder={lang === "si" ? "Novie ගෙන් අහන්න…" : "Ask Novie…"}
              maxLength={200}
              className="flex-1 min-w-0 bg-white/10 rounded-full px-4 py-2.5 text-sm text-white placeholder-gray-500 focus:outline-none focus:ring-2 focus:ring-red-600/60"
            />
            <button type="submit" disabled={!input.trim() || typing} className="w-10 h-10 rounded-full bg-red-600 hover:bg-red-700 disabled:opacity-40 flex items-center justify-center cursor-pointer transition flex-shrink-0" aria-label="Send">
              <svg viewBox="0 0 24 24" className="w-5 h-5" fill="currentColor" aria-hidden="true"><path d="M2.01 21 23 12 2.01 3 2 10l15 2-15 2z" /></svg>
            </button>
          </form>
        </div>
      )}
    </>,
    document.body
  );
}
