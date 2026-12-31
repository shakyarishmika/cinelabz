"use client";

// src/app/admin/page.js  →  opens at  /admin
import { CuteText, Ico, emojiIcon } from "../Icons";
import { useEffect, useMemo, useState } from "react";
import { addDoc, collection, deleteDoc, doc, getDoc, onSnapshot, serverTimestamp, setDoc, updateDoc } from "firebase/firestore";
import { auth, db } from "../firebase";
import { useAuth } from "../useAuth";
import { isAdminEmail } from "../adminConfig";
import TelegramLogo from "../TelegramLogo";
import NoticeBar from "../NoticeBar";
import AdultBadge from "../AdultBadge";
import { PopupCard } from "../StartupPopup";
import { movies as staticMovies } from "../moviesData";

// ---------- small helpers ----------
const inputCls =
  "w-full bg-black/40 border border-white/10 rounded-xl px-3.5 py-2.5 text-sm text-white placeholder-gray-500 focus:outline-none focus:border-red-600/70 focus:ring-1 focus:ring-red-600/40 transition";
const labelCls = "block text-[11px] font-bold uppercase tracking-wider text-gray-400 mb-1.5";
const cardCls = "bg-gradient-to-b from-white/[0.05] to-white/[0.015] border border-white/10 rounded-2xl shadow-lg shadow-black/30";
const redBtn = "bg-red-600 hover:bg-red-700 text-white font-bold rounded-xl px-4 py-2.5 text-sm transition cursor-pointer disabled:opacity-60";
const ghostBtn = "bg-white/10 hover:bg-white/20 border border-white/10 text-gray-200 font-semibold rounded-xl px-4 py-2.5 text-sm transition cursor-pointer";

const when = (ts) => (ts?.toDate ? ts.toDate().toLocaleString() : "—");
const secs = (ts) => ts?.seconds ?? 1e12; // pending server timestamps count as "newest"
const fail = (e) => alert(e?.code || e?.message || "Something went wrong");

const STATUSES = ["pending", "approved", "added", "rejected"];
const STATUS_STYLES = {
  pending: "bg-yellow-500/15 text-yellow-400 border-yellow-500/30",
  approved: "bg-blue-500/15 text-blue-400 border-blue-500/30",
  added: "bg-green-500/15 text-green-400 border-green-500/30",
  rejected: "bg-red-500/15 text-red-400 border-red-500/30",
};

