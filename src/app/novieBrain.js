// src/app/novieBrain.js : Novie's "brain". Plain functions (no AI service, no cost):
//   reply(text, { items, lang }) -> { en, si, cards?, chips?, actions? }
// It answers common questions (English / Singlish / Sinhala), searches your catalogue
// and recommends titles by language / genre / type.

export const norm = (s) =>
  String(s || "")
    .toLowerCase()
    .replace(/[^\p{L}\p{M}\p{N}\s+-]/gu, " ")
    .replace(/\s+/g, " ")
    .trim();

const esc = (s) => s.replace(/[.*+?^${}()|[\]\\-]/g, "\\$&");
const has = (t, kw) => (/^[a-z0-9 +-]{1,4}$/.test(kw) ? new RegExp(`(^|\\s)${esc(kw)}(\\s|$)`).test(t) : t.includes(kw));

const LANGS = { english: "English", tamil: "Tamil", hindi: "Hindi", telugu: "Telugu", malayalam: "Malayalam", kannada: "Kannada", korean: "Korean", sinhala: "Sinhala" };
const GENRES = ["action", "sci-fi", "thriller", "adventure", "drama", "crime", "fantasy", "comedy", "horror", "romance", "animation", "mystery", "family", "war", "documentary"];
const GENRE_ALIAS = { scifi: "sci-fi", "science fiction": "sci-fi", funny: "comedy", scary: "horror", love: "romance", cartoon: "animation", anime: "animation", kids: "family" };

export function parseFilters(t) {
  const f = { language: null, genre: null, type: null };
  for (const [k, v] of Object.entries(LANGS)) if (has(t, k)) f.language = v;
  for (const g of GENRES) if (has(t, g)) f.genre = g;
  for (const [a, g] of Object.entries(GENRE_ALIAS)) if (has(t, a)) f.genre = g;
  if (/\b(series|tv|show|shows|season)\b/.test(t)) f.type = "series";
  else if (/\b(movie|movies|film|films)\b/.test(t)) f.type = "movie";
  return f;
}

const rating = (m) => parseFloat(m.rating) || 0;

export function searchCatalog(items, query, limit = 5) {
  const q = norm(query);
  if (!q) return [];
  const words = q.split(" ").filter((w) => w.length > 1);
  return items
    .map((m) => {
      const title = norm(m.title);
      const meta = norm(`${m.category || ""} ${(m.genres || []).join(" ")}`);
      let s = 0;
      if (title === q) s += 100;
      if (title.includes(q)) s += 60;
      words.forEach((w) => {
        if (title.includes(w)) s += 12;
        if (meta.includes(w)) s += 3;
        if (norm(m.language).includes(w)) s += 3;
        if ((m.castList || []).some((a) => norm(a.name).includes(w))) s += 6;
      });
      return { m, s };
    })
    .filter((x) => x.s >= 12)
    .sort((a, b) => b.s - a.s)
    .slice(0, limit)
    .map((x) => x.m);
}

export function recommend(items, f, limit = 6) {
  return items
    .filter((m) => {
      if (f.language && norm(m.language) !== norm(f.language)) return false;
      if (f.type && (m.type || "movie") !== f.type) return false;
      if (f.genre && !norm(`${m.category || ""} ${(m.genres || []).join(" ")}`).includes(f.genre)) return false;
      return true;
    })
    .sort((a, b) => rating(b) - rating(a))
    .slice(0, limit);
}

// ---------------------------------------------------------------- answers
const T = (en, si) => ({ en, si });
export const QUICK = [
  T("How do I request a movie?", "Movie එකක් request කරන්නේ කොහොමද?"),
  T("Video is not playing", "Video එක play වෙන්නේ නැහැ"),
  T("Recommend something", "මොනවා හරි බලන්න යෝජනා කරන්න"),
  T("What's new?", "අලුත් මොනවාද?"),
  T("Contact admin", "Admin ට කතා කරන්න"),
];

