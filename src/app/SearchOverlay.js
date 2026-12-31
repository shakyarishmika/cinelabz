"use client";

// src/app/SearchOverlay.js : the big search (press "/" or Ctrl/Cmd+K, or tap the search button).
// Live results for titles + actors, typo friendly, keyboard friendly, recent searches, browse chips.
import { useEffect, useMemo, useRef, useState } from "react";
import { createPortal } from "react-dom";
import { Ico } from "./Icons";
import NovieLogo from "./NovieLogo";
import AdultBadge from "./AdultBadge";
import { highlight, searchActors, searchTitles } from "./searchLogic";

const RECENT_KEY = "cl-recent-searches";
const BROWSE = ["Tamil", "Hindi", "Telugu", "Malayalam", "Korean", "English", "Action", "Sci-Fi", "Thriller", "Drama", "Crime", "Fantasy", "Series"];
const CUTE_FONT = "'Fredoka','Yaldevi','Noto Sans Sinhala','Nirmala UI',system-ui,sans-serif";

function Hl({ text, q }) {
  return highlight(text, q).map((p, i) =>
    p.hit ? (
      <mark key={i} className="bg-transparent text-red-400 font-black">
        {p.t}
      </mark>
    ) : (
      <span key={i}>{p.t}</span>
    )
  );
}

const sub = (m) =>
  [m.type === "series" ? "TV Series" : "Movie", m.year, m.language].filter(Boolean).join(" • ");

