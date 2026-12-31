"use client";

// src/app/RequestPage.js : Request a movie / TV series. Search comes from TMDB (poster, year, rating),
// shows if the title is already on CineLabz, blocks duplicate requests and tracks each request's status.
import { CuteText, Ico } from "./Icons";
import { useEffect, useRef, useState } from "react";
import { addDoc, collection, onSnapshot, query, serverTimestamp, where } from "firebase/firestore";
import { db } from "./firebase";
import TelegramLogo from "./TelegramLogo";
import { LANG_NAME, TMDB_IMG, tmdbSearch, tmdbTrending } from "./tmdb";

const LANGS = ["English", "Tamil", "Hindi", "Telugu", "Malayalam", "Kannada", "Korean", "Other"];

const STATUS_STYLES = {
  pending: "bg-yellow-500/15 text-yellow-400 border-yellow-500/30",
  approved: "bg-blue-500/15 text-blue-400 border-blue-500/30",
  added: "bg-green-500/15 text-green-400 border-green-500/30",
  rejected: "bg-red-500/15 text-red-400 border-red-500/30",
};
const STEPS = [
  ["pending", "Sent"],
  ["approved", "Approved"],
  ["added", "Added"],
];

const inputCls =
  "w-full bg-black/40 border border-white/10 rounded-xl px-4 py-3 text-sm text-white placeholder-gray-500 focus:outline-none focus:border-red-600/70 focus:ring-1 focus:ring-red-600/40 transition";

const poster = (p, w = "w185") => (p ? `${TMDB_IMG}/${w}${p}` : "");

function Stepper({ status }) {
  if (status === "rejected")
    return <span className="text-[11px] font-bold uppercase tracking-wider px-2.5 py-1 rounded-full border bg-red-500/15 text-red-400 border-red-500/30">Rejected</span>;
  const at = Math.max(0, STEPS.findIndex(([k]) => k === (status || "pending")));
  return (
    <div className="flex items-center gap-1.5" aria-label={`Status: ${status || "pending"}`}>
      {STEPS.map(([k, label], i) => (
        <div key={k} className="flex items-center gap-1.5">
          <span className={`flex items-center gap-1 text-[10px] font-bold uppercase tracking-wider ${i <= at ? (k === "added" ? "text-green-400" : "text-red-400") : "text-gray-600"}`}>
            <span className={`w-2 h-2 rounded-full ${i <= at ? (k === "added" ? "bg-green-400" : "bg-red-500") : "bg-white/15"}`} />
            {label}
          </span>
          {i < STEPS.length - 1 && <span className={`w-4 h-px ${i < at ? "bg-red-500" : "bg-white/15"}`} />}
        </div>
      ))}
    </div>
  );
}

