"use client";

// src/app/ContinueWatching.js : "Continue watching" row with progress bars (home page)
import { useRef } from "react";

const clock = (sec) => {
  const s = Math.max(0, Math.floor(sec));
  const h = Math.floor(s / 3600);
  const m = Math.floor((s % 3600) / 60);
  return h ? `${h}h ${m}m` : `${m}m`;
};

// entries = [{ item, c: { t, d, season, episode } }]
export default function ContinueWatching({ entries, onResume, fallback }) {
  const rowRef = useRef(null);
  if (!entries?.length) return null;
  return (
    <section className="space-y-4">
      <div className="flex items-center gap-3">
        <span className="w-1.5 h-7 rounded-full bg-gradient-to-b from-red-500 to-red-800" />
        <div>
          <h2 className="text-xl sm:text-2xl font-black tracking-tight">Continue watching</h2>
          <p className="text-xs text-gray-500">Pick up where you stopped</p>
        </div>
      </div>
      <div ref={rowRef} className="flex gap-4 overflow-x-auto snap-x snap-mandatory pb-3 -mx-6 px-6 sm:mx-0 sm:px-0" style={{ scrollbarWidth: "none" }}>
        {entries.map(({ item, c }) => {
          const pct = Math.min(100, Math.max(2, (c.t / c.d) * 100));
          return (
            <button key={item.id} onClick={() => onResume(item, c)} className="snap-start flex-shrink-0 w-64 sm:w-72 text-left group cursor-pointer">
              <div className="relative aspect-video rounded-2xl overflow-hidden bg-neutral-800 border border-white/10 group-hover:border-red-600/60 transition shadow-lg">
                <img
                  src={item.backdrop || item.poster || fallback}
                  alt={item.title}
                  loading="lazy"
                  className="w-full h-full object-cover group-hover:scale-105 transition-transform duration-500"
                  onError={(e) => fallback && e.target.src !== fallback && (e.target.src = fallback)}
                />
                <div className="absolute inset-0 bg-gradient-to-t from-black/90 via-black/20 to-transparent" />
                <span className="absolute inset-0 flex items-center justify-center">
                  <span className="w-12 h-12 rounded-full bg-red-600/90 flex items-center justify-center shadow-xl shadow-red-600/40 scale-90 group-hover:scale-100 transition">
                    <svg viewBox="0 0 24 24" className="w-6 h-6 ml-0.5" fill="currentColor"><path d="M8 5v14l11-7z" /></svg>
                  </span>
                </span>
                {c.season && <span className="absolute top-2 left-2 bg-black/70 text-[10px] font-black px-2 py-0.5 rounded-full">S{c.season} · E{c.episode}</span>}
                <span className="absolute bottom-3 right-3 text-[11px] font-semibold text-gray-200">{clock(c.d - c.t)} left</span>
                <div className="absolute bottom-0 inset-x-0 h-1.5 bg-white/20">
                  <div className="h-full bg-gradient-to-r from-red-700 to-red-500" style={{ width: `${pct}%` }} />
                </div>
              </div>
              <p className="mt-2 text-sm font-semibold truncate group-hover:text-red-500 transition">{item.title}</p>
            </button>
          );
        })}
      </div>
    </section>
  );
}