export default function SearchOverlay({ open, onClose, items = [], onOpenTitle, onOpenActor, onSeeAll, onRequest, fallback }) {
  const [mounted, setMounted] = useState(false);
  const [q, setQ] = useState("");
  const [active, setActive] = useState(0);
  const [recent, setRecent] = useState([]);
  const inputRef = useRef(null);
  const listRef = useRef(null);

  useEffect(() => setMounted(true), []);

  useEffect(() => {
    if (!open) return;
    setQ("");
    setActive(0);
    try {
      setRecent(JSON.parse(localStorage.getItem(RECENT_KEY) || "[]"));
    } catch {
      setRecent([]);
    }
    const t = setTimeout(() => inputRef.current?.focus(), 60);
    const prev = document.body.style.overflow;
    document.body.style.overflow = "hidden";
    return () => {
      clearTimeout(t);
      document.body.style.overflow = prev;
    };
  }, [open]);

  const query = q.trim();
  const titles = useMemo(() => searchTitles(items, query, 8), [items, query]);
  const actors = useMemo(() => searchActors(items, query, 4), [items, query]);
  const rows = useMemo(
    () => [...titles.map((t) => ({ kind: "title", t })), ...actors.map((a) => ({ kind: "actor", a })), ...(query ? [{ kind: "all" }] : [])],
    [titles, actors, query]
  );
  const popular = useMemo(() => [...items].sort((a, b) => (parseFloat(b.rating) || 0) - (parseFloat(a.rating) || 0)).slice(0, 6), [items]);

  useEffect(() => setActive(0), [query]);
  useEffect(() => {
    listRef.current?.querySelector('[data-active="true"]')?.scrollIntoView({ block: "nearest" });
  }, [active, rows.length]);

  const remember = (text) => {
    const t = String(text || "").trim();
    if (!t) return;
    const next = [t, ...recent.filter((x) => x.toLowerCase() !== t.toLowerCase())].slice(0, 6);
    setRecent(next);
    try {
      localStorage.setItem(RECENT_KEY, JSON.stringify(next));
    } catch {
      /* ignore */
    }
  };

  const choose = (row) => {
    if (!row) return;
    if (row.kind === "title") {
      remember(query || row.t.title);
      onOpenTitle?.(row.t);
    } else if (row.kind === "actor") {
      remember(row.a.name);
      onOpenActor?.(row.a.name);
    } else {
      remember(query);
      onSeeAll?.(query);
    }
    onClose();
  };

  const onKey = (e) => {
    if (e.key === "Escape") return onClose();
    if (e.key === "ArrowDown" && rows.length) {
      e.preventDefault();
      setActive((a) => (a + 1) % rows.length);
    } else if (e.key === "ArrowUp" && rows.length) {
      e.preventDefault();
      setActive((a) => (a - 1 + rows.length) % rows.length);
    } else if (e.key === "Enter") {
      e.preventDefault();
      if (rows.length) choose(rows[active]);
      else if (query) {
        remember(query);
        onSeeAll?.(query);
        onClose();
      }
    }
  };

  if (!mounted || !open) return null;

  let idx = -1;
  return createPortal(
    <div className="fixed inset-0 z-[150]" role="dialog" aria-modal="true" aria-label="Search" style={{ fontFamily: CUTE_FONT }}>
      <div onClick={onClose} className="absolute inset-0 bg-black/75 backdrop-blur-md" style={{ animation: "sr-fade .2s ease" }} />
      <div className="relative mx-auto mt-[5vh] sm:mt-[9vh] w-[min(48rem,calc(100%-1.25rem))] max-h-[88vh] sm:max-h-[82vh] flex flex-col" style={{ animation: "sr-in .35s cubic-bezier(.34,1.3,.64,1)" }}>
        <div className="absolute -inset-px rounded-[1.8rem] bg-gradient-to-r from-red-600 via-fuchsia-600 to-indigo-600 opacity-70 blur-[2px]" />
        <div className="relative flex flex-col min-h-0 rounded-[1.7rem] bg-neutral-950 overflow-hidden border border-white/10">
          {/* search box */}
          <div className="flex items-center gap-3 px-5 py-4 border-b border-white/10">
            <Ico name="search" className="w-6 h-6 text-red-400 flex-shrink-0" />
            <input
              ref={inputRef}
              value={q}
              onChange={(e) => setQ(e.target.value)}
              onKeyDown={onKey}
              placeholder="Search movies, series, actors…"
              autoComplete="off"
              spellCheck={false}
              enterKeyHint="search"
              className="flex-1 min-w-0 bg-transparent text-lg sm:text-xl font-medium placeholder-gray-500 text-white focus:outline-none"
            />
            {q && (
              <button onClick={() => { setQ(""); inputRef.current?.focus(); }} aria-label="Clear" className="w-8 h-8 rounded-full bg-white/10 hover:bg-white/20 flex items-center justify-center cursor-pointer transition">
                <Ico name="close" className="w-4 h-4" />
              </button>
            )}
            <button onClick={onClose} className="hidden sm:inline text-[11px] font-bold text-gray-400 border border-white/20 rounded-md px-2 py-1 hover:text-white cursor-pointer">ESC</button>
            <button onClick={onClose} aria-label="Close" className="sm:hidden w-8 h-8 rounded-full bg-white/10 flex items-center justify-center cursor-pointer">
              <Ico name="chevron-down" className="w-4 h-4" />
            </button>
          </div>

          <div ref={listRef} className="overflow-y-auto p-3 sm:p-4 space-y-5">
            {!query ? (
              <>
                {recent.length > 0 && (
                  <section>
                    <div className="flex items-center justify-between mb-2 px-1">
                      <p className="text-[11px] font-bold uppercase tracking-wider text-gray-500">Recent</p>
                      <button onClick={() => { setRecent([]); try { localStorage.removeItem(RECENT_KEY); } catch {} }} className="text-[11px] text-gray-500 hover:text-white cursor-pointer">Clear</button>
                    </div>
                    <div className="flex flex-wrap gap-2">
                      {recent.map((r) => (
                        <button key={r} onClick={() => setQ(r)} className="flex items-center gap-1.5 bg-white/5 hover:bg-white/10 border border-white/10 rounded-full pl-3 pr-3.5 py-1.5 text-sm cursor-pointer transition">
                          <Ico name="search" className="w-3.5 h-3.5 text-gray-400" /> {r}
                        </button>
                      ))}
                    </div>
                  </section>
                )}
                <section>
                  <p className="text-[11px] font-bold uppercase tracking-wider text-gray-500 mb-2 px-1">Browse</p>
                  <div className="flex flex-wrap gap-2">
                    {BROWSE.map((b) => (
                      <button key={b} onClick={() => setQ(b)} className="bg-gradient-to-br from-red-600/20 to-fuchsia-600/10 hover:from-red-600/40 border border-red-600/25 rounded-full px-4 py-1.5 text-sm font-semibold cursor-pointer transition active:scale-95">
                        {b}
                      </button>
                    ))}
                  </div>
                </section>
                {popular.length > 0 && (
                  <section>
                    <p className="text-[11px] font-bold uppercase tracking-wider text-gray-500 mb-2 px-1">Popular right now</p>
                    <div className="grid grid-cols-3 sm:grid-cols-6 gap-3">
                      {popular.map((m, i) => (
                        <button key={m.id} onClick={() => { onOpenTitle?.(m); onClose(); }} className="group text-left cursor-pointer" style={{ animation: `sr-rise .35s ease ${i * 45}ms both` }}>
                          <div className="aspect-[2/3] rounded-xl overflow-hidden bg-neutral-800 border border-white/10 group-hover:border-red-600/60 group-hover:-translate-y-1 transition">
                            <img src={m.poster || fallback} alt={m.title} loading="lazy" className="w-full h-full object-cover" onError={(e) => fallback && e.target.src !== fallback && (e.target.src = fallback)} />
                          </div>
                          <p className="mt-1.5 text-[11px] font-semibold line-clamp-2 leading-snug">{m.title}</p>
                        </button>
                      ))}
                    </div>
                  </section>
                )}
              </>
            ) : rows.length === 0 ? (
              <div className="py-10 text-center space-y-3">
                <div className="flex justify-center"><NovieLogo size={64} mood="think" /></div>
                <p className="font-bold">No match for “{query}”</p>
                <p className="text-sm text-gray-400">Try another spelling, or ask for it, we'll try to add it.</p>
                <div className="flex justify-center gap-2 pt-1">
                  <button onClick={() => { onRequest?.(); onClose(); }} className="bg-red-600 hover:bg-red-700 text-white px-5 py-2.5 rounded-full text-sm font-bold cursor-pointer transition">Request this title</button>
                  <button onClick={() => setQ("")} className="bg-white/10 hover:bg-white/20 px-5 py-2.5 rounded-full text-sm font-semibold cursor-pointer transition">Clear</button>
                </div>
              </div>
            ) : (
              <>
                {titles.length > 0 && (
                  <section>
                    <p className="text-[11px] font-bold uppercase tracking-wider text-gray-500 mb-2 px-1">Titles</p>
                    <div className="space-y-1">
                      {titles.map((t) => {
                        idx += 1;
                        const i = idx;
                        return (
                          <button
                            key={t.id}
                            data-active={active === i}
                            onMouseEnter={() => setActive(i)}
                            onClick={() => choose(rows[i])}
                            className={`w-full flex items-center gap-3 p-2.5 rounded-2xl text-left cursor-pointer transition ${active === i ? "bg-red-600/15 ring-1 ring-red-600/50" : "hover:bg-white/5"}`}
                            style={{ animation: `sr-rise .3s ease ${i * 30}ms both` }}
                          >
                            <img src={t.poster || fallback} alt="" loading="lazy" className="w-11 h-16 rounded-lg object-cover bg-neutral-800 flex-shrink-0 ring-1 ring-white/10" onError={(e) => fallback && e.target.src !== fallback && (e.target.src = fallback)} />
                            <div className="min-w-0 flex-1">
                              <p className="font-bold truncate">
                                <Hl text={t.title} q={query} /> {t.adult && <AdultBadge size="xs" className="ml-1 align-middle" />}
                              </p>
                              <p className="text-xs text-gray-400 truncate flex items-center gap-1.5">
                                {t.rating && (
                                  <span className="inline-flex items-center gap-0.5 text-yellow-400 font-bold">
                                    <Ico name="star" className="w-3 h-3" /> {t.rating}
                                  </span>
                                )}
                                <span className="truncate">{sub(t)}</span>
                              </p>
                            </div>
                            <Ico name="chevron-right" className="w-5 h-5 text-gray-500 flex-shrink-0" />
                          </button>
                        );
                      })}
                    </div>
                  </section>
                )}
                {actors.length > 0 && (
                  <section>
                    <p className="text-[11px] font-bold uppercase tracking-wider text-gray-500 mb-2 px-1">Actors</p>
                    <div className="space-y-1">
                      {actors.map((a) => {
                        idx += 1;
                        const i = idx;
                        return (
                          <button
                            key={a.name}
                            data-active={active === i}
                            onMouseEnter={() => setActive(i)}
                            onClick={() => choose(rows[i])}
                            className={`w-full flex items-center gap-3 p-2.5 rounded-2xl text-left cursor-pointer transition ${active === i ? "bg-red-600/15 ring-1 ring-red-600/50" : "hover:bg-white/5"}`}
                          >
                            <span className="w-11 h-11 rounded-full overflow-hidden bg-red-600 flex items-center justify-center font-bold flex-shrink-0 ring-2 ring-red-600/40">
                              {a.image ? <img src={a.image} alt="" className="w-full h-full object-cover" /> : a.name.charAt(0)}
                            </span>
                            <span className="min-w-0 flex-1">
                              <span className="block font-bold truncate"><Hl text={a.name} q={query} /></span>
                              <span className="block text-xs text-gray-400">{a.count} film{a.count === 1 ? "" : "s"} on CineLabz</span>
                            </span>
                            <Ico name="chevron-right" className="w-5 h-5 text-gray-500 flex-shrink-0" />
                          </button>
                        );
                      })}
                    </div>
                  </section>
                )}
                {(() => {
                  idx += 1;
                  const i = idx;
                  return (
                    <button
                      data-active={active === i}
                      onMouseEnter={() => setActive(i)}
                      onClick={() => choose(rows[i])}
                      className={`w-full flex items-center gap-3 p-3 rounded-2xl text-left cursor-pointer transition border border-dashed ${active === i ? "bg-red-600/15 border-red-600/60" : "border-white/15 hover:bg-white/5"}`}
                    >
                      <Ico name="search" className="w-5 h-5 text-red-400" />
                      <span className="flex-1 font-semibold">See all results for “{query}”</span>
                      <span className="text-[11px] text-gray-500 border border-white/15 rounded px-1.5 py-0.5">↵</span>
                    </button>
                  );
                })()}
              </>
            )}
          </div>

          <div className="hidden sm:flex items-center gap-4 px-5 py-2.5 border-t border-white/10 text-[11px] text-gray-500">
            <span><kbd className="border border-white/15 rounded px-1.5">↑</kbd> <kbd className="border border-white/15 rounded px-1.5">↓</kbd> move</span>
            <span><kbd className="border border-white/15 rounded px-1.5">↵</kbd> open</span>
            <span><kbd className="border border-white/15 rounded px-1.5">esc</kbd> close</span>
            <span className="ml-auto">Tip: press <kbd className="border border-white/15 rounded px-1.5">/</kbd> anywhere to search</span>
          </div>
        </div>
      </div>
    </div>,
    document.body
  );
}