// tg = { username, name } when the user's Telegram is connected, else null
// movies = every title on the site (to say "already on CineLabz"); onOpenTitle(item) opens it
export default function RequestPage({ user, authLoading, onSignIn, onBack, tg, onConnectTelegram, movies = [], onOpenTitle }) {
  const [type, setType] = useState("movie"); // movie | series
  const [term, setTerm] = useState("");
  const [results, setResults] = useState([]);
  const [trending, setTrending] = useState([]);
  const [searching, setSearching] = useState(false);
  const [searchErr, setSearchErr] = useState("");
  const [selected, setSelected] = useState(null);
  const [manual, setManual] = useState(false);
  const [mTitle, setMTitle] = useState("");
  const [mYear, setMYear] = useState("");
  const [language, setLanguage] = useState("English");
  const [note, setNote] = useState("");
  const [submitting, setSubmitting] = useState(false);
  const [message, setMessage] = useState(null); // { ok, text }
  const [mine, setMine] = useState([]);
  const trendCache = useRef({});
  const formRef = useRef(null);
  const kind = type === "series" ? "tv" : "movie";

  // my requests (live)
  useEffect(() => {
    if (!user || !db) {
      setMine([]);
      return;
    }
    const q = query(collection(db, "requests"), where("uid", "==", user.uid));
    return onSnapshot(
      q,
      (snap) => {
        const rows = snap.docs.map((d) => ({ id: d.id, ...d.data() }));
        rows.sort((a, b) => (b.createdAt?.seconds ?? 1e12) - (a.createdAt?.seconds ?? 1e12));
        setMine(rows);
      },
      (err) => console.error("Requests listener error:", err)
    );
  }, [user]);

  // TMDB search (waits 350 ms after you stop typing)
  useEffect(() => {
    const q = term.trim();
    if (q.length < 2) {
      setResults([]);
      setSearching(false);
      return;
    }
    const ctrl = new AbortController();
    setSearching(true);
    setSearchErr("");
    const t = setTimeout(() => {
      tmdbSearch(kind, q, ctrl.signal)
        .then(setResults)
        .catch((e) => e.name !== "AbortError" && setSearchErr("Couldn't reach TMDB. Try again, or request by name."))
        .finally(() => setSearching(false));
    }, 350);
    return () => {
      clearTimeout(t);
      ctrl.abort();
    };
  }, [term, kind]);

  // "Trending on TMDB this week" while the box is empty
  useEffect(() => {
    if (trendCache.current[kind]) return setTrending(trendCache.current[kind]);
    let alive = true;
    tmdbTrending(kind)
      .then((list) => {
        trendCache.current[kind] = list;
        if (alive) setTrending(list);
      })
      .catch(() => alive && setTrending([]));
    return () => {
      alive = false;
    };
  }, [kind]);

  const onSite = (r) => movies.find((m) => m.tmdbId && Number(m.tmdbId) === r.id && (m.type === "series") === (type === "series"));
  const asked = (r) => mine.some((x) => Number(x.tmdbId) === r.id && (x.type || "movie") === type);

  const pick = (r) => {
    setSelected(r);
    setManual(false);
    setMessage(null);
    setLanguage(LANGS.includes(LANG_NAME[r.lang]) ? LANG_NAME[r.lang] : "Other");
    setTimeout(() => formRef.current?.scrollIntoView({ behavior: "smooth", block: "center" }), 60);
  };

  const notifyReceived = async (requestId) => {
    try {
      const token = await user.getIdToken();
      await fetch("/api/notify", {
        method: "POST",
        headers: { "Content-Type": "application/json", Authorization: `Bearer ${token}` },
        body: JSON.stringify({ requestId, event: "received" }),
      });
    } catch {
      /* the request is saved already */
    }
  };

  const submit = async (e) => {
    e.preventDefault();
    setMessage(null);
    if (!user) return onSignIn();
    if (!db) return setMessage({ ok: false, text: "Requests are not set up yet (Firebase keys missing)." });

    let base;
    if (selected) {
      if (onSite(selected)) return setMessage({ ok: false, text: "That title is already on CineLabz." });
      if (asked(selected)) return setMessage({ ok: false, text: "You already requested this one." });
      base = { title: selected.title, year: selected.year || "", tmdbId: selected.id, poster: selected.poster || "", overview: (selected.overview || "").slice(0, 280), tmdbRating: selected.rating || "" };
    } else {
      const t = mTitle.trim();
      const y = mYear.trim();
      if (t.length < 2) return setMessage({ ok: false, text: "Please enter the movie / series name." });
      if (y && !/^(19|20)\d{2}$/.test(y)) return setMessage({ ok: false, text: "Year must be like 2024." });
      base = { title: t.slice(0, 120), year: y };
    }

    setSubmitting(true);
    try {
      const ref = await addDoc(collection(db, "requests"), {
        uid: user.uid,
        userName: user.displayName || "",
        userEmail: user.email || "",
        type,
        ...base,
        language,
        note: note.trim().slice(0, 500),
        status: "pending",
        createdAt: serverTimestamp(),
      });
      setSelected(null);
      setManual(false);
      setMTitle("");
      setMYear("");
      setTerm("");
      setNote("");
      setMessage({ ok: true, text: "Request sent! We'll add it as soon as possible. 🎬" });
      if (tg) notifyReceived(ref.id);
    } catch (err) {
      console.error("Request error:", err);
      setMessage({
        ok: false,
        text: err.code === "permission-denied" ? "You can't send requests right now (blocked, or rules not published)." : "Couldn't send your request. Please try again.",
      });
    } finally {
      setSubmitting(false);
    }
  };

  const list = term.trim().length >= 2 ? results : trending;
  const listTitle = term.trim().length >= 2 ? (searching ? "Searching…" : `Results for “${term.trim()}”`) : `Trending on TMDB this week`;
  const selSite = selected ? onSite(selected) : null;
  const selAsked = selected ? asked(selected) : false;

  return (
    <div className="pt-28 sm:pt-36 max-w-5xl w-full min-w-0 mx-auto px-4 sm:px-6 pb-16 space-y-8">
      <button onClick={onBack} className="bg-white/10 hover:bg-white/20 border border-white/10 px-5 py-2.5 rounded-xl text-sm flex items-center gap-2 cursor-pointer transition"><Ico name="chevron-left" className="w-4 h-4" /> Back to Home</button>

      <div>
        <p className="text-red-500 font-bold text-xs uppercase tracking-widest mb-1">Can't find it?</p>
        <h1 className="text-3xl sm:text-5xl font-black">Request a Movie or TV Series</h1>
        <p className="text-gray-400 text-sm mt-2">Search the title, tap it and send. Posters and details come from TMDB.</p>
      </div>

      {authLoading ? (
        <div className="h-48 rounded-3xl bg-neutral-900/60 border border-white/10 animate-pulse" />
      ) : !user ? (
        <div className="bg-neutral-900/70 border border-white/10 rounded-3xl p-8 sm:p-10 text-center space-y-4 backdrop-blur-md">
          <div className="mx-auto w-14 h-14 rounded-full bg-red-600/15 border border-red-600/30 flex items-center justify-center text-2xl"><CuteText>🔒</CuteText></div>
          <h2 className="text-xl font-bold">Sign in required</h2>
          <p className="text-gray-400 text-sm">You need to sign in with Google before you can send a request.</p>
          <button onClick={onSignIn} className="bg-red-600 hover:bg-red-700 text-white px-8 py-3 rounded-xl font-bold text-sm shadow-lg shadow-red-600/30 cursor-pointer transition">
            Sign In
          </button>
        </div>
      ) : (
        <>
          {tg ? (
            <div className="flex flex-wrap items-center gap-x-2 gap-y-1 rounded-full bg-sky-400/15 border border-sky-400/40 text-sky-300 px-4 py-2.5 text-xs sm:text-sm font-bold">
              <span className="inline-flex items-center gap-2">
                <TelegramLogo className="w-5 h-5" /> TG: {tg.username ? `@${tg.username}` : tg.name || "account"} connected
              </span>
              <span className="font-normal text-sky-200/70">We'll message you when your request status changes.</span>
            </div>
          ) : onConnectTelegram ? (
            <div className="flex flex-col sm:flex-row sm:items-center gap-3 rounded-2xl bg-sky-400/10 border border-sky-400/30 px-4 py-3">
              <p className="text-sm text-sky-200 sm:mr-auto">Get the status of your requests on Telegram.</p>
              <button onClick={onConnectTelegram} className="inline-flex items-center justify-center gap-2 bg-sky-400/20 hover:bg-sky-400/30 border border-sky-400/40 text-sky-200 px-5 py-2 rounded-full text-xs font-bold cursor-pointer transition">
                <TelegramLogo className="w-5 h-5" /> Connect Telegram
              </button>
            </div>
          ) : null}

          {/* STEP 1: search */}
          <div className="bg-neutral-900/70 border border-white/10 rounded-3xl p-5 sm:p-7 space-y-5 backdrop-blur-md">
            <div className="flex flex-col sm:flex-row gap-3">
              <div className="grid grid-cols-2 gap-1 bg-black/40 p-1 rounded-xl border border-white/10 sm:w-64 flex-shrink-0">
                {[["movie", "🎬 Movie"], ["series", "📺 TV Series"]].map(([v, l]) => (
                  <button
                    key={v}
                    type="button"
                    onClick={() => {
                      setType(v);
                      setSelected(null);
                    }}
                    className={`py-2.5 rounded-lg text-sm font-bold transition cursor-pointer ${type === v ? "bg-red-600 text-white shadow" : "text-gray-400 hover:text-white"}`}
                  >
                    <CuteText>{l}</CuteText>
                  </button>
                ))}
              </div>
              <div className="relative flex-1">
                <span className="absolute left-4 top-1/2 -translate-y-1/2 text-gray-500"><CuteText>🔍</CuteText></span>
                <input
                  value={term}
                  onChange={(e) => setTerm(e.target.value)}
                  placeholder={type === "movie" ? "Search a movie… e.g. The Dark Knight" : "Search a TV series… e.g. Money Heist"}
                  className={`${inputCls} pl-11`}
                />
              </div>
            </div>

            <div className="flex items-center justify-between gap-3">
              <p className="text-xs font-bold uppercase tracking-wider text-gray-400">{listTitle}</p>
              {searching && <span className="w-4 h-4 rounded-full border-2 border-red-600/30 border-t-red-600 animate-spin" />}
            </div>
            {searchErr && <p className="text-sm text-red-400">{searchErr}</p>}

            {list.length === 0 && term.trim().length >= 2 && !searching ? (
              <p className="text-sm text-gray-500 text-center py-6">Nothing found. Try another spelling, or request it by name below.</p>
            ) : (
              <div className="grid grid-cols-2 sm:grid-cols-4 lg:grid-cols-6 gap-3">
                {list.map((r) => {
                  const here = onSite(r);
                  const done = asked(r);
                  const on = selected?.id === r.id;
                  return (
                    <button
                      key={r.id}
                      type="button"
                      onClick={() => pick(r)}
                      className={`group text-left rounded-2xl overflow-hidden border transition cursor-pointer bg-neutral-900 ${on ? "border-red-600 ring-2 ring-red-600/50" : "border-white/10 hover:border-red-600/50"}`}
                    >
                      <div className="relative aspect-[2/3] bg-neutral-800">
                        {r.poster ? (
                          <img src={poster(r.poster)} alt={r.title} loading="lazy" className="w-full h-full object-cover group-hover:scale-105 transition-transform duration-500" />
                        ) : (
                          <div className="w-full h-full flex items-center justify-center text-3xl text-gray-600"><CuteText>🎬</CuteText></div>
                        )}
                        <div className="absolute inset-x-0 bottom-0 h-1/2 bg-gradient-to-t from-black/90 to-transparent" />
                        {r.rating && <span className="absolute top-2 right-2 bg-black/70 text-yellow-400 text-[10px] font-bold px-2 py-0.5 rounded-full"><Ico name="star" className="inline-block w-[1.1em] h-[1.1em] align-[-0.18em]" /> {r.rating}</span>}
                        {here && <span className="absolute top-2 left-2 bg-green-600 text-white text-[10px] font-black px-2 py-0.5 rounded-full">ON CINELABZ</span>}
                        {!here && done && <span className="absolute top-2 left-2 bg-yellow-500 text-black text-[10px] font-black px-2 py-0.5 rounded-full">REQUESTED</span>}
                      </div>
                      <div className="p-2.5">
                        <p className="text-xs font-bold line-clamp-2 leading-snug group-hover:text-red-500 transition">{r.title}</p>
                        <p className="text-[11px] text-gray-500 mt-0.5">{r.year || "—"}</p>
                      </div>
                    </button>
                  );
                })}
              </div>
            )}

            {!manual && !selected && (
              <button type="button" onClick={() => setManual(true)} className="text-sm text-gray-400 hover:text-white underline underline-offset-4 cursor-pointer">
                Can't find it? Request by name
              </button>
            )}
          </div>

          {/* STEP 2: confirm + send */}
          {(selected || manual) && (
            <form ref={formRef} onSubmit={submit} className="relative overflow-hidden bg-neutral-900/70 border border-white/10 rounded-3xl p-5 sm:p-7 space-y-5">
              {selected?.backdrop && <img src={poster(selected.backdrop, "w780")} alt="" aria-hidden="true" className="absolute inset-0 w-full h-full object-cover opacity-15 blur-sm scale-110" />}
              <div className="relative space-y-5">
                {selected ? (
                  <div className="flex gap-4">
                    <img src={poster(selected.poster, "w185")} alt={selected.title} className="w-24 sm:w-32 rounded-xl shadow-2xl ring-1 ring-white/20 flex-shrink-0 self-start" />
                    <div className="min-w-0 space-y-2">
                      <p className="text-[10px] font-black uppercase tracking-widest text-red-400">You selected</p>
                      <h3 className="text-xl sm:text-2xl font-black leading-tight">
                        {selected.title} {selected.year && <span className="text-gray-400 font-semibold">({selected.year})</span>}
                      </h3>
                      <div className="flex flex-wrap gap-2 text-xs font-bold">
                        {selected.rating && <span className="bg-yellow-400/15 border border-yellow-400/30 text-yellow-300 px-2.5 py-1 rounded-full"><Ico name="star" className="inline-block w-[1.1em] h-[1.1em] align-[-0.18em]" /> {selected.rating}</span>}
                        <span className="bg-white/10 border border-white/10 px-2.5 py-1 rounded-full">{type === "series" ? "TV Series" : "Movie"}</span>
                        {LANG_NAME[selected.lang] && <span className="bg-white/10 border border-white/10 px-2.5 py-1 rounded-full"><Ico name="globe" className="inline-block w-[1.1em] h-[1.1em] align-[-0.18em]" /> {LANG_NAME[selected.lang]}</span>}
                      </div>
                      {selected.overview && <p className="text-sm text-gray-300 line-clamp-4 leading-relaxed">{selected.overview}</p>}
                      <button type="button" onClick={() => setSelected(null)} className="text-xs text-gray-400 hover:text-white underline underline-offset-4 cursor-pointer">
                        Change
                      </button>
                    </div>
                  </div>
                ) : (
                  <div className="grid sm:grid-cols-[1fr_8rem] gap-4">
                    <div>
                      <label className="block text-xs font-bold uppercase tracking-wider text-gray-400 mb-2">{type === "movie" ? "Movie name" : "TV series name"} *</label>
                      <input value={mTitle} onChange={(e) => setMTitle(e.target.value)} maxLength={120} placeholder="Name" className={inputCls} />
                    </div>
                    <div>
                      <label className="block text-xs font-bold uppercase tracking-wider text-gray-400 mb-2">Year</label>
                      <input value={mYear} onChange={(e) => setMYear(e.target.value.replace(/\D/g, "").slice(0, 4))} inputMode="numeric" placeholder="2024" className={inputCls} />
                    </div>
                  </div>
                )}

                {selSite && (
                  <div className="flex flex-col sm:flex-row sm:items-center gap-3 rounded-2xl bg-green-500/10 border border-green-500/30 px-4 py-3">
                    <p className="text-sm text-green-300 sm:mr-auto">✓ Good news, this is already on CineLabz!</p>
                    <button type="button" onClick={() => onOpenTitle?.(selSite)} className="bg-green-600 hover:bg-green-700 text-white px-5 py-2 rounded-xl text-sm font-bold cursor-pointer transition"><Ico name="play" className="inline-block w-[1.1em] h-[1.1em] align-[-0.18em] mr-1" />Watch now</button>
                  </div>
                )}
                {!selSite && selAsked && <p className="text-sm text-yellow-300 bg-yellow-500/10 border border-yellow-500/30 rounded-2xl px-4 py-3">You already requested this one. Check its status below.</p>}

                {!selSite && !selAsked && (
                  <>
                    <div className="grid sm:grid-cols-2 gap-4">
                      <div>
                        <label className="block text-xs font-bold uppercase tracking-wider text-gray-400 mb-2">Language</label>
                        <select value={language} onChange={(e) => setLanguage(e.target.value)} className={inputCls}>
                          {LANGS.map((l) => (
                            <option key={l} value={l} className="bg-neutral-900">{l}</option>
                          ))}
                        </select>
                      </div>
                      <div>
                        <label className="block text-xs font-bold uppercase tracking-wider text-gray-400 mb-2">Note (optional)</label>
                        <input value={note} onChange={(e) => setNote(e.target.value)} maxLength={500} placeholder="Season, quality, Sinhala subs…" className={inputCls} />
                      </div>
                    </div>
                    <button type="submit" disabled={submitting} className="w-full bg-gradient-to-r from-red-600 to-red-500 hover:from-red-700 hover:to-red-600 disabled:opacity-60 disabled:cursor-wait text-white py-3.5 rounded-xl font-bold shadow-lg shadow-red-600/30 transition cursor-pointer">
                      {submitting ? "Sending…" : "Send Request"}
                    </button>
                  </>
                )}
              </div>
            </form>
          )}

          {message && (
            <p className={`text-sm rounded-2xl px-4 py-3 border ${message.ok ? "text-green-400 bg-green-500/10 border-green-500/20" : "text-red-400 bg-red-500/10 border-red-500/20"}`}>{message.text}</p>
          )}

          {/* MY REQUESTS */}
          <div className="space-y-3">
            <h2 className="text-lg font-bold">Your requests</h2>
            {mine.length === 0 ? (
              <p className="text-sm text-gray-500 bg-neutral-900/40 border border-white/5 rounded-2xl px-5 py-6 text-center">You haven't requested anything yet.</p>
            ) : (
              <ul className="grid gap-3 md:grid-cols-2">
                {mine.map((r) => {
                  const here = r.status === "added" ? movies.find((m) => (r.tmdbId && Number(m.tmdbId) === Number(r.tmdbId)) || (m.title || "").toLowerCase().includes((r.title || "").toLowerCase())) : null;
                  return (
                    <li key={r.id} className="flex gap-3 bg-neutral-900/60 border border-white/10 rounded-2xl p-3">
                      {r.poster ? (
                        <img src={poster(r.poster, "w92")} alt="" className="w-14 h-20 rounded-lg object-cover flex-shrink-0 ring-1 ring-white/10" />
                      ) : (
                        <div className="w-14 h-20 rounded-lg bg-white/5 flex items-center justify-center text-xl flex-shrink-0">{r.type === "series" ? "📺" : "🎬"}</div>
                      )}
                      <div className="min-w-0 flex-1 space-y-2">
                        <div>
                          <p className="font-semibold text-sm truncate">
                            {r.title} {r.year && <span className="text-gray-500 font-normal">({r.year})</span>}
                          </p>
                          <p className="text-xs text-gray-500">{r.type === "series" ? "TV Series" : "Movie"} • {r.language}</p>
                        </div>
                        <Stepper status={r.status} />
                        {here && (
                          <button onClick={() => onOpenTitle?.(here)} className="text-xs font-bold text-green-400 hover:text-green-300 cursor-pointer"><Ico name="play" className="inline-block w-[1.1em] h-[1.1em] align-[-0.18em] mr-1" />Watch now</button>
                        )}
                      </div>
                    </li>
                  );
                })}
              </ul>
            )}
          </div>
        </>
      )}
    </div>
  );
}