const INTENTS = [
  {
    id: "greet",
    kw: ["hi", "hello", "hey", "hii", "hola", "good morning", "good evening", "ආයුබෝවන්", "හායි", "හෙලෝ", "කොහොමද"],
    short: true,
    en: "Hi! 👋 I'm Novie, your CineLabz guide. I can find movies, recommend something to watch and answer questions about the site. What do you need?",
    si: "හායි! 👋 මම Novie, CineLabz ගයිඩ්. චිත්‍රපට හොයන්න, බලන්න යෝජනා කරන්න, site එක ගැන ප්‍රශ්න වලට උත්තර දෙන්න මට පුළුවන්. ඔයාට මොනවද ඕන?",
    chips: [T("Recommend something", "යෝජනා කරන්න"), T("What's new?", "අලුත් මොනවාද?"), T("How do I request a movie?", "Request කරන හැටි")],
  },
  {
    id: "who",
    kw: ["who are you", "your name", "what can you do", "novie", "ඔයා කවුද", "නම මොකක්ද"],
    en: "I'm Novie, CineLabz's virtual assistant 🎬. I'm not a human, but I know the site well: I can search titles, suggest films by language or genre, explain downloads, subtitles and notifications, and send you to the admin when I can't help.",
    si: "මම Novie, CineLabz හි virtual සහායක 🎬. මම මිනිහෙක් නෙමෙයි, ඒත් site එක හොඳට දන්නවා: titles හොයන්න, භාෂාව / genre අනුව යෝජනා කරන්න, download, subtitles, notifications ගැන කියලා දෙන්න, මට බැරි දේවල් වලට admin ළඟට යවන්නත් පුළුවන්.",
  },
  {
    id: "request",
    kw: ["request", "add movie", "add a movie", "add series", "not available", "can't find", "cant find", "not found", "missing", "want a movie", "ඉල්ලීම", "ඉල්ලන්න", "request කරන්න"],
    en: "To request a movie or series: sign in with Google, open **Request**, search the title (it comes from TMDB with the poster), tap it and press Send. If it's already on CineLabz I'll tell you. You can follow its status there, and on Telegram if you connect it.",
    si: "Movie / series එකක් request කරන්න: Google එකෙන් sign in වෙලා, **Request** පිටුවට ගිහින් නම search කරන්න (TMDB එකෙන් poster එකත් එක්ක එනවා), ඒක ඔබලා Send කරන්න. දැනටමත් CineLabz එකේ තියෙනවා නම් ඒක පෙන්නනවා. Status එක එතනින් බලන්න පුළුවන්, Telegram connect කළොත් එතනටත් එනවා.",
    actions: [{ id: "request", label: T("Open Request page", "Request පිටුව") }],
  },
  {
    id: "download",
    kw: ["download", "direct", "zip", "save movie", "බාගත", "බාගන්න", "ඩවුන්ලෝඩ්"],
    en: "Under the player tap **Download**. **Direct** opens a list of servers (and a subtitle .zip with an .srt inside). **Telegram** opens our bot, which sends you the files.",
    si: "Player එකට යටින් **Download** ඔබන්න. **Direct** ඔබුවාම servers ලැයිස්තුවක් (සහ .srt එකක් තියෙන subtitle .zip එකක්) එනවා. **Telegram** ඔබුවාම අපේ bot ළඟට ගිහින් files එවනවා.",
  },
  {
    id: "subtitles",
    kw: ["subtitle", "subtitles", "srt", "vtt", "captions", "උපසිරැසි", "සබ්", "sub sync", "sync"],
    en: "Subtitles show automatically when a film has them. Tap the ⚙ in the player to change **size**, **position**, the **dark box**, or **sync** (+/- seconds if they are early or late). The CC button turns them on/off. You can also download them from Download → Direct.",
    si: "Subtitles තියෙන films වල ඉබේම පේනවා. Player එකේ ⚙ ඔබලා **size**, **position**, **dark box**, **sync** (කලින් / පස්සේ නම් තත්පර වෙනස් කරන්න) වෙනස් කරන්න. CC බොත්තමෙන් on/off. Download → Direct වලින් බාගන්නත් පුළුවන්.",
  },
  {
    id: "notplaying",
    kw: ["not playing", "wont play", "won't play", "cant play", "can't play", "buffering", "black screen", "stuck", "error", "loading forever", "not working", "play wenne na", "play wenne nah", "වැඩ නැහැ", "play වෙන්නේ නැහැ", "කැපෙනවා", "cors"],
    en: "Let's fix it:\n1. Refresh the page.\n2. Open ⚙ → Quality and pick a lower one, or choose another **Server** under the player.\n3. Use Chrome or Edge (Safari / iPhone need MP4 files).\n4. Turn off VPN / ad-blockers.\nStill stuck? The admin can check the link.",
    si: "හදමු:\n1. Page එක refresh කරන්න.\n2. ⚙ → Quality එකෙන් අඩු එකක් තෝරන්න, නැත්නම් player එකට යටින් වෙන **Server** එකක් තෝරන්න.\n3. Chrome / Edge පාවිච්චි කරන්න (Safari / iPhone වලට MP4 ඕන).\n4. VPN / ad-blocker නවත්වන්න.\nඒත් නැත්නම් admin ට කියන්න, link එක බලලා දෙයි.",
    actions: [{ id: "contact", label: T("Tell the admin", "Admin ට කියන්න") }],
  },
  {
    id: "quality",
    kw: ["quality", "1080", "720", "480", "hd", "resolution", "data saver", "clarity"],
    en: "Open the ⚙ in the player → **Quality**. Pick Auto (best for your internet) or a fixed quality such as 720p. Lower quality uses less mobile data.",
    si: "Player එකේ ⚙ → **Quality** ඔබන්න. Auto (ඔයාගේ internet එකට ගැලපෙන) හෝ 720p වගේ එකක් තෝරන්න. අඩු quality එකක් mobile data අඩුවෙන් පාවිච්චි කරනවා.",
  },
  {
    id: "servers",
    kw: ["server", "another server", "server 2", "server2", "mirror"],
    en: "Some films have extra servers. They appear as buttons under the player: **Main, Server 2, Server 3…**. If one doesn't work, try another.",
    si: "සමහර films වලට අමතර servers තියෙනවා. ඒවා player එකට යටින් **Main, Server 2, Server 3…** බොත්තම් විදියට පේනවා. එකක් වැඩ නැත්නම් වෙන එකක් try කරන්න.",
  },
  {
    id: "notifications",
    kw: ["notification", "notifications", "push", "alert me", "notify", "දැනුම්දීම"],
    en: "Sign in and a card asks **Turn on notifications?**. Tap **Yes, allow**, then **Allow** in your browser. You'll get an alert when new films are added and when the admin replies to you. On iPhone it only works from the Home Screen app.",
    si: "Sign in වුණාම **Turn on notifications?** කියලා කාඩ් එකක් එනවා. **Yes, allow** ඔබලා browser එකේ **Allow** ඔබන්න. අලුත් films add වුණාමත්, admin reply කළාමත් alert එනවා. iPhone වල ඒක වැඩ කරන්නේ Home Screen app එකෙන් විතරයි.",
  },
  {
    id: "telegram",
    kw: ["telegram", "connect telegram", "tg bot", "ටෙලිග්‍රෑම්"],
    en: "Tap your profile picture → **Connect Telegram**, then press **Start** in the bot. After that your request updates arrive on Telegram.",
    si: "ඔයාගේ profile picture එක ඔබලා → **Connect Telegram**, ඊට පස්සේ bot එකේ **Start** ඔබන්න. එතකොට request වල updates Telegram එකට එනවා.",
    actions: [{ id: "telegram", label: T("Connect Telegram", "Telegram connect කරන්න") }],
  },
  {
    id: "contact",
    kw: ["contact", "admin", "support", "talk to", "message admin", "report", "complain", "ඇඩ්මින්", "කතා කරන්න", "පණිවිඩ"],
    en: "You can message the admin from the **Contact us** page (replies arrive as a notification), or on Telegram at @CinelabzAdminBot.",
    si: "**Contact us** පිටුවෙන් admin ට message කරන්න පුළුවන් (reply එක notification එකක් විදියට එනවා), නැත්නම් Telegram එකේ @CinelabzAdminBot එකට.",
    actions: [{ id: "contact", label: T("Open Contact page", "Contact පිටුව") }],
  },
  {
    id: "account",
    kw: ["sign in", "signin", "log in", "login", "google", "account", "profile", "ලොග්", "ගිණුම"],
    en: "Tap **Sign In** (top right) and continue with Google. You need it to request films, comment and message the admin. Watching doesn't need an account.",
    si: "ඉහළ දකුණේ **Sign In** ඔබලා Google එකෙන් ඉදිරියට යන්න. Request, comment, admin ට message කරන්න ඒක ඕන. බලන්න account එකක් ඕන නැහැ.",
  },
  {
    id: "comments",
    kw: ["comment", "comments", "reply", "review", "කමෙන්ට්"],
    en: "Scroll below a film to **Comments**. Sign in, write your comment and press Post. Use **Reply** under any comment to answer someone. Admin replies show a red-ringed Admin badge.",
    si: "Film එකට යටින් **Comments** කොටසට යන්න. Sign in වෙලා comment එක ලියලා Post ඔබන්න. කෙනෙකුට උත්තර දෙන්න ඒ comment එක යට **Reply** ඔබන්න. Admin ගේ replies රතු වළල්ලක් සහිත Admin badge එකක් එක්ක පේනවා.",
  },
  {
    id: "iphone",
    kw: ["iphone", "ios", "safari", "address bar", "home screen", "fullscreen", "full screen"],
    en: "For a true full screen on iPhone: tap **Share** in Safari → **Add to Home Screen**, then open CineLabz from the new icon. That hides the address bar. (Safari can't play MKV; MP4 works.)",
    si: "iPhone එකේ සම්පූර්ණ full screen එකට: Safari එකේ **Share** → **Add to Home Screen**, ඊට පස්සේ අලුත් icon එකෙන් CineLabz open කරන්න. එතකොට address bar එක නැති වෙනවා. (Safari වල MKV play වෙන්නේ නැහැ, MP4 වැඩ.)",
  },
  {
    id: "dmca",
    kw: ["dmca", "copyright", "takedown", "legal"],
    en: "Copyright owners can send a takedown notice. Everything is explained on our DMCA Policy page.",
    si: "Copyright හිමිකරුවන්ට takedown notice එකක් යවන්න පුළුවන්. හැමදේම අපේ DMCA Policy පිටුවේ තියෙනවා.",
    actions: [{ id: "dmca", label: T("Open DMCA Policy", "DMCA Policy") }],
  },
  {
    id: "age",
    kw: ["18+", "adult", "mature", "age", "වයස"],
    en: "Titles marked with the red **18+** tag are for adults only.",
    si: "රතු **18+** tag එක තියෙන titles වැඩිහිටියන්ට පමණයි.",
  },
  {
    id: "series",
    kw: ["episode", "season", "next episode", "ඇපිසෝඩ්", "සීසන්"],
    en: "On a TV series page use the **Season** dropdown and tap an episode. When one ends, the next one starts automatically after a short countdown (you can cancel it).",
    si: "TV series පිටුවේ **Season** dropdown එක පාවිච්චි කරලා episode එකක් ඔබන්න. එකක් ඉවර වුණාම ටිකක් ඉඳලා ඊළඟ එක ඉබේම පටන් ගන්නවා (ඕන නම් cancel කරන්න පුළුවන්).",
  },
  {
    id: "shortcuts",
    kw: ["shortcut", "keyboard", "keys", "hotkey"],
    en: "Keyboard (computer): Space = play/pause, ← → = ±10 s, ↑ ↓ = volume, M = mute, F = fullscreen, C = subtitles, / = search.",
    si: "Keyboard (computer): Space = play/pause, ← → = තත්පර 10, ↑ ↓ = volume, M = mute, F = fullscreen, C = subtitles, / = search.",
  },
  {
    id: "ambient",
    kw: ["ambient", "glow", "light effect"],
    en: "The soft glow around the player is **Ambient light**. Turn it on/off in the player's ⚙ → Display.",
    si: "Player එක වටේ තියෙන මෘදු glow එක **Ambient light**. Player එකේ ⚙ → Display වලින් on/off කරන්න.",
  },
  {
    id: "tmdb",
    kw: ["tmdb", "poster", "metadata", "where do posters"],
    en: "Posters, cast and descriptions come from TMDB (The Movie Database).",
    si: "Poster, cast, විස්තර TMDB (The Movie Database) එකෙන් එන්නේ.",
  },
  {
    id: "thanks",
    kw: ["thanks", "thank you", "thx", "ස්තුතියි", "ගොඩක් ස්තුතියි"],
    en: "You're welcome! 😊 Anything else I can help with?",
    si: "කමක් නැහැ! 😊 තව මොනවා හරි උදව්වක් ඕනද?",
  },
  {
    id: "bye",
    kw: ["bye", "goodbye", "see you"],
    en: "Bye! Enjoy the movies 🍿",
    si: "ආයුබෝවන්! චිත්‍රපට රස විඳින්න 🍿",
  },
];