// "Server 1 | 1080p | 1.8 GB | https://..." (one per line)  <->  [{name, quality, size, url}]
function parseServers(text) {
  return (text || "")
    .split("\n")
    .map((l) => l.trim())
    .filter(Boolean)
    .map((line) => {
      const p = line.split("|").map((x) => x.trim());
      const url = p[p.length - 1];
      if (!/^https?:\/\//i.test(url)) return null;
      return { name: p[0] && p[0] !== url ? p[0] : "Server", quality: p.length > 2 ? p[1] : "", size: p.length > 3 ? p[2] : "", url };
    })
    .filter(Boolean);
}
// "1080p | https://..." (one per line)  <->  { "1080p": "https://..." }
function parseQualityLinks(text) {
  const out = {};
  (text || "").split("\n").forEach((line) => {
    const i = line.indexOf("|");
    if (i < 0) return;
    const label = line.slice(0, i).trim().replace(/[./]/g, "-");
    const url = line.slice(i + 1).trim();
    if (label && /^https?:\/\//i.test(url)) out[label] = url;
  });
  return out;
}
const qualityLinksToText = (obj) => Object.entries(obj || {}).map(([k, v]) => `${k} | ${v}`).join("\n");
const QUALITY_HINT = "One per line, e.g.  1080p | https://…   (adds a Quality menu in the player). A single .m3u8 HLS link already lists its own qualities, so you only need it in the Video link box.";
// Extra servers (Server 2 / 3 / 4): your own custom players, one link each
const ALT_KEYS = [
  ["s2", "Server 2"],
  ["s3", "Server 3"],
  ["s4", "Server 4"],
];
const altFrom = (o) => {
  const out = {};
  ALT_KEYS.forEach(([k]) => {
    const v = (o?.[k] || "").trim();
    if (v) out[k] = v;
  });
  return out;
};
function ProxyToggle({ checked, onChange }) {
  return (
    <label className="flex items-start gap-3 bg-black/30 border border-white/10 rounded-xl p-4 cursor-pointer">
      <input type="checkbox" checked={checked} onChange={(e) => onChange(e.target.checked)} className="w-4 h-4 mt-0.5 accent-red-600 flex-shrink-0" />
      <span>
        <span className="block text-sm font-semibold">Use proxy (fixes CORS errors)</span>
        <span className="block text-[11px] text-gray-500 mt-0.5">
          The video goes through your own server. Tick it only for links that fail with CORS errors. The link's website must be listed in PROXY_ALLOWED_HOSTS. It uses your hosting bandwidth.
        </span>
      </span>
    </label>
  );
}

function AltServerFields({ value, onChange }) {
  return (
    <div className="bg-black/30 border border-white/10 rounded-xl p-4 space-y-3">
      <p className={labelCls}>Extra servers (optional)</p>
      {ALT_KEYS.map(([k, label]) => (
        <div key={k}>
          <label className="block text-[11px] text-gray-400 mb-1">{label}</label>
          <input value={value?.[k] || ""} onChange={(e) => onChange(k, e.target.value)} placeholder="Link for your custom player" className={inputCls} />
        </div>
      ))}
      <p className="text-[11px] text-gray-500">Shown under the player as Server 2 / 3 / 4. The player code for each one is in src/app/servers/.</p>
    </div>
  );
}

const validTelegram = (u) => !u || /^https?:\/\/(t|telegram)\.me\//i.test(u);
const TG_ERR = "Telegram link must look like https://t.me/YourBot?start=abc";
const serversToText = (list) =>
  (list || []).map((s) => [s.name, s.quality || "", s.size || "", s.url].join(" | ")).join("\n");

function Avatar({ name, photo, size = "w-10 h-10", admin = false }) {
  const [failed, setFailed] = useState(false);
  if (admin) {
    return (
      <div className={`${size} rounded-full overflow-hidden bg-neutral-900 border-2 border-red-600 shadow-md shadow-red-600/30 flex items-center justify-center text-xs font-black text-red-500 flex-shrink-0`}>
        {failed ? "A" : <img src="/AdminLogo.jpeg" alt="Admin" className="w-full h-full object-cover" onError={() => setFailed(true)} />}
      </div>
    );
  }
  return (
    <div className={`${size} rounded-full overflow-hidden bg-red-600 flex items-center justify-center text-sm font-bold flex-shrink-0`}>
      {photo && !failed ? (
        <img src={photo} alt="" referrerPolicy="no-referrer" className="w-full h-full object-cover" onError={() => setFailed(true)} />
      ) : (
        (name || "U").charAt(0).toUpperCase()
      )}
    </div>
  );
}

const TgChip = ({ u }) =>
  u?.tgId ? (
    <span className="inline-flex items-center gap-1 text-[10px] font-bold bg-sky-400/15 border border-sky-400/40 text-sky-300 px-2 py-0.5 rounded-full">
      <TelegramLogo className="w-3 h-3" /> TG: {u.tgUsername ? `@${u.tgUsername}` : "connected"}
    </span>
  ) : null;

function Empty({ children }) {
  return <p className="text-sm text-gray-500 text-center py-10 bg-neutral-900/40 border border-white/5 rounded-2xl">{children}</p>;
}

// ======================================================================
// REQUESTS
// ======================================================================
function RequestsPanel({ items, users, onCreate }) {
  const [filter, setFilter] = useState("all");
  const [note, setNote] = useState("");
  const userOf = (uid) => users.find((u) => u.id === uid);
  const list = items.filter((r) => filter === "all" || (r.status || "pending") === filter);

  // save the status, then tell the user on Telegram (if they connected it)
  const setStatus = async (id, status) => {
    try {
      await updateDoc(doc(db, "requests", id), { status });
    } catch (e) {
      return fail(e);
    }
    let msg = "Status saved (Telegram not sent).";
    try {
      const token = await auth.currentUser.getIdToken();
      const r = await fetch("/api/notify", {
        method: "POST",
        headers: { "Content-Type": "application/json", Authorization: `Bearer ${token}` },
        body: JSON.stringify({ requestId: id, event: "status" }),
      });
      const j = await r.json().catch(() => ({}));
      if (j.sent) msg = "✓ Status saved. The user was notified on Telegram.";
      else if (j.reason === "no-telegram") msg = "Status saved. This user hasn't connected Telegram.";
    } catch {
      /* keep the default message */
    }
    setNote(msg);
    setTimeout(() => setNote(""), 4500);
  };
  const remove = (id) => window.confirm("Delete this request?") && deleteDoc(doc(db, "requests", id)).catch(fail);

  return (
    <div className="space-y-4">
      {note && <p className="text-xs font-semibold text-sky-300 bg-sky-400/10 border border-sky-400/30 rounded-xl px-4 py-2.5">{note}</p>}
      <div className="flex gap-2 overflow-x-auto pb-1">
        {["all", ...STATUSES].map((s) => (
          <button
            key={s}
            onClick={() => setFilter(s)}
            className={`px-3.5 py-1.5 rounded-full text-xs font-bold capitalize whitespace-nowrap cursor-pointer transition ${
              filter === s ? "bg-red-600 text-white" : "bg-white/10 text-gray-300 hover:bg-white/20"
            }`}
          >
            {s}
          </button>
        ))}
      </div>

      {list.length === 0 ? (
        <Empty>No requests here.</Empty>
      ) : (
        <ul className="grid gap-4 md:grid-cols-2 2xl:grid-cols-3 items-start">
          {list.map((r) => (
            <li key={r.id} className={`${cardCls} p-4 space-y-3`}>
              <div className="flex items-start justify-between gap-3">
                {r.poster && <img src={`https://image.tmdb.org/t/p/w92${r.poster}`} alt="" className="w-12 h-[4.5rem] rounded-lg object-cover flex-shrink-0 ring-1 ring-white/10" />}
                <div className="min-w-0 flex-1">
                  <p className="font-bold truncate">
                    {r.title} {r.year && <span className="text-gray-500 font-normal">({r.year})</span>}
                  </p>
                  <p className="text-xs text-gray-400">
                    {r.type === "series" ? "TV Series" : "Movie"} • {r.language} • {when(r.createdAt)}
                  </p>
                </div>
                <span className={`text-[11px] font-bold uppercase tracking-wider px-2.5 py-1 rounded-full border flex-shrink-0 ${STATUS_STYLES[r.status] || STATUS_STYLES.pending}`}>
                  {r.status || "pending"}
                </span>
              </div>
              {r.overview && <p className="text-xs text-gray-400 line-clamp-2">{r.overview}</p>}
              {r.note && <p className="text-sm text-gray-300 bg-black/30 rounded-xl px-3 py-2 break-words">{r.note}</p>}
              {r.tmdbId && (
                <p className="flex items-center gap-2 flex-wrap text-[11px]">
                  <a
                    href={`https://www.themoviedb.org/${r.type === "series" ? "tv" : "movie"}/${r.tmdbId}`}
                    target="_blank"
                    rel="noopener noreferrer"
                    className="inline-flex items-center gap-1 font-bold text-[#01b4e4] bg-[#01b4e4]/10 border border-[#01b4e4]/30 px-2 py-0.5 rounded-full hover:bg-[#01b4e4]/20"
                  >
                    TMDB #{r.tmdbId} ↗
                  </a>
                  {r.tmdbRating && <span className="text-yellow-400 font-bold"><Ico name="star" className="inline-block w-[1.1em] h-[1.1em] align-[-0.18em]" /> {r.tmdbRating}</span>}
                </p>
              )}
              <p className="text-xs text-gray-500 flex items-center gap-2 flex-wrap">
                <span className="truncate">By {r.userName || "—"} • {r.userEmail || "—"}</span>
                <TgChip u={userOf(r.uid)} />
              </p>
              <div className="flex gap-2">
                <select value={r.status || "pending"} onChange={(e) => setStatus(r.id, e.target.value)} className={`${inputCls} !w-auto flex-1`}>
                  {STATUSES.map((s) => (
                    <option key={s} value={s} className="bg-neutral-900">
                      {s}
                    </option>
                  ))}
                </select>
                <button onClick={() => onCreate?.(r)} className={ghostBtn} title="Open the Add form with this title filled in">
                  + Create title
                </button>
                <button onClick={() => remove(r.id)} className="bg-red-600/15 text-red-400 hover:bg-red-600 hover:text-white rounded-xl px-4 text-sm font-bold transition cursor-pointer">
                  Delete
                </button>
              </div>
            </li>
          ))}
        </ul>
      )}
    </div>
  );
}

// ======================================================================
// COMMENTS
// ======================================================================
function CommentsPanel({ items, titleName, adminUser }) {
  const [q, setQ] = useState("");
  const [replyTo, setReplyTo] = useState(null); // { rootId, toId, name, contentId }
  const [text, setText] = useState("");
  const [sending, setSending] = useState(false);
  const s = q.trim().toLowerCase();

  const match = (c) =>
    !s ||
    (c.text || "").toLowerCase().includes(s) ||
    (c.userName || "").toLowerCase().includes(s) ||
    (titleName[String(c.contentId)] || "").toLowerCase().includes(s);

  const roots = items.filter((c) => !c.parentId);
  const repliesOf = {};
  items
    .filter((c) => c.parentId)
    .sort((a, b) => secs(a.createdAt) - secs(b.createdAt))
    .forEach((c) => (repliesOf[c.parentId] = [...(repliesOf[c.parentId] || []), c]));
  const shown = roots.filter((c) => match(c) || (repliesOf[c.id] || []).some(match));

  const removeThread = (c) =>
    window.confirm(c.parentId ? "Delete this reply?" : "Delete this comment and its replies?") &&
    Promise.all([deleteDoc(doc(db, "comments", c.id)), ...(repliesOf[c.id] || []).map((k) => deleteDoc(doc(db, "comments", k.id)))]).catch(fail);

  // reply as "Admin" (shows AdminLogo + Admin badge on the site)
  const send = async (e) => {
    e.preventDefault();
    const clean = text.trim();
    if (!clean || !replyTo) return;
    setSending(true);
    try {
      await addDoc(collection(db, "comments"), {
        contentId: String(replyTo.contentId),
        parentId: replyTo.rootId,
        ...(replyTo.toId !== replyTo.rootId ? { replyToName: replyTo.name } : {}),
        uid: adminUser.uid,
        userName: "Admin",
        photoURL: "",
        isAdmin: true,
        text: clean.slice(0, 500),
        createdAt: serverTimestamp(),
      });
      setReplyTo(null);
      setText("");
    } catch (e2) {
      fail(e2);
    } finally {
      setSending(false);
    }
  };

  const one = (c, rootId, isReply) => (
    <div className="flex gap-3">
      <Avatar name={c.userName} photo={c.photoURL} admin={!!c.isAdmin} size={isReply ? "w-8 h-8" : "w-10 h-10"} />
      <div className="min-w-0 flex-1">
        <p className="text-sm">
          <span className="font-bold">{c.userName}</span>
          {c.isAdmin && <span className="ml-1.5 text-[10px] font-black uppercase bg-red-600 px-1.5 py-0.5 rounded-md align-middle">Admin</span>}{" "}
          <span className="text-xs text-gray-500">{when(c.createdAt)}</span>
        </p>
        {!isReply && <p className="text-xs text-red-400 truncate">on {titleName[String(c.contentId)] || `#${c.contentId}`}</p>}
        {isReply && c.replyToName && <p className="text-[11px] text-gray-500">↪ replying to {c.replyToName}</p>}
        <p className="text-sm text-gray-300 mt-1 break-words whitespace-pre-wrap">{c.text}</p>
        <div className="flex items-center gap-4 mt-1.5">
          <button onClick={() => { setReplyTo({ rootId, toId: c.id, name: c.userName, contentId: c.contentId }); setText(""); }} className="text-xs font-semibold text-sky-300 hover:text-sky-200 cursor-pointer">
            Reply as Admin
          </button>
          <button onClick={() => removeThread(c)} className="text-xs text-red-400 hover:text-red-300 cursor-pointer">
            Delete
          </button>
        </div>
        {replyTo?.toId === c.id && (
          <form onSubmit={send} className="mt-2 space-y-2">
            <textarea autoFocus value={text} onChange={(e) => setText(e.target.value)} maxLength={500} rows={2} placeholder={`Reply to ${c.userName} as Admin…`} className={`${inputCls} resize-none`} />
            <div className="flex gap-2">
              <button type="submit" disabled={sending} className={redBtn}>{sending ? "Sending…" : "Send reply"}</button>
              <button type="button" onClick={() => setReplyTo(null)} className={ghostBtn}>Cancel</button>
            </div>
          </form>
        )}
      </div>
    </div>
  );

  return (
    <div className="space-y-4">
      <input value={q} onChange={(e) => setQ(e.target.value)} placeholder="Search comments, users, titles…" className={inputCls} />
      {shown.length === 0 ? (
        <Empty>No comments.</Empty>
      ) : (
        <ul className="grid gap-4 xl:grid-cols-2 items-start">
          {shown.map((c) => (
            <li key={c.id} className={`${cardCls} p-4 space-y-3`}>
              {one(c, c.id, false)}
              {(repliesOf[c.id] || []).length > 0 && (
                <div className="ml-12 pl-4 border-l-2 border-white/10 space-y-4">
                  {(repliesOf[c.id] || []).map((r) => (
                    <div key={r.id}>{one(r, c.id, true)}</div>
                  ))}
                </div>
              )}
            </li>
          ))}
        </ul>
      )}
    </div>
  );
}

// ======================================================================
// USERS
// ======================================================================
function UsersPanel({ items }) {
  const [q, setQ] = useState("");
  const s = q.trim().toLowerCase();
  const list = items.filter((u) => !s || (u.name || "").toLowerCase().includes(s) || (u.email || "").toLowerCase().includes(s));
  const toggle = (u) => updateDoc(doc(db, "users", u.id), { blocked: !u.blocked }).catch(fail);

  return (
    <div className="space-y-4">
      <input value={q} onChange={(e) => setQ(e.target.value)} placeholder="Search name or email…" className={inputCls} />
      <p className="text-xs text-gray-500">Users appear here after they sign in once. A blocked user can't comment or send requests.</p>
      {list.length === 0 ? (
        <Empty>No users yet.</Empty>
      ) : (
        <ul className="grid gap-3 md:grid-cols-2 2xl:grid-cols-3">
          {list.map((u) => (
            <li key={u.id} className={`${cardCls} p-4 flex items-center gap-3`}>
              <Avatar name={u.name || u.email} photo={u.photoURL} />
              <div className="min-w-0 flex-1">
                <p className="font-bold text-sm truncate">
                  {u.name || "—"}{" "}
                  {u.blocked && <span className="ml-1 text-[10px] bg-red-600 text-white px-2 py-0.5 rounded-full align-middle">BLOCKED</span>}
                </p>
                <p className="text-xs text-gray-400 truncate">{u.email}</p>
                <p className="text-[11px] text-gray-500 flex items-center gap-2 flex-wrap">Last login: {when(u.lastLogin)} <TgChip u={u} /></p>
              </div>
              <button
                onClick={() => toggle(u)}
                className={`rounded-xl px-4 py-2 text-xs font-bold transition cursor-pointer ${
                  u.blocked ? "bg-green-500/15 text-green-400 hover:bg-green-600 hover:text-white" : "bg-red-600/15 text-red-400 hover:bg-red-600 hover:text-white"
                }`}
              >
                {u.blocked ? "Unblock" : "Block"}
              </button>
            </li>
          ))}
        </ul>
      )}
    </div>
  );
}

// ======================================================================
// TITLES: add / edit movie or series
// ======================================================================
function TitleForm({ initial, onDone, defaultType, seed }) {
  const edit = !!initial;
  const [f, setF] = useState(() => ({
    type: initial?.type || defaultType || "movie",
    title: initial?.title || seed?.title || "",
    year: initial?.year ?? seed?.year ?? "",
    tmdbId: initial?.tmdbId ?? seed?.tmdbId ?? "",
    tmdbQuery: initial?.tmdbQuery || "",
    category: initial?.category || "",
    language: initial?.language || seed?.language || "English",
    quality: initial?.quality || "HD 1080p",
    status: initial?.status || "ongoing",
    rating: initial?.rating || "",
    image: initial?.image || "",
    sinhalaDescription: initial?.sinhalaDescription || "",
    videoUrl: initial?.videoUrl || "",
    qualityLinks: qualityLinksToText(initial?.videoLinks),
    trending: !!initial?.trending,
    adult: !!initial?.adult,
    noticeText: initial?.notice?.text || "",
    noticeType: initial?.notice?.type || "player",
    trendingRank: initial?.trendingRank ?? "",
    subtitleUrl: initial?.subtitleUrl || "",
    subtitleDownloadUrl: initial?.subtitleDownloadUrl || "",
    servers: serversToText(initial?.downloads?.direct),
    telegramUrl: initial?.downloads?.telegramUrl || "",
    streamCode: initial?.streamCode || "",
    alt: { s2: initial?.altServers?.s2 || "", s3: initial?.altServers?.s3 || "", s4: initial?.altServers?.s4 || "" },
    proxy: !!initial?.proxy,
  }));
  const [saving, setSaving] = useState(false);
  const [err, setErr] = useState("");
  const set = (k) => (e) => setF((p) => ({ ...p, [k]: e.target.value }));
  const isSeries = f.type === "series";

  const save = async (e) => {
    e.preventDefault();
    setErr("");
    if (f.title.trim().length < 2) return setErr("Enter a title.");
    const links = parseQualityLinks(f.qualityLinks);
    const alt = altFrom(f.alt);
    if (!isSeries && !f.videoUrl.trim() && !f.streamCode.trim() && !Object.keys(links).length && !Object.keys(alt).length)
      return setErr("Enter a video link, quality links, a Telegram stream code, or a Server 2/3/4 link.");

    const direct = parseServers(f.servers);
    if (!validTelegram(f.telegramUrl.trim())) return setErr(TG_ERR);
    const hasDownloads = direct.length > 0 || f.telegramUrl.trim();
    const payload = {
      type: f.type,
      title: f.title.trim(),
      year: f.year ? Number(f.year) : null,
      tmdbId: f.tmdbId ? Number(f.tmdbId) : null,
      tmdbQuery: f.tmdbQuery.trim(),
      category: f.category.trim() || "General",
      language: f.language,
      quality: f.quality.trim() || "HD",
      rating: f.rating.trim() || "N/A",
      image: f.image.trim(),
      sinhalaDescription: f.sinhalaDescription.trim(),
      subtitleUrl: f.subtitleUrl.trim(),
      subtitleDownloadUrl: f.subtitleDownloadUrl.trim(),
      trending: !!f.trending,
      adult: !!f.adult,
      notice: f.noticeText.trim() ? { text: f.noticeText.trim().slice(0, 200), type: f.noticeType } : null,
      trendingRank: f.trendingRank ? Number(f.trendingRank) : null,
      ...(isSeries
        ? { status: f.status }
        : {
            videoUrl: f.videoUrl.trim(),
            videoLinks: Object.keys(links).length ? links : null,
            streamCode: f.streamCode.trim(),
            altServers: Object.keys(alt).length ? alt : null,
            proxy: !!f.proxy,
            downloads: hasDownloads ? { direct, telegramUrl: f.telegramUrl.trim() } : null,
          }),
    };

    setSaving(true);
    try {
      if (edit) await updateDoc(doc(db, "titles", initial.id), payload);
      else await addDoc(collection(db, "titles"), { ...payload, ...(isSeries ? { seasons: [] } : {}), createdAt: serverTimestamp() });
      onDone(!edit && isSeries ? "episodes-next" : undefined);
    } catch (e2) {
      setErr(e2?.code || e2?.message || "Couldn't save.");
    } finally {
      setSaving(false);
    }
  };

  return (
    <form onSubmit={save} className={`${cardCls} p-5 sm:p-7 space-y-4 xl:space-y-0 xl:columns-2 xl:gap-10 [&>*]:break-inside-avoid xl:[&>*]:mb-5`}>
      <h3 className="font-black text-lg">{edit ? "Edit title" : "Add a new title"}</h3>

      <div className="grid grid-cols-2 gap-2 bg-black/40 p-1 rounded-xl border border-white/10">
        {[
          ["movie", "🎬 Movie"],
          ["series", "📺 TV Series"],
        ].map(([val, label]) => (
          <button
            type="button"
            key={val}
            disabled={edit || !!defaultType}
            onClick={() => setF((p) => ({ ...p, type: val }))}
            className={`py-2.5 rounded-lg text-sm font-bold transition ${f.type === val ? "bg-red-600 text-white" : "text-gray-400"} ${edit || defaultType ? "cursor-not-allowed opacity-70" : "cursor-pointer hover:text-white"}`}
          >
            <CuteText>{label}</CuteText>
          </button>
        ))}
      </div>

      <div>
        <label className={labelCls}>Title *</label>
        <input value={f.title} onChange={set("title")} placeholder="e.g. Inception (2010) Sinhala Sub" className={inputCls} />
      </div>

      <div className="grid grid-cols-2 gap-3">
        <div>
          <label className={labelCls}>TMDB ID (best)</label>
          <input value={f.tmdbId} onChange={(e) => setF((p) => ({ ...p, tmdbId: e.target.value.replace(/\D/g, "") }))} inputMode="numeric" placeholder="27205" className={inputCls} />
        </div>
        <div>
          <label className={labelCls}>Year</label>
          <input value={f.year} onChange={(e) => setF((p) => ({ ...p, year: e.target.value.replace(/\D/g, "").slice(0, 4) }))} inputMode="numeric" placeholder="2010" className={inputCls} />
        </div>
      </div>
      <div>
        <label className={labelCls}>TMDB search name (if no ID)</label>
        <input value={f.tmdbQuery} onChange={set("tmdbQuery")} placeholder="Inception" className={inputCls} />
        <p className="text-[11px] text-gray-500 mt-1">Poster, cast and description load from TMDB. The ID is the number in the themoviedb.org page URL.</p>
      </div>

      <div className="grid grid-cols-2 gap-3">
        <div>
          <label className={labelCls}>Genres</label>
          <input value={f.category} onChange={set("category")} placeholder="Sci-Fi / Thriller" className={inputCls} />
        </div>
        <div>
          <label className={labelCls}>Language</label>
          <select value={f.language} onChange={set("language")} className={inputCls}>
            {["English", "Tamil", "Hindi", "Telugu", "Malayalam", "Kannada", "Korean", "Sinhala", "Other"].map((l) => (
              <option key={l} value={l} className="bg-neutral-900">
                {l}
              </option>
            ))}
          </select>
        </div>
        <div>
          <label className={labelCls}>Quality label</label>
          <input value={f.quality} onChange={set("quality")} placeholder="HD 1080p" className={inputCls} />
        </div>
        {isSeries ? (
          <div>
            <label className={labelCls}>Series status</label>
            <select value={f.status} onChange={set("status")} className={inputCls}>
              <option value="ongoing" className="bg-neutral-900">Ongoing</option>
              <option value="completed" className="bg-neutral-900">Completed</option>
            </select>
          </div>
        ) : (
          <div>
            <label className={labelCls}>Rating (fallback)</label>
            <input value={f.rating} onChange={set("rating")} placeholder="8.5/10" className={inputCls} />
          </div>
        )}
      </div>

      {/* message bar above the player */}
      <div className="bg-black/30 border border-white/10 rounded-xl p-4 space-y-3">
        <label className={labelCls}>Message above the player (optional)</label>
        <textarea
          value={f.noticeText}
          onChange={set("noticeText")}
          rows={2}
          maxLength={200}
          placeholder="Telegram bot is not working today."
          className={`${inputCls} resize-none`}
        />
        <div className="grid grid-cols-2 gap-2">
          {[
            ["player", "About Player / Server"],
            ["telegram", "About Telegram Bot"],
          ].map(([val, label]) => {
            const on = f.noticeType === val;
            const cls = on
              ? val === "player"
                ? "bg-red-600/15 border-red-600/50 text-red-300"
                : "bg-sky-400/15 border-sky-400/50 text-sky-300"
              : "bg-black/30 border-white/10 text-gray-400 hover:text-white";
            return (
              <label key={val} className={`flex items-center gap-2.5 rounded-xl border px-3.5 py-3 text-xs sm:text-sm font-semibold cursor-pointer transition ${cls}`}>
                <input
                  type="checkbox"
                  checked={on}
                  onChange={() => setF((p) => ({ ...p, noticeType: val }))}
                  className={`w-4 h-4 flex-shrink-0 ${val === "player" ? "accent-red-600" : "accent-sky-400"}`}
                />
                <CuteText>{label}</CuteText>
              </label>
            );
          })}
        </div>
        <p className="text-[11px] text-gray-500">Pick one. Player / Server = red bar. Telegram Bot = light-blue bar. Leave the message empty to hide the bar.</p>
        {f.noticeText.trim() && <NoticeBar notice={{ text: f.noticeText.trim(), type: f.noticeType }} />}
      </div>

      <div className="bg-black/30 border border-white/10 rounded-xl p-4">
        <label className="flex items-center gap-3 text-sm font-semibold cursor-pointer">
          <input type="checkbox" checked={f.adult} onChange={(e) => setF((p) => ({ ...p, adult: e.target.checked }))} className="w-4 h-4 accent-red-600" />
          <span className="inline-flex items-center gap-2">
            <AdultBadge size="xs" />
            This title is for adults only (shows an 18+ tag)
          </span>
        </label>
      </div>

      <div className="bg-black/30 border border-white/10 rounded-xl p-4 space-y-3">
        <label className="flex items-center gap-3 text-sm font-semibold cursor-pointer">
          <input type="checkbox" checked={f.trending} onChange={(e) => setF((p) => ({ ...p, trending: e.target.checked }))} className="w-4 h-4 accent-red-600" />
          ⭐ Show in Trending Top 10 (and the home banner)
        </label>
        {f.trending && (
          <div>
            <label className={labelCls}>Position (1 = first, optional)</label>
            <input value={f.trendingRank} onChange={(e) => setF((p) => ({ ...p, trendingRank: e.target.value.replace(/\D/g, "").slice(0, 2) }))} inputMode="numeric" placeholder="1" className={inputCls} />
          </div>
        )}
      </div>

      <div>
        <label className={labelCls}>Sinhala description</label>
        <textarea value={f.sinhalaDescription} onChange={set("sinhalaDescription")} rows={3} className={`${inputCls} resize-none`} />
      </div>

      <div>
        <label className={labelCls}>Poster image URL (only if TMDB can't find it)</label>
        <input value={f.image} onChange={set("image")} placeholder="https://…" className={inputCls} />
      </div>

      <div>
        <label className={labelCls}>Subtitle for the player (.vtt or .srt link)</label>
        <input value={f.subtitleUrl} onChange={set("subtitleUrl")} placeholder="https://…/subtitle.vtt" className={inputCls} />
      </div>
      <div>
        <label className={labelCls}>Subtitle for download (.srt or .zip link, optional)</label>
        <input value={f.subtitleDownloadUrl} onChange={set("subtitleDownloadUrl")} placeholder="https://…/subtitle.srt" className={inputCls} />
        <p className="text-[11px] text-gray-500 mt-1">People download this as a .zip. If you leave it empty, the player subtitle is converted to .srt and zipped automatically.</p>
      </div>

      {isSeries ? (
        <p className="text-xs text-gray-400 bg-black/30 border border-white/10 rounded-xl px-4 py-3">
          After saving, use <b>Episodes</b> to add seasons and episodes (video link + downloads per episode).
        </p>
      ) : (
        <>
          <div>
            <label className={labelCls}>Video link (mp4, .m3u8 HLS or mega.nz/embed)</label>
            <input value={f.videoUrl} onChange={set("videoUrl")} placeholder="https://…" className={inputCls} />
          </div>
          <div>
            <label className={labelCls}>Quality links (optional)</label>
            <textarea value={f.qualityLinks} onChange={set("qualityLinks")} rows={3} placeholder={"1080p | https://…\n720p | https://…\n480p | https://…"} className={`${inputCls} resize-none font-mono text-xs`} />
            <p className="text-[11px] text-gray-500 mt-1">{QUALITY_HINT}</p>
          </div>
          <ProxyToggle checked={f.proxy} onChange={(c) => setF((p) => ({ ...p, proxy: c }))} />
          <AltServerFields value={f.alt} onChange={(k, v) => setF((p) => ({ ...p, alt: { ...p.alt, [k]: v } }))} />
          <div>
            <label className={labelCls}>Telegram stream code (video only, optional)</label>
            <input value={f.streamCode} onChange={set("streamCode")} placeholder="m_inception" className={inputCls} />
            <p className="text-[11px] text-gray-500 mt-1">Code from stream_files.json. If set, it is used instead of the video link.</p>
          </div>
          <div>
            <label className={labelCls}>Direct download servers</label>
            <textarea
              value={f.servers}
              onChange={set("servers")}
              rows={3}
              placeholder={"Server 1 | 1080p | 1.8 GB | https://…\nServer 2 | 720p | 900 MB | https://…"}
              className={`${inputCls} resize-none font-mono text-xs`}
            />
            <p className="text-[11px] text-gray-500 mt-1">One per line: Name | Quality | Size | Link</p>
          </div>
          <div>
            <label className={labelCls}>Telegram link (your bot)</label>
            <input value={f.telegramUrl} onChange={set("telegramUrl")} placeholder="https://t.me/YourBot?start=abc" className={inputCls} />
            <p className="text-[11px] text-gray-500 mt-1">The link that opens your bot. The bot then sends the files.</p>
          </div>
        </>
      )}

      {err && <p className="text-sm text-red-400 bg-red-500/10 border border-red-500/20 rounded-lg px-4 py-3">{err}</p>}

      <div className="flex gap-3">
        <button type="submit" disabled={saving} className={`${redBtn} flex-1`}>
          {saving ? "Saving…" : edit ? "Save changes" : "Add title"}
        </button>
        <button type="button" onClick={() => onDone()} className={ghostBtn}>
          Cancel
        </button>
      </div>
    </form>
  );
}

// ======================================================================
// TITLES: seasons + episodes of one series
// ======================================================================
function EpisodesManager({ title, onBack }) {
  const blank = { season: "1", ep: "1", name: "", duration: "", videoUrl: "", qualityLinks: "", streamCode: "", alt: { s2: "", s3: "", s4: "" }, proxy: false, subtitleUrl: "", subtitleDownloadUrl: "", servers: "", telegramUrl: "" };
  const [f, setF] = useState(blank);
  const [saving, setSaving] = useState(false);
  const [err, setErr] = useState("");
  const set = (k) => (e) => setF((p) => ({ ...p, [k]: e.target.value }));
  const seasons = title.seasons || [];

  const save = async (e) => {
    e.preventDefault();
    setErr("");
    const sNo = parseInt(f.season, 10);
    const eNo = parseInt(f.ep, 10);
    if (!(sNo >= 1) || !(eNo >= 1)) return setErr("Season and episode numbers must be 1 or more.");
    const links = parseQualityLinks(f.qualityLinks);
    const alt = altFrom(f.alt);
    if (!f.videoUrl.trim() && !f.streamCode.trim() && !Object.keys(links).length && !Object.keys(alt).length)
      return setErr("Enter a video link, quality links, a Telegram stream code, or a Server 2/3/4 link.");

    const direct = parseServers(f.servers);
    if (!validTelegram(f.telegramUrl.trim())) return setErr(TG_ERR);
    const episode = {
      number: eNo,
      title: f.name.trim() || `Episode ${eNo}`,
      duration: f.duration.trim(),
      videoUrl: f.videoUrl.trim(),
      videoLinks: Object.keys(links).length ? links : null,
      streamCode: f.streamCode.trim(),
      altServers: Object.keys(alt).length ? alt : null,
      proxy: !!f.proxy,
      subtitleUrl: f.subtitleUrl.trim(),
      subtitleDownloadUrl: f.subtitleDownloadUrl.trim(),
      downloads: direct.length || f.telegramUrl.trim() ? { direct, telegramUrl: f.telegramUrl.trim() } : null,
    };

    const next = seasons.map((s) => ({ ...s, episodes: [...s.episodes] }));
    let season = next.find((s) => s.number === sNo);
    if (!season) {
      season = { number: sNo, episodes: [] };
      next.push(season);
    }
    const i = season.episodes.findIndex((x) => x.number === eNo);
    if (i >= 0) season.episodes[i] = episode;
    else season.episodes.push(episode);
    season.episodes.sort((a, b) => a.number - b.number);
    next.sort((a, b) => a.number - b.number);

    setSaving(true);
    try {
      await updateDoc(doc(db, "titles", title.id), { seasons: next });
      setF({ ...blank, season: String(sNo), ep: String(eNo + 1) }); // ready for the next episode
    } catch (e2) {
      setErr(e2?.code || e2?.message || "Couldn't save.");
    } finally {
      setSaving(false);
    }
  };

  const removeEp = (sNo, eNo) => {
    if (!window.confirm(`Delete S${sNo} E${eNo}?`)) return;
    const next = seasons
      .map((s) => (s.number === sNo ? { ...s, episodes: s.episodes.filter((x) => x.number !== eNo) } : s))
      .filter((s) => s.episodes.length > 0);
    updateDoc(doc(db, "titles", title.id), { seasons: next }).catch(fail);
  };

  const loadEp = (sNo, ep) =>
    setF({
      season: String(sNo),
      ep: String(ep.number),
      name: ep.title || "",
      duration: ep.duration || "",
      videoUrl: ep.videoUrl || "",
      qualityLinks: qualityLinksToText(ep.videoLinks),
      streamCode: ep.streamCode || "",
      alt: { s2: ep.altServers?.s2 || "", s3: ep.altServers?.s3 || "", s4: ep.altServers?.s4 || "" },
      proxy: !!ep.proxy,
      subtitleUrl: ep.subtitleUrl || "",
      subtitleDownloadUrl: ep.subtitleDownloadUrl || "",
      servers: serversToText(ep.downloads?.direct),
      telegramUrl: ep.downloads?.telegramUrl || "",
    });

  return (
    <div className="space-y-5">
      <button onClick={onBack} className={ghostBtn}>
        ← Back to titles
      </button>
      <h3 className="font-black text-lg truncate">Episodes: {title.title}</h3>

      {seasons.length === 0 ? (
        <Empty>No episodes yet. Add the first one below.</Empty>
      ) : (
        seasons.map((s) => (
          <div key={s.number} className={`${cardCls} p-4 space-y-2`}>
            <p className="text-xs font-bold uppercase tracking-wider text-red-400">Season {s.number}</p>
            <ul className="space-y-1.5">
              {s.episodes.map((ep) => (
                <li key={ep.number} className="flex items-center gap-3 bg-black/30 rounded-xl px-3 py-2">
                  <span className="w-8 h-8 rounded-lg bg-red-600/20 text-red-400 text-sm font-black flex items-center justify-center flex-shrink-0">{ep.number}</span>
                  <span className="text-sm truncate flex-1">{ep.title}</span>
                  <button onClick={() => loadEp(s.number, ep)} className="text-xs text-gray-300 hover:text-white cursor-pointer">Edit</button>
                  <button onClick={() => removeEp(s.number, ep.number)} className="text-xs text-red-400 hover:text-red-300 cursor-pointer">Delete</button>
                </li>
              ))}
            </ul>
          </div>
        ))
      )}

      <form onSubmit={save} className={`${cardCls} p-5 space-y-4`}>
        <h4 className="font-bold">Add / update an episode</h4>
        <div className="grid grid-cols-2 gap-3">
          <div>
            <label className={labelCls}>Season *</label>
            <input value={f.season} onChange={(e) => setF((p) => ({ ...p, season: e.target.value.replace(/\D/g, "") }))} inputMode="numeric" className={inputCls} />
          </div>
          <div>
            <label className={labelCls}>Episode *</label>
            <input value={f.ep} onChange={(e) => setF((p) => ({ ...p, ep: e.target.value.replace(/\D/g, "") }))} inputMode="numeric" className={inputCls} />
          </div>
        </div>
        <div className="grid grid-cols-2 gap-3">
          <div>
            <label className={labelCls}>Episode title</label>
            <input value={f.name} onChange={set("name")} placeholder="Pilot" className={inputCls} />
          </div>
          <div>
            <label className={labelCls}>Duration</label>
            <input value={f.duration} onChange={set("duration")} placeholder="45m" className={inputCls} />
          </div>
        </div>
        <div>
          <label className={labelCls}>Video link (mp4, .m3u8 HLS or mega.nz/embed)</label>
          <input value={f.videoUrl} onChange={set("videoUrl")} placeholder="https://…" className={inputCls} />
        </div>
        <div>
          <label className={labelCls}>Quality links (optional)</label>
          <textarea value={f.qualityLinks} onChange={set("qualityLinks")} rows={3} placeholder={"1080p | https://…\n720p | https://…"} className={`${inputCls} resize-none font-mono text-xs`} />
          <p className="text-[11px] text-gray-500 mt-1">{QUALITY_HINT}</p>
        </div>
        <ProxyToggle checked={f.proxy} onChange={(c) => setF((p) => ({ ...p, proxy: c }))} />
        <AltServerFields value={f.alt} onChange={(k, v) => setF((p) => ({ ...p, alt: { ...p.alt, [k]: v } }))} />
        <div>
          <label className={labelCls}>Telegram stream code (video only, optional)</label>
          <input value={f.streamCode} onChange={set("streamCode")} placeholder="show_s1e1" className={inputCls} />
        </div>
        <div>
          <label className={labelCls}>Subtitle for the player (.vtt or .srt link)</label>
          <input value={f.subtitleUrl} onChange={set("subtitleUrl")} placeholder="https://…" className={inputCls} />
        </div>
        <div>
          <label className={labelCls}>Subtitle for download (.srt or .zip link, optional)</label>
          <input value={f.subtitleDownloadUrl} onChange={set("subtitleDownloadUrl")} placeholder="https://…/subtitle.srt" className={inputCls} />
          <p className="text-[11px] text-gray-500 mt-1">People download this as a .zip. If you leave it empty, the player subtitle is converted to .srt and zipped automatically.</p>
        </div>
        <div>
          <label className={labelCls}>Direct download servers</label>
          <textarea value={f.servers} onChange={set("servers")} rows={3} placeholder={"Server 1 | 720p | 400 MB | https://…"} className={`${inputCls} resize-none font-mono text-xs`} />
        </div>
        <div>
          <label className={labelCls}>Telegram link (your bot)</label>
          <input value={f.telegramUrl} onChange={set("telegramUrl")} placeholder="https://t.me/YourBot?start=abc" className={inputCls} />
        </div>
        {err && <p className="text-sm text-red-400 bg-red-500/10 border border-red-500/20 rounded-lg px-4 py-3">{err}</p>}
        <button type="submit" disabled={saving} className={`${redBtn} w-full`}>
          {saving ? "Saving…" : "Save episode"}
        </button>
      </form>
    </div>
  );
}

function TitlesPanel({ items, kind, seed, onSeedUsed }) {
  const isSeries = kind === "series";
  const [view, setView] = useState(seed ? { mode: "form" } : { mode: "list" }); // list | form | episodes (opens the form when it came from a request)
  const [q, setQ] = useState("");
  const current = view.id ? items.find((t) => t.id === view.id) : null;
  const mine = items.filter((t) => (t.type || "movie") === kind); // only this kind (newest first)
  const s = q.trim().toLowerCase();
  const list = mine.filter((t) => !s || (t.title || "").toLowerCase().includes(s) || (t.language || "").toLowerCase().includes(s));
  const noun = isSeries ? "TV series" : "movie";

  const remove = (t) =>
    window.confirm(`Delete "${t.title}"${t.type === "series" ? " and all its episodes" : ""}?`) && deleteDoc(doc(db, "titles", t.id)).catch(fail);

  if (view.mode === "form") {
    return (
      <TitleForm
        initial={current}
        defaultType={kind}
        seed={current ? null : seed}
        onDone={(next) => {
          onSeedUsed?.();
          // after adding a new series, jump to its episodes (newest title is first)
          if (next === "episodes-next") setView({ mode: "list", jumpNewest: true });
          else setView({ mode: "list" });
        }}
      />
    );
  }
  if (view.mode === "episodes" && current) {
    return <EpisodesManager title={current} onBack={() => setView({ mode: "list" })} />;
  }

  return (
    <div className="space-y-5">
      <div className="flex flex-col sm:flex-row gap-3">
        <input value={q} onChange={(e) => setQ(e.target.value)} placeholder={`Search ${noun}s…`} className={`${inputCls} sm:max-w-md`} />
        <span className="hidden sm:flex items-center text-sm text-gray-500">{mine.length} {noun}{mine.length === 1 ? "" : "s"}</span>
        <button onClick={() => setView({ mode: "form" })} className={`${redBtn} sm:ml-auto`}>
          + Add {noun}
        </button>
      </div>
      {view.jumpNewest && mine[0] && isSeries && (
        <button onClick={() => setView({ mode: "episodes", id: mine[0].id })} className="w-full bg-green-500/15 text-green-400 border border-green-500/30 rounded-xl px-4 py-3 text-sm font-bold cursor-pointer">
          ✓ Series saved. Add its episodes now →
        </button>
      )}
      <p className="text-xs text-gray-500">Everything you add or change here shows on the site straight away. ☆ Trending puts a title in the Top 10 and the home banner.</p>

      {list.length === 0 ? (
        <Empty>{mine.length === 0 ? `No ${noun}s yet. Tap “+ Add ${noun}” to add your first one.` : "Nothing matches your search."}</Empty>
      ) : (
        <ul className="grid gap-4 md:grid-cols-2 2xl:grid-cols-3 items-start">
          {list.map((t) => (
            <li key={t.id} className={`${cardCls} p-4 space-y-3`}>
              <div className="flex items-start gap-3">
                <div className="w-11 h-11 rounded-xl bg-gradient-to-br from-red-600/30 to-red-900/10 border border-red-600/30 flex items-center justify-center text-xl flex-shrink-0">
                  {isSeries ? "📺" : "🎬"}
                </div>
                <div className="min-w-0 flex-1">
                  <p className="font-bold truncate">
                    {t.title} {t.adult && <AdultBadge size="xs" className="ml-1 align-middle" />}
                  </p>
                  <p className="text-xs text-gray-400">
                    {isSeries ? `${t.status || "ongoing"} • ${(t.seasons || []).reduce((n, s2) => n + s2.episodes.length, 0)} episodes` : t.quality || "Movie"} • {t.language}
                  </p>
                </div>
                <span className="text-[11px] text-gray-500 flex-shrink-0">{when(t.createdAt)}</span>
              </div>
              <div className="flex gap-2 flex-wrap">
                {isSeries && (
                  <button onClick={() => setView({ mode: "episodes", id: t.id })} className={redBtn}>
                    Episodes
                  </button>
                )}
                <button onClick={() => setView({ mode: "form", id: t.id })} className={ghostBtn}>
                  Edit
                </button>
                {t.notice?.text && (
                  <button onClick={() => updateDoc(doc(db, "titles", t.id), { notice: null }).catch(fail)} className={ghostBtn}>
                    Clear message
                  </button>
                )}
                <button onClick={() => updateDoc(doc(db, "titles", t.id), { trending: !t.trending }).catch(fail)} className={ghostBtn}>
                  {t.trending ? "★ Trending" : "☆ Trending"}
                </button>
                <a href={`/?movie=${t.id}`} target="_blank" rel="noopener noreferrer" className={ghostBtn}>
                  View
                </a>
                <button onClick={() => remove(t)} className="bg-red-600/15 text-red-400 hover:bg-red-600 hover:text-white rounded-xl px-4 text-sm font-bold transition cursor-pointer">
                  Delete
                </button>
              </div>
            </li>
          ))}
        </ul>
      )}
    </div>
  );
}

// ======================================================================
// NOTIFY: push an announcement (site notification + optional Telegram)
// ======================================================================
function NotifyPanel() {
  const [title, setTitle] = useState("");
  const [body, setBody] = useState("");
  const [url, setUrl] = useState("/");
  const [alsoTelegram, setAlsoTelegram] = useState(false);
  const [sending, setSending] = useState(false);
  const [result, setResult] = useState(null);
  const [err, setErr] = useState("");

  const send = async (e) => {
    e.preventDefault();
    setErr("");
    setResult(null);
    if (!title.trim() || !body.trim()) return setErr("Title and message are required.");
    setSending(true);
    try {
      const token = await auth.currentUser.getIdToken();
      const r = await fetch("/api/push/send", {
        method: "POST",
        headers: { "Content-Type": "application/json", Authorization: `Bearer ${token}` },
        body: JSON.stringify({ title: title.trim(), body: body.trim(), url: url.trim() || "/", alsoTelegram }),
      });
      const j = await r.json();
      if (!r.ok || !j.ok) throw new Error(j.reason || "failed");
      setResult(j);
      setTitle("");
      setBody("");
    } catch (e2) {
      setErr(e2.message === "failed" ? "Couldn't send. Check VAPID / Telegram env vars are set." : e2.message);
    } finally {
      setSending(false);
    }
  };

  return (
    <form onSubmit={send} className={`${cardCls} p-5 space-y-4`}>
      <h3 className="font-black text-lg">Send a notification</h3>
      <p className="text-xs text-gray-500">
        Goes to everyone who enabled site notifications (the 🔔 icon). Tick the box below to also send it to everyone who connected
        Telegram.
      </p>
      <div>
        <label className={labelCls}>Title *</label>
        <input value={title} onChange={(e) => setTitle(e.target.value)} maxLength={60} placeholder="New on CineLabz!" className={inputCls} />
      </div>
      <div>
        <label className={labelCls}>Message *</label>
        <textarea value={body} onChange={(e) => setBody(e.target.value)} maxLength={180} rows={3} placeholder="Inception (2010) just got added." className={`${inputCls} resize-none`} />
      </div>
      <div>
        <label className={labelCls}>Link opened on tap</label>
        <input value={url} onChange={(e) => setUrl(e.target.value)} placeholder="/?movie=abc123" className={inputCls} />
      </div>
      <label className="flex items-center gap-3 text-sm font-semibold cursor-pointer bg-black/30 border border-white/10 rounded-xl p-4">
        <input type="checkbox" checked={alsoTelegram} onChange={(e) => setAlsoTelegram(e.target.checked)} className="w-4 h-4 accent-sky-400" />
        <span className="inline-flex items-center gap-2">
          <TelegramLogo className="w-4 h-4 text-sky-400" /> Also send to Telegram
        </span>
      </label>
      {err && <p className="text-sm text-red-400 bg-red-500/10 border border-red-500/20 rounded-lg px-4 py-3">{err}</p>}
      {result && (
        <p className="text-sm text-green-400 bg-green-500/10 border border-green-500/20 rounded-lg px-4 py-3">
          ✓ Sent to {result.push.sent} browser{result.push.sent === 1 ? "" : "s"}
          {alsoTelegram ? `, ${result.telegram.sent} on Telegram` : ""}.
        </p>
      )}
      <button type="submit" disabled={sending} className={`${redBtn} w-full`}>
        {sending ? "Sending…" : "Send notification"}
      </button>
    </form>
  );
}

// ======================================================================
// MESSAGES: "Contact us" conversations + reply (user gets a push / Telegram notification)
// ======================================================================
function MessagesPanel({ items }) {
  const [openUid, setOpenUid] = useState(null);
  const [text, setText] = useState("");
  const [sending, setSending] = useState(false);
  const [note, setNote] = useState("");

  const threads = useMemo(() => {
    const m = {};
    items.forEach((x) => {
      m[x.uid] = m[x.uid] || [];
      m[x.uid].push(x);
    });
    return Object.entries(m)
      .map(([uid, list]) => {
        list.sort((a, b) => secs(a.createdAt) - secs(b.createdAt));
        const last = list[list.length - 1];
        const first = list.find((x) => x.from === "user") || list[0];
        return { uid, list, last, name: first.userName || "User", email: first.userEmail || "", photo: first.photoURL || "", unread: last.from === "user" };
      })
      .sort((a, b) => secs(b.last.createdAt) - secs(a.last.createdAt));
  }, [items]);

  const t = threads.find((x) => x.uid === openUid) || null;

  const reply = async (e) => {
    e.preventDefault();
    const clean = text.trim();
    if (!clean || !t) return;
    setSending(true);
    setNote("");
    try {
      await addDoc(collection(db, "messages"), { uid: t.uid, from: "admin", userName: "Admin", text: clean.slice(0, 1000), createdAt: serverTimestamp() });
      setText("");
      let msg = "✓ Reply sent.";
      try {
        const token = await auth.currentUser.getIdToken();
        const r = await fetch("/api/notify", {
          method: "POST",
          headers: { "Content-Type": "application/json", Authorization: `Bearer ${token}` },
          body: JSON.stringify({ event: "contactReply", uid: t.uid, text: clean }),
        });
        const j = await r.json().catch(() => ({}));
        if (j.ok) {
          const parts = [];
          if (j.push) parts.push(`${j.push} device${j.push === 1 ? "" : "s"} (notification)`);
          msg = parts.length ? `✓ Reply sent. Notification pushed to ${parts.join(" + ")}.` : "✓ Reply sent. (This user hasn't turned on notifications, so no push was sent.)";
        }
      } catch {
        /* the reply itself is saved */
      }
      setNote(msg);
    } catch (e2) {
      fail(e2);
    } finally {
      setSending(false);
    }
  };

  const removeThread = (x) =>
    window.confirm(`Delete the whole conversation with ${x.name}?`) &&
    Promise.all(x.list.map((m) => deleteDoc(doc(db, "messages", m.id))))
      .then(() => setOpenUid(null))
      .catch(fail);

  const pane = t ? (
      <div className="space-y-4">
        <div className="flex items-center gap-2">
          <button onClick={() => { setOpenUid(null); setNote(""); }} className={`${ghostBtn} xl:hidden`}>← All messages</button>
          <button onClick={() => removeThread(t)} className="ml-auto bg-red-600/15 text-red-400 hover:bg-red-600 hover:text-white rounded-xl px-4 py-2.5 text-sm font-bold transition cursor-pointer">Delete</button>
        </div>
        <div className="flex items-center gap-3">
          <Avatar name={t.name} photo={t.photo} />
          <div className="min-w-0">
            <p className="font-bold truncate">{t.name}</p>
            <p className="text-xs text-gray-400 truncate">{t.email}</p>
          </div>
        </div>

        <div className={`${cardCls} p-4 space-y-3 max-h-[28rem] xl:max-h-[58vh] overflow-y-auto`}>
          {t.list.map((m) =>
            m.from === "admin" ? (
              <div key={m.id} className="flex justify-end">
                <div className="max-w-[85%]">
                  <div className="bg-red-600 rounded-2xl rounded-br-md px-4 py-2.5">
                    <p className="text-[10px] font-black uppercase tracking-wider text-red-200 mb-0.5">You (Admin)</p>
                    <p className="text-sm whitespace-pre-wrap break-words">{m.text}</p>
                  </div>
                  <p className="text-[10px] text-gray-500 mt-1 text-right">{when(m.createdAt)}</p>
                </div>
              </div>
            ) : (
              <div key={m.id} className="max-w-[85%]">
                <div className="bg-neutral-800 rounded-2xl rounded-bl-md px-4 py-2.5">
                  <p className="text-sm whitespace-pre-wrap break-words">{m.text}</p>
                </div>
                <p className="text-[10px] text-gray-500 mt-1">{when(m.createdAt)}</p>
              </div>
            )
          )}
        </div>

        {note && <p className="text-xs font-semibold text-sky-300 bg-sky-400/10 border border-sky-400/30 rounded-xl px-4 py-2.5">{note}</p>}
        <form onSubmit={reply} className="space-y-2">
          <textarea value={text} onChange={(e) => setText(e.target.value)} maxLength={1000} rows={3} placeholder={`Reply to ${t.name}…`} className={`${inputCls} resize-none`} />
          <button type="submit" disabled={sending} className={`${redBtn} w-full`}>{sending ? "Sending…" : "Send reply"}</button>
        </form>
      </div>
  ) : (
    <div className={`${cardCls} hidden xl:flex items-center justify-center text-sm text-gray-500 min-h-[16rem]`}>Select a conversation</div>
  );

  const listEl =
    threads.length === 0 ? (
      <Empty>No messages yet.</Empty>
    ) : (
      <ul className="space-y-2.5">
        {threads.map((x) => (
          <li key={x.uid}>
            <button
              onClick={() => setOpenUid(x.uid)}
              className={`${cardCls} w-full text-left p-4 flex items-center gap-3 hover:border-red-600/50 transition cursor-pointer ${x.uid === openUid ? "!border-red-600/70 !from-red-600/15" : ""}`}
            >
              <Avatar name={x.name} photo={x.photo} />
              <div className="min-w-0 flex-1">
                <p className="font-bold text-sm truncate">
                  {x.name} {x.unread && <span className="ml-1 text-[10px] bg-red-600 text-white px-2 py-0.5 rounded-full align-middle">NEW</span>}
                </p>
                <p className="text-xs text-gray-400 truncate">{x.last.from === "admin" ? "You: " : ""}{x.last.text}</p>
              </div>
              <span className="text-[10px] text-gray-500 flex-shrink-0">{when(x.last.createdAt)}</span>
            </button>
          </li>
        ))}
      </ul>
    );

  return (
    <div className="xl:grid xl:grid-cols-[24rem_minmax(0,1fr)] xl:gap-6 items-start">
      <div className={t ? "hidden xl:block" : ""}>{listEl}</div>
      <div className={t ? "" : "hidden xl:block"}>{pane}</div>
    </div>
  );
}

// ======================================================================
// DASHBOARD
// ======================================================================
function DashBlock({ title, go, goLabel, children }) {
  return (
    <div className={`${cardCls} p-5`}>
      <div className="flex items-center justify-between mb-4">
        <h3 className="font-black">{title}</h3>
        <button onClick={go} className="text-xs font-semibold text-red-400 hover:text-red-300 cursor-pointer">{goLabel} →</button>
      </div>
      {children}
    </div>
  );
}

function DashboardPanel({ requests, comments, users, titles, messages, go }) {
  const lastByUser = {};
  messages.forEach((x) => {
    if (!lastByUser[x.uid] || secs(x.createdAt) >= secs(lastByUser[x.uid].createdAt)) lastByUser[x.uid] = x;
  });
  const lastMsgs = Object.values(lastByUser).sort((a, b) => secs(b.createdAt) - secs(a.createdAt)).slice(0, 5);
  const pend = requests.filter((r) => (r.status || "pending") === "pending").length;
  const stats = [
    ["Users", users.length, "👥", "users", "from-sky-500/25"],
    ["Pending requests", pend, "🎯", "requests", "from-yellow-500/25"],
    ["Comments", comments.length, "🗨️", "comments", "from-purple-500/25"],
    ["Movies", titles.filter((t) => (t.type || "movie") === "movie").length, "🎬", "movies", "from-red-500/30"],
    ["TV series", titles.filter((t) => t.type === "series").length, "📺", "series", "from-orange-500/25"],
  ];
  const none = <p className="text-sm text-gray-500 py-4 text-center">Nothing yet.</p>;

  return (
    <div className="space-y-6">
      <div className="grid grid-cols-2 xl:grid-cols-5 gap-4">
        {stats.map(([label, n, icon, tab, grad]) => (
          <button key={label} onClick={() => go(tab)} className={`${cardCls} p-5 sm:p-6 text-left hover:border-red-600/50 transition cursor-pointer relative overflow-hidden group`}>
            <div className={`absolute -top-10 -right-10 w-32 h-32 rounded-full bg-gradient-to-br ${grad} to-transparent blur-xl opacity-70 group-hover:opacity-100 transition`} />
            <p className="relative text-red-400">{emojiIcon(icon, "w-8 h-8")}</p>
            <p className="text-3xl sm:text-4xl font-black mt-2 relative">{n}</p>
            <p className="text-xs text-gray-400 mt-1 relative">{label}</p>
          </button>
        ))}
      </div>

      <div className="flex flex-wrap gap-3">
        <button onClick={() => go("movies")} className={redBtn}>+ Add movie</button>
        <button onClick={() => go("series")} className={redBtn}>+ Add TV series</button>
        <button onClick={() => go("notify")} className={ghostBtn}><CuteText>🔔 Send notification</CuteText></button>
        <button onClick={() => go("popup")} className={ghostBtn}><CuteText>📢 Startup popup</CuteText></button>
      </div>

      <div className="grid gap-6 xl:grid-cols-3">
        <DashBlock title="Latest requests" go={() => go("requests")} goLabel="All requests">
          {requests.length === 0 ? none : (
            <ul className="space-y-3">
              {requests.slice(0, 5).map((r) => (
                <li key={r.id} className="flex items-center gap-3">
                  <div className="min-w-0 flex-1">
                    <p className="text-sm font-semibold truncate">{r.title} {r.year && <span className="text-gray-500 font-normal">({r.year})</span>}</p>
                    <p className="text-[11px] text-gray-500 truncate">{r.userName || r.userEmail}</p>
                  </div>
                  <span className={`text-[10px] font-bold uppercase tracking-wider px-2 py-0.5 rounded-full border flex-shrink-0 ${STATUS_STYLES[r.status] || STATUS_STYLES.pending}`}>{r.status || "pending"}</span>
                </li>
              ))}
            </ul>
          )}
        </DashBlock>

        <DashBlock title="Latest messages" go={() => go("messages")} goLabel="All messages">
          {lastMsgs.length === 0 ? none : (
            <ul className="space-y-3">
              {lastMsgs.map((m) => (
                <li key={m.uid} className="flex items-center gap-3">
                  <Avatar name={m.userName} photo={m.photoURL} size="w-8 h-8" />
                  <div className="min-w-0 flex-1">
                    <p className="text-sm font-semibold truncate">{m.from === "admin" ? "You" : m.userName}</p>
                    <p className="text-[11px] text-gray-500 truncate">{m.text}</p>
                  </div>
                  {m.from === "user" && <span className="text-[10px] bg-red-600 px-2 py-0.5 rounded-full font-bold">NEW</span>}
                </li>
              ))}
            </ul>
          )}
        </DashBlock>

        <DashBlock title="Latest comments" go={() => go("comments")} goLabel="All comments">
          {comments.length === 0 ? none : (
            <ul className="space-y-3">
              {comments.slice(0, 5).map((c) => (
                <li key={c.id} className="flex items-center gap-3">
                  <Avatar name={c.userName} photo={c.photoURL} admin={!!c.isAdmin} size="w-8 h-8" />
                  <div className="min-w-0 flex-1">
                    <p className="text-sm font-semibold truncate">{c.userName}</p>
                    <p className="text-[11px] text-gray-500 truncate">{c.text}</p>
                  </div>
                </li>
              ))}
            </ul>
          )}
        </DashBlock>
      </div>
    </div>
  );
}

// ======================================================================
// POPUP: message shown to visitors when they open the site (once a day)
// ======================================================================
function PopupPanel() {
  const [f, setF] = useState({ enabled: false, title: "", message: "", buttonText: "", buttonUrl: "" });
  const [loaded, setLoaded] = useState(false);
  const [saving, setSaving] = useState(false);
  const [note, setNote] = useState("");
  const [err, setErr] = useState("");
  const set = (k) => (e) => setF((p) => ({ ...p, [k]: e.target.value }));

  useEffect(() => {
    getDoc(doc(db, "settings", "popup"))
      .then((snap) => {
        const d = snap.data();
        if (d) setF({ enabled: !!d.enabled, title: d.title || "", message: d.message || "", buttonText: d.buttonText || "", buttonUrl: d.buttonUrl || "" });
      })
      .catch(() => {})
      .finally(() => setLoaded(true));
  }, []);

  const save = async (e) => {
    e.preventDefault();
    setErr("");
    setNote("");
    if (f.enabled && !f.message.trim()) return setErr("Write the message first (or turn the popup off).");
    if (f.buttonUrl.trim() && !/^(https?:\/\/|\/)/i.test(f.buttonUrl.trim())) return setErr("The button link must start with https:// or /");
    setSaving(true);
    try {
      await setDoc(
        doc(db, "settings", "popup"),
        {
          enabled: f.enabled,
          title: f.title.trim().slice(0, 80),
          message: f.message.trim().slice(0, 600),
          buttonText: f.buttonText.trim().slice(0, 30),
          buttonUrl: f.buttonUrl.trim(),
          updatedAt: serverTimestamp(),
        },
        { merge: true }
      );
      setNote(f.enabled ? "✓ Saved. Visitors will see it the next time they open the site." : "✓ Saved. The popup is turned off.");
    } catch (e2) {
      setErr(e2.code === "permission-denied" ? "Blocked by Firestore rules. Publish the latest firestore.rules." : e2.message || "Couldn't save.");
    } finally {
      setSaving(false);
    }
  };

  if (!loaded) return <div className={`${cardCls} h-48 animate-pulse`} />;
  return (
    <div className="grid gap-6 xl:grid-cols-2 items-start">
      <form onSubmit={save} className={`${cardCls} p-5 sm:p-7 space-y-4`}>
        <h3 className="font-black text-lg">Startup popup</h3>
        <p className="text-xs text-gray-500">Shown when someone opens the website, at most once a day per device. If you change the message it is shown again straight away.</p>

        <label className="flex items-center justify-between gap-3 bg-black/30 border border-white/10 rounded-xl p-4 cursor-pointer">
          <span className="text-sm font-semibold">Show the popup</span>
          <input type="checkbox" checked={f.enabled} onChange={(e) => setF((p) => ({ ...p, enabled: e.target.checked }))} className="w-5 h-5 accent-red-600" />
        </label>
        <div>
          <label className={labelCls}>Title</label>
          <input value={f.title} onChange={set("title")} maxLength={80} placeholder="Important notice" className={inputCls} />
        </div>
        <div>
          <label className={labelCls}>Message *</label>
          <textarea value={f.message} onChange={set("message")} maxLength={600} rows={5} placeholder="Write your message here…" className={`${inputCls} resize-none`} />
        </div>
        <div className="grid sm:grid-cols-2 gap-3">
          <div>
            <label className={labelCls}>Button text (optional)</label>
            <input value={f.buttonText} onChange={set("buttonText")} maxLength={30} placeholder="Join Telegram" className={inputCls} />
          </div>
          <div>
            <label className={labelCls}>Button link (optional)</label>
            <input value={f.buttonUrl} onChange={set("buttonUrl")} placeholder="https://t.me/…" className={inputCls} />
          </div>
        </div>
        {err && <p className="text-sm text-red-400 bg-red-500/10 border border-red-500/20 rounded-lg px-4 py-3">{err}</p>}
        {note && <p className="text-sm text-green-400 bg-green-500/10 border border-green-500/20 rounded-lg px-4 py-3">{note}</p>}
        <button type="submit" disabled={saving} className={`${redBtn} w-full`}>{saving ? "Saving…" : "Save"}</button>
      </form>

      <div className={`${cardCls} p-5 sm:p-7`}>
        <p className="text-[11px] font-bold uppercase tracking-wider text-gray-400 mb-4">Preview</p>
        <div className="rounded-2xl bg-black/60 border border-white/10 p-4 sm:p-8 flex justify-center">
          <PopupCard pop={{ ...f, message: f.message || "Your message will look like this." }} />
        </div>
      </div>
    </div>
  );
}

// ======================================================================
// PAGE
// ======================================================================
export default function AdminPage() {
  const { user, loading, error, signIn, signOutUser } = useAuth();
  const isAdmin = !!user && isAdminEmail(user.email);

  const [tab, setTab] = useState("dashboard");
  const [seed, setSeed] = useState(null); // a request that is being turned into a title
  const [data, setData] = useState({ requests: [], comments: [], users: [], titles: [], messages: [] });
  const [dbError, setDbError] = useState("");

  // Live data (only after we know this is the admin)
  useEffect(() => {
    if (!isAdmin || !db) return;
    const unsubs = ["requests", "comments", "users", "titles", "messages"].map((name) =>
      onSnapshot(
        collection(db, name),
        (snap) => setData((p) => ({ ...p, [name]: snap.docs.map((d) => ({ ...d.data(), id: d.id })) })),
        (err) => setDbError(`${name}: ${err.code}`)
      )
    );
    return () => unsubs.forEach((u) => u());
  }, [isAdmin]);

  const requests = useMemo(() => [...data.requests].sort((a, b) => secs(b.createdAt) - secs(a.createdAt)), [data.requests]);
  const comments = useMemo(() => [...data.comments].sort((a, b) => secs(b.createdAt) - secs(a.createdAt)), [data.comments]);
  const users = useMemo(() => [...data.users].sort((a, b) => secs(b.lastLogin) - secs(a.lastLogin)), [data.users]);
  const titles = useMemo(() => [...data.titles].sort((a, b) => secs(b.createdAt) - secs(a.createdAt)), [data.titles]);
  const titleName = useMemo(() => {
    const m = {};
    staticMovies.forEach((x) => (m[String(x.id)] = x.title));
    data.titles.forEach((x) => (m[String(x.id)] = x.title));
    return m;
  }, [data.titles]);

  const pending = requests.filter((r) => (r.status || "pending") === "pending").length;
  // conversations where the user wrote last (waiting for your reply)
  const unreadMessages = useMemo(() => {
    const last = {};
    data.messages.forEach((x) => {
      if (!last[x.uid] || secs(x.createdAt) >= secs(last[x.uid].createdAt)) last[x.uid] = x;
    });
    return Object.values(last).filter((x) => x.from === "user").length;
  }, [data.messages]);

  // ----- gates -----
  const Shell = ({ children }) => (
    <div className="min-h-screen bg-[#0a0a0a] text-white font-sans flex items-center justify-center p-4">{children}</div>
  );

  if (loading) return <Shell><p className="text-gray-400 text-sm">Loading…</p></Shell>;

  if (!user)
    return (
      <Shell>
        <div className={`${cardCls} p-8 max-w-sm w-full text-center space-y-4`}>
          <div className="mx-auto w-14 h-14 rounded-2xl bg-red-600 flex items-center justify-center text-2xl"><CuteText>🛠️</CuteText></div>
          <h1 className="text-2xl font-black">CineLabz Admin</h1>
          <p className="text-sm text-gray-400">Sign in with the admin Google account.</p>
          <button onClick={signIn} className={`${redBtn} w-full`}>Continue with Google</button>
          {error && <p className="text-xs text-red-400">{error}</p>}
        </div>
      </Shell>
    );

  if (!isAdmin)
    return (
      <Shell>
        <div className={`${cardCls} p-8 max-w-sm w-full text-center space-y-4`}>
          <h1 className="text-xl font-black">Access denied</h1>
          <p className="text-sm text-gray-400 break-words">{user.email} is not an admin account.</p>
          <div className="flex gap-3 justify-center">
            <a href="/" className={ghostBtn}>Back to site</a>
            <button onClick={signOutUser} className={redBtn}>Sign out</button>
          </div>
        </div>
      </Shell>
    );

  const NAV = [
    ["dashboard", "Dashboard", "🏠", 0],
    ["movies", "Movies", "🎬", 0],
    ["series", "TV Series", "📺", 0],
    ["requests", "Requests", "🎯", pending],
    ["messages", "Messages", "💬", unreadMessages],
    ["comments", "Comments", "🗨️", 0],
    ["users", "Users", "👥", 0],
    ["notify", "Notify", "🔔", 0],
    ["popup", "Popup", "📢", 0],
  ];
  const HEAD = {
    dashboard: ["Overview", "Dashboard"],
    movies: ["Content", "Movies"],
    series: ["Content", "TV Series"],
    requests: ["People", "Requests"],
    messages: ["People", "Messages"],
    comments: ["People", "Comments"],
    users: ["People", "Users"],
    notify: ["Announcements", "Send a notification"],
    popup: ["Announcements", "Startup popup"],
  };

  const NavButton = ({ id, label, icon, badge, compact }) => (
    <button
      onClick={() => setTab(id)}
      className={
        compact
          ? `px-4 py-2 rounded-full text-sm font-bold whitespace-nowrap cursor-pointer transition ${tab === id ? "bg-red-600 text-white" : "bg-white/10 text-gray-300 hover:bg-white/20"}`
          : `w-full flex items-center gap-3 px-4 py-3 rounded-xl text-sm font-semibold transition cursor-pointer ${tab === id ? "bg-red-600 text-white shadow-lg shadow-red-600/30" : "text-gray-300 hover:bg-white/10"}`
      }
    >
      {!compact && <span className="w-6 flex justify-center">{emojiIcon(icon, "w-5 h-5")}</span>}
      <span className={compact ? "" : "flex-1 text-left"}>{label}</span>
      {badge > 0 && <span className={`text-[11px] font-black rounded-full px-2 py-0.5 ${compact || tab === id ? "bg-white text-red-600" : "bg-red-600 text-white"}`}>{badge}</span>}
    </button>
  );

  return (
    <div className="min-h-screen bg-[#07070b] text-white font-sans relative">
      <div
        className="pointer-events-none fixed inset-0"
        style={{ background: "radial-gradient(60rem 30rem at 8% -10%, rgba(220,38,38,0.20), transparent), radial-gradient(40rem 25rem at 100% 0%, rgba(220,38,38,0.08), transparent)" }}
      />
      <div className="relative flex min-h-screen">
        {/* sidebar (computer) */}
        <aside className="hidden lg:flex w-72 shrink-0 flex-col sticky top-0 h-screen border-r border-white/10 bg-black/40 backdrop-blur-xl p-5">
          <div className="px-2 py-3 mb-4">
            <h1 className="font-black text-2xl tracking-tight">
              <span className="text-red-600">Cine</span>Labz
            </h1>
            <p className="text-[11px] uppercase tracking-[0.2em] text-gray-500 mt-0.5">Admin panel</p>
          </div>
          <nav className="space-y-1.5 flex-1 overflow-y-auto">
            {NAV.map(([id, label, icon, badge]) => (
              <NavButton key={id} id={id} label={label} icon={icon} badge={badge} />
            ))}
          </nav>
          <div className="pt-4 mt-4 border-t border-white/10 space-y-3">
            <div className="flex items-center gap-3 px-1">
              <Avatar name={user.displayName || user.email} photo={user.photoURL} size="w-10 h-10" />
              <div className="min-w-0">
                <p className="text-sm font-bold truncate">{user.displayName || "Admin"}</p>
                <p className="text-[11px] text-gray-500 truncate">{user.email}</p>
              </div>
            </div>
            <div className="flex gap-2">
              <a href="/" className={`${ghostBtn} flex-1 text-center`}>← Site</a>
              <button onClick={signOutUser} className="flex-1 bg-red-600/15 text-red-400 hover:bg-red-600 hover:text-white rounded-xl px-4 py-2.5 text-sm font-bold transition cursor-pointer">Sign out</button>
            </div>
          </div>
        </aside>

        <div className="flex-1 min-w-0 flex flex-col">
          {/* header (phone) */}
          <header className="lg:hidden sticky top-0 z-30 bg-[#07070b]/90 backdrop-blur-xl border-b border-white/10">
            <div className="px-4 py-3 flex items-center gap-3">
              <h1 className="font-black text-lg mr-auto">
                <span className="text-red-600">Cine</span>Labz Admin
              </h1>
              <a href="/" className="text-xs text-gray-300 hover:text-white">← Site</a>
              <Avatar name={user.displayName || user.email} photo={user.photoURL} size="w-8 h-8" />
              <button onClick={signOutUser} className="text-xs text-red-400 hover:text-red-300 cursor-pointer">Sign out</button>
            </div>
            <div className="px-4 pb-3 flex gap-2 overflow-x-auto">
              {NAV.map(([id, label, icon, badge]) => (
                <NavButton key={id} id={id} label={label} icon={icon} badge={badge} compact />
              ))}
            </div>
          </header>

          <main className="flex-1 w-full px-4 sm:px-6 lg:px-10 2xl:px-14 py-6 lg:py-10 pb-20 space-y-6">
            <div>
              <p className="text-red-500 font-bold text-xs uppercase tracking-widest">{HEAD[tab][0]}</p>
              <h2 className="text-2xl lg:text-4xl font-black mt-1">{HEAD[tab][1]}</h2>
            </div>

            {dbError && (
              <p className="text-sm text-red-400 bg-red-500/10 border border-red-500/20 rounded-xl px-4 py-3">
                Can't load ({dbError}). Publish firestore.rules and check the admin email matches in both places.
              </p>
            )}

            {tab === "dashboard" && <DashboardPanel requests={requests} comments={comments} users={users} titles={titles} messages={data.messages} go={setTab} />}
            {tab === "requests" && (
              <RequestsPanel
                items={requests}
                users={users}
                onCreate={(r) => {
                  setSeed({ title: r.title, year: r.year ? Number(r.year) : "", tmdbId: r.tmdbId || "", language: r.language });
                  setTab(r.type === "series" ? "series" : "movies");
                }}
              />
            )}
            {tab === "comments" && <CommentsPanel items={comments} titleName={titleName} adminUser={user} />}
            {tab === "users" && <UsersPanel items={users} />}
            {tab === "movies" && <TitlesPanel items={titles} kind="movie" seed={seed} onSeedUsed={() => setSeed(null)} />}
            {tab === "series" && <TitlesPanel items={titles} kind="series" seed={seed} onSeedUsed={() => setSeed(null)} />}
            {tab === "notify" && <NotifyPanel />}
            {tab === "popup" && <PopupPanel />}
            {tab === "messages" && <MessagesPanel items={data.messages} />}
          </main>
        </div>
      </div>
    </div>
  );
}