const FALLBACK = {
  en: "Hmm, I'm not sure about that one 🤔. Try asking about requests, downloads, subtitles, playback problems, or tell me what you'd like to watch. I can also pass your question to the admin.",
  si: "හ්ම්, ඒක ගැන මට හරියටම විශ්වාස නැහැ 🤔. Request, download, subtitles, play වෙන්නේ නැති ප්‍රශ්න ගැන අහන්න, නැත්නම් මොනවා බලන්න ඕනද කියන්න. ඔයාගේ ප්‍රශ්නය admin ට යවන්නත් පුළුවන්.",
  chips: QUICK.slice(0, 4),
  actions: [{ id: "contact", label: T("Ask the admin", "Admin ගෙන් අහන්න") }],
};

const filterLabel = (f) => {
  const en = [f.language, f.genre, f.type === "series" ? "TV series" : f.type === "movie" ? "movies" : ""].filter(Boolean).join(" ");
  return en || "";
};

export function reply(text, ctx = {}) {
  const items = ctx.items || [];
  const t = norm(text);
  if (!t) return FALLBACK;

  // 1) "find X / do you have X"
  const m = t.match(/(?:find|search|looking for|do you have|have you got|is there|are there|available|තියෙනවද|හොයන්න)\s+(?:a |the |any |movie |film |series |show |for )*(.+)/);
  if (m) {
    const q = m[1].replace(/\b(movie|film|series|show|here|available|on cinelabz|please)\b/g, "").replace(/\s+/g, " ").trim();
    if (q.length > 1) {
      const found = searchCatalog(items, q);
      if (found.length)
        return { en: `I found ${found.length} match${found.length === 1 ? "" : "es"} for “${q}”:`, si: `“${q}” සඳහා ප්‍රතිඵල ${found.length}ක් හම්බුණා:`, cards: found };
      return {
        en: `I couldn't find “${q}” on CineLabz yet. You can request it, it only takes a minute.`,
        si: `“${q}” තවම CineLabz එකේ නැහැ. ඒක request කරන්න පුළුවන්, විනාඩියක වැඩක්.`,
        actions: [{ id: "request", label: T("Request it", "Request කරන්න") }],
      };
    }
  }

  // 2) recommendations (by language / genre / type)
  const f = parseFilters(t);
  const wantsReco = /(recommend|suggest|something to watch|what should i watch|best|top|good|popular|bored|යෝජනා|බලන්න මොනවා)/.test(t) || f.language || f.genre;
  if (wantsReco && !INTENTS.some((i) => i.id !== "greet" && i.kw.some((k) => k.length > 4 && has(t, k)))) {
    const list = recommend(items, f);
    const label = filterLabel(f);
    if (list.length)
      return {
        en: label ? `Top ${label} picks on CineLabz:` : "Here are some top-rated picks:",
        si: label ? `CineLabz එකේ හොඳම ${label} යෝජනා:` : "ඉහළ rating එකක් තියෙන යෝජනා:",
        cards: list,
        chips: [T("What's new?", "අලුත් මොනවාද?"), T("Recommend Tamil movies", "Tamil movies යෝජනා කරන්න")],
      };
    return {
      en: `I don't have ${label || "anything"} on CineLabz yet. Want to request it?`,
      si: `${label || "ඒක"} තවම CineLabz එකේ නැහැ. Request කරන්නද?`,
      actions: [{ id: "request", label: T("Request a title", "Request කරන්න") }],
    };
  }

  // 3) what's new
  if (/(what's new|whats new|new|latest|recent|අලුත්|අලුතින්)/.test(t) && t.split(" ").length <= 5) {
    const list = items.slice(0, 6);
    if (list.length) return { en: "Fresh on CineLabz:", si: "CineLabz එකට අලුතින්ම:", cards: list };
  }

  // 4) FAQ by keyword score
  let best = null;
  let bestScore = 0;
  const words = t.split(" ").length;
  for (const i of INTENTS) {
    if (i.short && words > 4) continue;
    let s = 0;
    for (const k of i.kw) if (has(t, k)) s += Math.max(2, k.length);
    if (s > bestScore) {
      bestScore = s;
      best = i;
    }
  }
  if (best && bestScore >= 2) return { intent: best.id, en: best.en, si: best.si, chips: best.chips, actions: best.actions };

  // 5) maybe they just typed a title
  const found = searchCatalog(items, t, 4);
  if (found.length && words <= 6)
    return { en: "Is this what you're looking for?", si: "ඔයා හොයන්නේ මේකද?", cards: found };

  return FALLBACK;
}
