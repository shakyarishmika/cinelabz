"use client";

import { CuteText, Ico } from "./Icons";
import { useState, useEffect, useRef, useMemo } from "react";
import { movies as staticMovies, trendingMovieIds, trendingSeriesIds, heroCount } from "./moviesData";
import { collection, doc, onSnapshot, serverTimestamp, setDoc } from "firebase/firestore";
import { db } from "./firebase";
import { isAdminEmail } from "./adminConfig";
import { useAuth } from "./useAuth";
import SignInModal from "./SignInModal";
import DownloadButtons from "./DownloadButtons";
import Comments from "./Comments";
import SeasonEpisodes from "./SeasonEpisodes";
import TelegramLogo from "./TelegramLogo";
import NotificationBell from "./NotificationBell";
import ContactPage from "./ContactPage";
import DmcaPage from "./DmcaPage";
import NoticeBar from "./NoticeBar";
import StartupPopup from "./StartupPopup";
import TmdbAttribution from "./TmdbAttribution";
import RecentUploads from "./RecentUploads";
import AdultBadge from "./AdultBadge";
import ServerBar from "./ServerBar";
import Novie from "./Novie";
import SearchOverlay from "./SearchOverlay";
import { NOVIE_CSS } from "./NovieLogo";
import ContinueWatching from "./ContinueWatching";
import { SERVER_SLOTS } from "./servers";
import AdvancedPlayer from "./AdvancedPlayer";
import RequestPage from "./RequestPage";

// ---------- TMDB config ----------
// .env.local එකේ NEXT_PUBLIC_TMDB_API_KEY=xxxx දාන්න. (hard-coded fallback key එක අයින් කළා)
const TMDB_API_KEY = "11b62acb01b14ccb50539617ec367524";
// Telegram stream server (stream_server.py), e.g. https://your-stream-server.onrender.com
const STREAM_BASE = (process.env.NEXT_PUBLIC_STREAM_BASE || "").replace(/\/$/, "");
// Username (without @) of the Telegram NOTIFICATION bot -> enables "Connect Telegram"
const BOT_USERNAME = (process.env.NEXT_PUBLIC_TG_BOT_USERNAME || "").replace(/^@/, "");
const TMDB = "https://api.themoviedb.org/3";
const IMG = "https://image.tmdb.org/t/p";

const FALLBACK_POSTER = "https://images.unsplash.com/photo-1536440136628-849c177e76a1?w=500&auto=format&fit=crop&q=80";
const FALLBACK_ACTOR = "https://images.unsplash.com/photo-1534528741775-53994a69daeb?w=300&auto=format&fit=crop&q=80";

// CineLabz logo — logo.png එක project එකේ `public/` folder එකට දාන්න (public/logo.png).
// File එක නැත්නම් auto emoji badge + text fallback එක පෙන්නනවා.
const LOGO_SRC = "/logo.png";

// Items per page on the home / collection grid
const PAGE_SIZE = 20;

// Footer social links — ඔයාගේ real links මෙතන දාන්න
const SOCIAL_LINKS = [
  {
    name: "Facebook",
    href: "https://facebook.com/shakyarishmika",
    hover: "hover:bg-[#1877F2] hover:shadow-[#1877F2]/40",
    icon: (
      <svg className="w-5 h-5 fill-current" viewBox="0 0 24 24">
        <path d="M22 12a10 10 0 1 0-11.56 9.88v-6.99H7.9V12h2.54V9.8c0-2.5 1.49-3.89 3.78-3.89 1.09 0 2.24.2 2.24.2v2.46h-1.26c-1.24 0-1.63.77-1.63 1.56V12h2.78l-.44 2.89h-2.34v6.99A10 10 0 0 0 22 12z" />
      </svg>
    ),
  },
  {
    name: "Instagram",
    href: "https://instagram.com/shakya_rishmika",
    hover: "hover:bg-gradient-to-tr hover:from-[#f9a825] hover:via-[#e1306c] hover:to-[#833ab4] hover:shadow-[#e1306c]/40",
    icon: (
      <svg className="w-5 h-5 fill-none stroke-current" strokeWidth="2" viewBox="0 0 24 24">
        <rect x="3" y="3" width="18" height="18" rx="5" />
        <circle cx="12" cy="12" r="4" />
        <circle cx="17.5" cy="6.5" r="1" className="fill-current stroke-none" />
      </svg>
    ),
  },
  {
    name: "GitHub",
    href: "https://github.com/shakyarishmika",
    hover: "hover:bg-[#333] hover:shadow-white/20",
    icon: (
      <svg className="w-5 h-5 fill-current" viewBox="0 0 24 24">
        <path d="M12 .5a11.5 11.5 0 0 0-3.64 22.41c.58.1.79-.25.79-.56v-2c-3.2.7-3.88-1.37-3.88-1.37-.52-1.33-1.28-1.69-1.28-1.69-1.04-.71.08-.7.08-.7 1.16.08 1.77 1.19 1.77 1.19 1.03 1.76 2.7 1.25 3.36.96.1-.75.4-1.25.73-1.54-2.55-.29-5.24-1.28-5.24-5.68 0-1.26.45-2.28 1.19-3.08-.12-.29-.52-1.46.11-3.05 0 0 .97-.31 3.18 1.18a11 11 0 0 1 5.79 0c2.2-1.49 3.17-1.18 3.17-1.18.63 1.59.23 2.76.11 3.05.74.8 1.19 1.82 1.19 3.08 0 4.41-2.69 5.38-5.25 5.67.41.36.78 1.06.78 2.14v3.17c0 .31.21.67.8.56A11.5 11.5 0 0 0 12 .5z" />
      </svg>
    ),
  },
];

// filter chip look (home page)
const chip = (on) =>
  `flex-shrink-0 px-4 py-2 rounded-full text-xs sm:text-sm font-semibold border transition cursor-pointer ${
    on ? "bg-red-600 border-red-600 text-white shadow-lg shadow-red-600/30" : "bg-white/5 border-white/10 text-gray-300 hover:bg-white/10 hover:text-white"
  }`;

// global look: smooth scroll, dark scrollbars, red selection / focus, animations
const GLOBAL_CSS = `@import url("https://fonts.googleapis.com/css2?family=Fredoka:wght@400;500;600;700&family=Yaldevi:wght@400;500;600;700&display=swap");
html{scroll-behavior:smooth}
::selection{background:#dc2626;color:#fff}
*{scrollbar-width:thin;scrollbar-color:#3f3f46 transparent}
::-webkit-scrollbar{width:10px;height:10px}
::-webkit-scrollbar-thumb{background:#3f3f46;border-radius:9999px}
::-webkit-scrollbar-track{background:transparent}
:focus-visible{outline:2px solid #ef4444;outline-offset:2px;border-radius:6px}
@keyframes fadeIn{from{opacity:0;transform:translateY(12px)}to{opacity:1;transform:none}}
@keyframes kenburns{from{transform:scale(1.02)}to{transform:scale(1.14)}}
@keyframes sr-fade{from{opacity:0}to{opacity:1}}
@keyframes sr-in{from{opacity:0;transform:translateY(-14px) scale(.96)}to{opacity:1;transform:none}}
@keyframes sr-rise{from{opacity:0;transform:translateY(8px)}to{opacity:1;transform:none}}
${NOVIE_CSS}
@media (prefers-reduced-motion: reduce){*{animation-duration:.01ms!important;animation-iteration-count:1!important;transition-duration:.01ms!important;scroll-behavior:auto!important}}
`;

const onImgError = (fallback) => (e) => {
  if (e.target.src !== fallback) e.target.src = fallback;
};

// TMDB info saved in this browser (read once)
let savedTmdb = null;
const loadSavedTmdb = () => {
  if (savedTmdb === null) {
    try {
      savedTmdb = JSON.parse(localStorage.getItem("cl-tmdb-v1") || "{}") || {};
    } catch {
      savedTmdb = {};
    }
  }
  return savedTmdb;
};

// First season / episode numbers of a title (used to reset the picker)
const firstSeasonNo = (item) => item?.seasons?.[0]?.number ?? 1;
const firstEpisodeNo = (item) => item?.seasons?.[0]?.episodes?.[0]?.number ?? 1;

// Quality key to start with, for a movie or an episode
const firstQuality = (src) => (src?.videoLinks ? Object.keys(src.videoLinks)[0] : "");

// Resolve tmdbId (given or via search) and fetch details + credits in one request
async function fetchTmdbData(item) {
  if (!TMDB_API_KEY) return null;
  const kind = item.type === "movie" ? "movie" : "tv";
  let id = item.tmdbId;

  if (!id) {
    const q = encodeURIComponent(item.tmdbQuery || item.title);
    const yearParam = item.year
      ? kind === "movie"
        ? `&primary_release_year=${item.year}`
        : `&first_air_date_year=${item.year}`
      : "";
    let res = await fetch(`${TMDB}/search/${kind}?api_key=${TMDB_API_KEY}&query=${q}${yearParam}`).then((r) => r.json());
    if (!res.results?.length && yearParam) {
      res = await fetch(`${TMDB}/search/${kind}?api_key=${TMDB_API_KEY}&query=${q}`).then((r) => r.json());
    }
    id = res.results?.[0]?.id;
    if (!id) return null;
  }

  const d = await fetch(`${TMDB}/${kind}/${id}?api_key=${TMDB_API_KEY}&append_to_response=credits`).then((r) => r.json());
  if (!d || d.success === false) return null;

  return {
    tmdbId: id,
    poster: d.poster_path ? `${IMG}/w500${d.poster_path}` : null,
    backdrop: d.backdrop_path ? `${IMG}/w1280${d.backdrop_path}` : null,
    overview: d.overview || "",
    rating: d.vote_average ? `${d.vote_average.toFixed(1)}/10` : null,
    genres: (d.genres || []).map((g) => g.name),
    tagline: d.tagline || "",
    castList: (d.credits?.cast || []).slice(0, 12).map((a) => ({
      name: a.name,
      role: a.character,
      image: a.profile_path ? `${IMG}/w185${a.profile_path}` : null,
    })),
  };
}

export default function Home() {
  const [tmdbData, setTmdbData] = useState({}); // { [movie.id]: data }
  const [dbTitles, setDbTitles] = useState([]); // titles added from /admin (Firestore)
  const [titlesReady, setTitlesReady] = useState(!db); // false until the first list has arrived
  const [tg, setTg] = useState(null); // connected Telegram of the signed-in user
  const [selectedId, setSelectedId] = useState(null);
  const [selectedQuality, setSelectedQuality] = useState("");
  const [selectedSeason, setSelectedSeason] = useState(1);
  const [selectedEpisode, setSelectedEpisode] = useState(1);
  const [server, setServer] = useState("main"); // main | s2 | s3 | s4
  const [sortBy, setSortBy] = useState("new"); // new | rating | az
  const [toast, setToast] = useState("");
  const toastTimer = useRef(null);
  const [showTop, setShowTop] = useState(false);
  const [searchOpen, setSearchOpen] = useState(false);
  const [continueList, setContinueList] = useState([]);
  const [selectedActor, setSelectedActor] = useState(null);
  const [scrollProgress, setScrollProgress] = useState(0);
  const [isSearching, setIsSearching] = useState(false);
  const [searchQuery, setSearchQuery] = useState("");
  const [drawerOpen, setDrawerOpen] = useState(false);
  const [isMobile, setIsMobile] = useState(false);

  // Phone-size screens get a slimmer navbar
  useEffect(() => {
    const mq = window.matchMedia("(max-width: 767px)");
    const update = () => setIsMobile(mq.matches);
    update();
    mq.addEventListener("change", update);
    return () => mq.removeEventListener("change", update);
  }, []);

  // Auth (Google) + request page
  const { user, loading: authLoading, error: authError, setError: setAuthError, signIn, signOutUser } = useAuth();
  const [showSignIn, setShowSignIn] = useState(false);
  const [showRequest, setShowRequest] = useState(false);
  const [showContact, setShowContact] = useState(false);
  const [showDmca, setShowDmca] = useState(false);
  const [avatarFailed, setAvatarFailed] = useState(false);

  // Close the sign-in popup as soon as the user is signed in
  useEffect(() => {
    if (user) {
      setShowSignIn(false);
      setAuthError("");
      setAvatarFailed(false);
    }
  }, [user, setAuthError]);
  const [openMenu, setOpenMenu] = useState(null); // "series" | "language" | "genre" | null
  const toggleMenu = (name) => setOpenMenu((cur) => (cur === name ? null : name));

  // Close navbar dropdowns when tapping/clicking outside them, or on Esc
  useEffect(() => {
    const onPointerDown = (e) => {
      if (!e.target.closest?.("[data-menu]")) setOpenMenu(null);
    };
    const onKey = (e) => e.key === "Escape" && setOpenMenu(null);
    document.addEventListener("pointerdown", onPointerDown);
    window.addEventListener("keydown", onKey);
    return () => {
      document.removeEventListener("pointerdown", onPointerDown);
      window.removeEventListener("keydown", onKey);
    };
  }, []);
  const [logoFailed, setLogoFailed] = useState(false);

  // Lock page scroll while the mobile drawer is open + close it with Esc
  useEffect(() => {
    document.body.style.overflow = drawerOpen ? "hidden" : "";
    const onKey = (e) => e.key === "Escape" && setDrawerOpen(false);
    window.addEventListener("keydown", onKey);
    return () => {
      document.body.style.overflow = "";
      window.removeEventListener("keydown", onKey);
    };
  }, [drawerOpen]);

  const [selectedLanguage, setSelectedLanguage] = useState("All");
  const [selectedGenre, setSelectedGenre] = useState("All");
  const [selectedType, setSelectedType] = useState("all");

  const movieCarouselRef = useRef(null);
  const seriesCarouselRef = useRef(null);

  // ---------- Titles added from the admin panel (Firestore) ----------
  useEffect(() => {
    // 1) show the list saved on this device straight away
    try {
      const cached = JSON.parse(localStorage.getItem("cl-titles-v1") || "null");
      if (Array.isArray(cached) && cached.length) {
        setDbTitles(cached);
        setTitlesReady(true);
      }
    } catch {
      /* ignore */
    }
    if (!db) return;
    // 2) then keep it fresh from Firestore
    return onSnapshot(
      collection(db, "titles"),
      (snap) => {
        const list = snap.docs.map((d) => {
          const data = d.data();
          return { ...data, id: d.id, createdAt: data.createdAt?.seconds ? { seconds: data.createdAt.seconds } : undefined };
        });
        setDbTitles(list);
        setTitlesReady(true);
        try {
          localStorage.setItem("cl-titles-v1", JSON.stringify(list));
        } catch {
          /* ignore */
        }
      },
      (err) => {
        console.error("Titles listener error:", err);
        setTitlesReady(true);
      }
    );
  }, []);

  // Admin-added titles first (newest on top), then the ones from moviesData.js
  const baseMovies = useMemo(
    () => [
      ...[...dbTitles].sort((a, b) => (b.createdAt?.seconds ?? 1e12) - (a.createdAt?.seconds ?? 1e12)),
      ...staticMovies,
    ],
    [dbTitles]
  );
  const baseRef = useRef(baseMovies);
  baseRef.current = baseMovies;

  // ---------- Load TMDB data (once per title) ----------
  const fetchedRef = useRef(new Set());
  const aliveRef = useRef(true);
  useEffect(() => {
    aliveRef.current = true;
    return () => {
      aliveRef.current = false;
    };
  }, []);
  // posters / cast saved on this device appear instantly (no waiting for TMDB)
  useEffect(() => {
    setTmdbData((prev) => ({ ...loadSavedTmdb(), ...prev }));
  }, []);
  useEffect(() => {
    const t = setTimeout(() => {
      try {
        const keep = {};
        Object.keys(tmdbData).forEach((id) => {
          if (!titlesReady || baseRef.current.some((m) => String(m.id) === id)) keep[id] = tmdbData[id];
        });
        if (Object.keys(keep).length) localStorage.setItem("cl-tmdb-v1", JSON.stringify(keep));
      } catch {
        /* ignore */
      }
    }, 1000);
    return () => clearTimeout(t);
  }, [tmdbData, titlesReady]);

  useEffect(() => {
    const saved = loadSavedTmdb();
    baseMovies.forEach((item) => {
      // key changes when the admin edits the TMDB id / name / year -> then we fetch again
      const ck = `${item.id}|${item.type}|${item.tmdbId || ""}|${item.tmdbQuery || ""}|${item.year || ""}|${item.tmdbId ? "" : item.title}`;
      if (fetchedRef.current.has(ck)) return;
      fetchedRef.current.add(ck);
      if (saved[item.id]?._k === ck) return; // saved copy is up to date
      fetchTmdbData(item)
        .then((data) => {
          if (data && aliveRef.current) setTmdbData((prev) => ({ ...prev, [item.id]: { ...data, _k: ck } }));
        })
        .catch((err) => console.error(`TMDB error (${item.title}):`, err));
    });
  }, [baseMovies]);

  // ---------- Telegram connection of the signed-in user (written by the bot) ----------
  useEffect(() => {
    if (!user || !db) {
      setTg(null);
      return;
    }
    return onSnapshot(
      doc(db, "users", user.uid),
      (snap) => {
        const d = snap.data();
        setTg(d?.tgId ? { id: d.tgId, username: d.tgUsername || "", name: d.tgName || "" } : null);
      },
      () => setTg(null)
    );
  }, [user]);

  // ---------- Save the signed-in user so the admin can manage users ----------
  useEffect(() => {
    if (!user || !db) return;
    setDoc(
      doc(db, "users", user.uid),
      {
        uid: user.uid,
        name: user.displayName || "",
        email: user.email || "",
        photoURL: user.photoURL || "",
        lastLogin: serverTimestamp(),
      },
      { merge: true }
    ).catch((err) => console.error("User sync error:", err));
  }, [user]);

  // ---------- Merge static data + TMDB data ----------
  const movies = useMemo(
    () =>
      baseMovies.map((m) => {
        const t = tmdbData[m.id];
        if (!t) return { ...m, poster: m.image, backdrop: m.image, castList: m.castList || [] };
        return {
          ...m,
          tmdbId: t.tmdbId,
          poster: t.poster || m.image,
          backdrop: t.backdrop || t.poster || m.image,
          overview: t.overview,
          tagline: t.tagline,
          genres: t.genres,
          rating: t.rating || m.rating,
          castList: t.castList.length ? t.castList : m.castList || [],
        };
      }),
    [baseMovies, tmdbData]
  );

  const selectedMovie = useMemo(() => movies.find((m) => String(m.id) === String(selectedId)) || null, [movies, selectedId]);

  // ---------- URL sync (?movie=ID / ?actor=Name) ----------
  useEffect(() => {
    const handleUrlChange = () => {
      const params = new URLSearchParams(window.location.search);
      const movieId = params.get("movie");
      const actorParam = params.get("actor");

      if (params.get("page") === "dmca") {
        setShowDmca(true);
        setShowContact(false);
        setShowRequest(false);
        setSelectedId(null);
        setSelectedActor(null);
        return;
      }
      if (params.get("page") === "contact") {
        setShowContact(true);
        setShowDmca(false);
        setShowRequest(false);
        setSelectedId(null);
        setSelectedActor(null);
        return;
      }
      if (params.get("page") === "request") {
        setShowRequest(true);
        setShowContact(false);
        setShowDmca(false);
        setSelectedId(null);
        setSelectedActor(null);
        return;
      }
      setShowRequest(false);
      setShowContact(false);
      setShowDmca(false);

      if (movieId) {
        const found = baseRef.current.find((m) => String(m.id) === String(movieId));
        setSelectedId(found ? found.id : movieId); // admin titles may still be loading
        setSelectedActor(null);
        setSelectedSeason(firstSeasonNo(found));
        setSelectedEpisode(firstEpisodeNo(found));
        setSelectedQuality(firstQuality(found?.seasons?.[0]?.episodes?.[0] || found));
        return;
      }
      if (actorParam) {
        setSelectedActor(actorParam);
        setSelectedId(null);
      } else {
        setSelectedId(null);
        setSelectedActor(null);
      }
    };

    handleUrlChange();
    window.addEventListener("popstate", handleUrlChange);
    return () => window.removeEventListener("popstate", handleUrlChange);
  }, []);

  // ---------- Navbar scroll animation ----------
  useEffect(() => {
    const handleScroll = () => {
      setScrollProgress(Math.min(window.scrollY / 150, 1));
      setShowTop(window.scrollY > 800);
    };
    window.addEventListener("scroll", handleScroll, { passive: true });
    return () => window.removeEventListener("scroll", handleScroll);
  }, []);

  // ---------- Auto-swipe carousels ----------
  useEffect(() => {
    const swipe = (ref) => {
      const el = ref.current;
      if (!el) return;
      const { scrollLeft, scrollWidth, clientWidth } = el;
      if (scrollLeft + clientWidth >= scrollWidth - 5) el.scrollTo({ left: 0, behavior: "smooth" });
      else el.scrollBy({ left: 240, behavior: "smooth" });
    };
    const timer = setInterval(() => {
      swipe(movieCarouselRef);
      swipe(seriesCarouselRef);
    }, 3000);
    return () => clearInterval(timer);
  }, []);

  const languages = ["All", "English", "Tamil", "Hindi", "Telugu", "Malayalam", "Kannada", "Korean"];
  const genres = ["All", "Action", "Sci-Fi", "Thriller", "Adventure", "Drama", "Crime", "Fantasy"];

  // ---------- Filtering ----------
  const filteredBase = movies.filter((item) => {
    const q = searchQuery.trim().toLowerCase();
    const matchesSearch =
      !q ||
      item.title.toLowerCase().includes(q) ||
      item.category.toLowerCase().includes(q) ||
      item.language.toLowerCase().includes(q) ||
      item.genres?.some((g) => g.toLowerCase().includes(q)) ||
      item.castList?.some((a) => a.name.toLowerCase().includes(q)) ||
      item.cast?.toLowerCase().includes(q);

    const matchesLang = selectedLanguage === "All" || item.language.toLowerCase() === selectedLanguage.toLowerCase();
    const matchesGenre = selectedGenre === "All" || item.category.toLowerCase().includes(selectedGenre.toLowerCase());

    let matchesType = true;
    if (selectedType === "movie") matchesType = item.type === "movie";
    else if (selectedType === "series-all") matchesType = item.type === "series";
    else if (selectedType === "ongoing") matchesType = item.type === "series" && item.status === "ongoing";
    else if (selectedType === "completed") matchesType = item.type === "series" && item.status === "completed";

    return matchesSearch && matchesLang && matchesGenre && matchesType;
  });
  const filteredMovies =
    sortBy === "rating"
      ? [...filteredBase].sort((a, b) => (parseFloat(b.rating) || 0) - (parseFloat(a.rating) || 0))
      : sortBy === "az"
      ? [...filteredBase].sort((a, b) => a.title.localeCompare(b.title))
      : filteredBase;

  // ---------- Search mode + pagination ----------
  const isSearchActive = searchQuery.trim().length > 0;
  const [page, setPage] = useState(1);
  const totalPages = Math.max(1, Math.ceil(filteredMovies.length / PAGE_SIZE));
  const currentPage = Math.min(page, totalPages);
  const pagedMovies = filteredMovies.slice((currentPage - 1) * PAGE_SIZE, currentPage * PAGE_SIZE);

  // Go back to page 1 whenever the search / filters change
  useEffect(() => {
    setPage(1);
  }, [searchQuery, selectedType, selectedLanguage, selectedGenre, sortBy]);

  const goToPage = (p) => {
    setPage(p);
    document.getElementById("collection")?.scrollIntoView({ behavior: "smooth", block: "start" });
  };

  const pageList = (() => {
    if (totalPages <= 7) return Array.from({ length: totalPages }, (_, i) => i + 1);
    const pages = new Set([1, totalPages, currentPage - 1, currentPage, currentPage + 1]);
    const sorted = [...pages].filter((p) => p >= 1 && p <= totalPages).sort((a, b) => a - b);
    const out = [];
    sorted.forEach((p, i) => {
      if (i > 0 && p - sorted[i - 1] > 1) out.push("…");
      out.push(p);
    });
    return out;
  })();

  const showHero = selectedType === "all" && !isSearchActive;
  const showTrending = !isSearchActive && selectedType !== "all";

  // Top 10 lists: titles marked "Trending" in the admin panel (ordered by their position number).
  // If none are marked, the newest titles are shown instead.
  const pickTrending = (type, legacyIds) => {
    const flagged = movies
      .filter((m) => m.type === type && m.trending)
      .sort((a, b) => (a.trendingRank ?? 999) - (b.trendingRank ?? 999));
    const legacy = legacyIds.map((id) => movies.find((m) => m.id === id)).filter((m) => m && !flagged.includes(m));
    const picked = [...flagged, ...legacy];
    return (picked.length ? picked : movies.filter((m) => m.type === type)).slice(0, 10);
  };
  const trendingMovies = pickTrending("movie", trendingMovieIds);
  const trendingSeries = pickTrending("series", trendingSeriesIds);

  // Hero banner rotates through the trending lists (movie #1, series #1, movie #2, series #2, ...)
  const heroList = [];
  for (let i = 0; i < 10; i++) {
    if (trendingMovies[i]) heroList.push({ item: trendingMovies[i], label: `Trending Movie #${i + 1}` });
    if (trendingSeries[i]) heroList.push({ item: trendingSeries[i], label: `Trending Series #${i + 1}` });
  }
  const heroSlides = heroList.slice(0, heroCount);

  const [heroIndex, setHeroIndex] = useState(0);
  const [heroPaused, setHeroPaused] = useState(false);

  useEffect(() => {
    if (heroSlides.length < 2 || heroPaused) return;
    const t = setInterval(() => setHeroIndex((i) => (i + 1) % heroSlides.length), 6000);
    return () => clearInterval(t);
  }, [heroSlides.length, heroPaused]);

  // ---------- Handlers ----------
  const openRequest = () => {
    setShowRequest(true);
    setShowContact(false);
    setShowDmca(false);
    setSelectedId(null);
    setSelectedActor(null);
    setDrawerOpen(false);
    setOpenMenu(null);
    window.history.pushState({}, "", "/?page=request");
    window.scrollTo({ top: 0, behavior: "smooth" });
  };

  const openDmca = () => {
    setShowDmca(true);
    setShowContact(false);
    setShowRequest(false);
    setSelectedId(null);
    setSelectedActor(null);
    setDrawerOpen(false);
    setOpenMenu(null);
    window.history.pushState({}, "", "/?page=dmca");
    window.scrollTo({ top: 0, behavior: "smooth" });
  };

  const openContact = () => {
    setShowContact(true);
    setShowDmca(false);
    setShowRequest(false);
    setSelectedId(null);
    setSelectedActor(null);
    setDrawerOpen(false);
    setOpenMenu(null);
    window.history.pushState({}, "", "/?page=contact");
    window.scrollTo({ top: 0, behavior: "smooth" });
  };

  const openSignIn = () => {
    setAuthError("");
    setDrawerOpen(false);
    setShowSignIn(true);
  };

  // Make a one-time code, then open the notification bot with it (the bot links this account)
  const connectTelegram = async () => {
    if (!user || !db || !BOT_USERNAME) return;
    const w = window.open("about:blank", "_blank"); // open now so Safari doesn't block it
    try {
      const code = Array.from(crypto.getRandomValues(new Uint8Array(12)), (b) => b.toString(16).padStart(2, "0")).join("");
      await setDoc(doc(db, "tgLinks", code), { uid: user.uid, expiresAt: Date.now() + 15 * 60 * 1000, createdAt: serverTimestamp() });
      const url = `https://t.me/${BOT_USERNAME}?start=${code}`;
      if (w) w.location.href = url;
      else window.location.href = url;
      setOpenMenu(null);
    } catch (err) {
      w?.close();
      alert(`Couldn't start the Telegram connection (${err.code || err.message}).`);
    }
  };

  const showToast = (msg) => {
    setToast(msg);
    clearTimeout(toastTimer.current);
    toastTimer.current = setTimeout(() => setToast(""), 2600);
  };

  // "/" or Ctrl/Cmd + K opens the search
  useEffect(() => {
    const onKey = (e) => {
      const t = e.target;
      const typing = t?.tagName === "INPUT" || t?.tagName === "TEXTAREA" || t?.tagName === "SELECT" || t?.isContentEditable;
      if ((e.key === "/" && !typing) || ((e.ctrlKey || e.metaKey) && e.key.toLowerCase() === "k")) {
        e.preventDefault();
        setSearchOpen(true);
      }
    };
    window.addEventListener("keydown", onKey);
    return () => window.removeEventListener("keydown", onKey);
  }, []);

  const handleSelectMovie = (item, opts) => {
    setShowRequest(false);
    setShowContact(false);
    setShowDmca(false);
    setSelectedId(item.id);
    setSelectedActor(null);
    setSelectedSeason(firstSeasonNo(item));
    setSelectedEpisode(firstEpisodeNo(item));
    setSelectedQuality(firstQuality(item.seasons?.[0]?.episodes?.[0] || item));
    if (opts?.season) {
      // "Continue watching": open the episode you stopped at
      setSelectedSeason(opts.season);
      setSelectedEpisode(opts.episode || 1);
      const ep = item.seasons?.find((x) => x.number === opts.season)?.episodes?.find((x) => x.number === opts.episode);
      if (ep) setSelectedQuality(firstQuality(ep));
    }
    window.history.pushState({}, "", `/?movie=${item.id}`);
    window.scrollTo({ top: 0, behavior: "smooth" });
  };

  const handleSelectActor = (actorName) => {
    setShowRequest(false);
    setShowContact(false);
    setShowDmca(false);
    setSelectedActor(actorName);
    setSelectedId(null);
    window.history.pushState({}, "", `/?actor=${encodeURIComponent(actorName)}`);
    window.scrollTo({ top: 0, behavior: "smooth" });
  };

  const goType = (type) => {
    setShowRequest(false);
    setShowContact(false);
    setShowDmca(false);
    setSelectedId(null);
    setSelectedActor(null);
    setSelectedType(type);
    window.history.pushState({}, "", "/");
  };

  const handleBackToHome = () => {
    setShowRequest(false);
    setShowContact(false);
    setShowDmca(false);
    setSelectedId(null);
    setSelectedActor(null);
    setSelectedType("all");
    setSelectedLanguage("All");
    setSelectedGenre("All");
    window.history.pushState({}, "", "/");
  };

  // ---------- Actor data ----------
  const actorMovies = selectedActor
    ? movies.filter(
        (m) =>
          m.castList?.some((a) => a.name.toLowerCase() === selectedActor.toLowerCase()) ||
          m.cast?.toLowerCase().includes(selectedActor.toLowerCase())
      )
    : [];

  const actorPhoto = selectedActor
    ? movies
        .flatMap((m) => m.castList || [])
        .find((a) => a?.name?.toLowerCase() === selectedActor.toLowerCase() && a.image)?.image
    : null;

  // ---------- Player source (movie, or the chosen episode of a series) ----------
  const activeSeason =
    selectedMovie?.seasons?.find((s) => s.number === selectedSeason) || selectedMovie?.seasons?.[0];
  const activeEpisode =
    activeSeason?.episodes?.find((e) => e.number === selectedEpisode) || activeSeason?.episodes?.[0];
  const source = activeEpisode || selectedMovie;
  const qualityKeys = source?.videoLinks ? Object.keys(source.videoLinks) : [];
  const currentLink = source?.videoLinks
    ? source.videoLinks[selectedQuality] || source.videoLinks[qualityKeys[0]]
    : source?.videoUrl;
  const isMegaEmbed = currentLink && currentLink.includes("mega.nz/embed");
  const subtitleUrl = source?.subtitleUrl || selectedMovie?.subtitleUrl;
  // the file people download (sent as .zip with an .srt inside); falls back to the player subtitle
  const subtitleDownloadUrl = source?.subtitleDownloadUrl || selectedMovie?.subtitleDownloadUrl || subtitleUrl;
  const showSkeleton = !titlesReady && baseMovies.length === 0;
  // Telegram stream: the VIDEO can come from the stream server using one code
  const streamCode = source?.streamCode;
  const useStream = !!(streamCode && STREAM_BASE);
  const playUrl = useStream ? `${STREAM_BASE}/stream/${encodeURIComponent(streamCode)}` : currentLink;
  // Subtitles always come from the subtitle FILE LINK (not from inside the .mkv)
  const subtitleList = subtitleUrl ? [{ label: "Subtitles", url: subtitleUrl }] : [];
  // Hide the real video link from the page source: the player gets a signed token link instead.
  // Not used for Mega embeds (iframe) or HLS .m3u8 playlists (their segments can't go through a token).
  const isHlsUrl = !!playUrl && /\.m3u8(\?|#|$)/i.test(playUrl);
  const wantProxy = !!source?.proxy && !!playUrl && !isMegaEmbed; // admin ticked "Use proxy" (fixes CORS errors)
  const [tokenSrc, setTokenSrc] = useState(null);
  const [tokenFailed, setTokenFailed] = useState(false);
  useEffect(() => {
    setTokenSrc(null);
    setTokenFailed(false);
    if (!playUrl || isMegaEmbed || (isHlsUrl && !wantProxy)) return;
    let alive = true;
    fetch("/api/stream", { method: "POST", headers: { "Content-Type": "application/json" }, body: JSON.stringify({ url: playUrl, proxy: wantProxy }) })
      .then((r) => r.json())
      .then((j) => alive && (j.src ? setTokenSrc(j.src) : setTokenFailed(true)))
      .catch(() => alive && setTokenFailed(true));
    return () => {
      alive = false;
    };
  }, [playUrl, isMegaEmbed, isHlsUrl, wantProxy]);
  // what the player really plays (null = still waiting for the token)
  const finalSrc = !playUrl ? null : isMegaEmbed || (isHlsUrl && !wantProxy) || tokenFailed ? playUrl : tokenSrc;

  // Servers under the player: Main = the links from the admin panel, Server 2/3/4 = your custom players
  const altKeys = SERVER_SLOTS.map((s) => s.id).filter((id) => source?.altServers?.[id]);
  const hasMain = !!playUrl;
  const wanted = server === "main" && !hasMain ? altKeys[0] : server;
  const altId = wanted !== "main" && altKeys.includes(wanted) ? wanted : "main";
  const AltPlayer = altId !== "main" ? SERVER_SLOTS.find((s) => s.id === altId)?.Component : null;
  const serverList = [
    ...(hasMain ? [{ id: "main", label: "Main" }] : []),
    ...SERVER_SLOTS.filter((s) => altKeys.includes(s.id)).map((s) => ({ id: s.id, label: s.label })),
  ];
  useEffect(() => {
    setServer("main"); // new film / episode -> back to Main
  }, [selectedId, selectedSeason, selectedEpisode]);
  const recentAll = movies.slice(0, 16); // newest first (titles added from the admin panel)
  const hasFlagged = movies.some((m) => m.trending);
  const trendingNow = [...trendingMovies, ...trendingSeries].slice(0, 12);

  // next episode of a series (for the "Up next" card and the Next episode button)
  const nextEp = (() => {
    if (!selectedMovie?.seasons || !activeSeason || !activeEpisode) return null;
    const eps = activeSeason.episodes;
    const k = eps.findIndex((e) => e.number === activeEpisode.number);
    if (k >= 0 && k + 1 < eps.length) return { season: activeSeason.number, episode: eps[k + 1].number, title: eps[k + 1].title };
    const ns = selectedMovie.seasons[selectedMovie.seasons.findIndex((s) => s.number === activeSeason.number) + 1];
    return ns?.episodes?.length ? { season: ns.number, episode: ns.episodes[0].number, title: ns.episodes[0].title } : null;
  })();
  const goNext = () => {
    if (!nextEp) return;
    setSelectedSeason(nextEp.season);
    setSelectedEpisode(nextEp.episode);
    window.scrollTo({ top: 0, behavior: "smooth" });
  };

  // remember how far you watched (home page "Continue watching")
  const saveProgress = (t, d) => {
    if (!selectedMovie || !d || !isFinite(d)) return;
    try {
      const list = JSON.parse(localStorage.getItem("cl-continue") || "[]").filter((x) => String(x.id) !== String(selectedMovie.id));
      if (t > 30 && t < d - 45) list.unshift({ id: selectedMovie.id, season: activeSeason?.number ?? null, episode: activeEpisode?.number ?? null, t, d, at: Date.now() });
      localStorage.setItem("cl-continue", JSON.stringify(list.slice(0, 12)));
    } catch {
      /* ignore */
    }
  };
  useEffect(() => {
    try {
      setContinueList(JSON.parse(localStorage.getItem("cl-continue") || "[]"));
    } catch {
      setContinueList([]);
    }
  }, [selectedId, showContact, showRequest]);
  const continueEntries = continueList
    .map((c) => ({ c, item: movies.find((m) => String(m.id) === String(c.id)) }))
    .filter((x) => x.item);
  const downloadTitle = activeEpisode
    ? `${selectedMovie.title} S${activeSeason.number}E${activeEpisode.number}`
    : selectedMovie?.title;

  const isSeriesFilter = ["series-all", "ongoing", "completed"].includes(selectedType);
  const activeHero = heroSlides[heroIndex % Math.max(heroSlides.length, 1)];
  const heroItem = activeHero?.item;

  // ---------- Reusable card pieces ----------
  // Brand: real logo image, or emoji badge + text if the image isn't there
  const renderBrand = () =>
    logoFailed ? (
      <span className="text-xl sm:text-2xl font-black text-red-600 tracking-wider flex items-center gap-2">
        <span className="bg-red-600 text-white p-1.5 rounded-xl text-xs sm:text-sm shadow-md shadow-red-600/50 group-hover:rotate-12 transition-transform duration-300"><CuteText>
          🎬
        </CuteText></span>
        CineLabz
      </span>
    ) : (
      <img
        src={LOGO_SRC}
        alt="CineLabz"
        className="h-8 sm:h-10 w-auto object-contain"
        onError={() => setLogoFailed(true)}
      />
    );

  const renderCard = (item) => (
    <div
      onClick={() => handleSelectMovie(item)}
      className="group relative rounded-2xl overflow-hidden cursor-pointer bg-neutral-900 border border-white/5 hover:border-red-600/40 hover:-translate-y-2 transition-all duration-300 shadow-xl hover:shadow-2xl hover:shadow-red-600/20"
    >
      <div className="relative aspect-[2/3] overflow-hidden bg-neutral-800">
        <img
          src={item.poster || FALLBACK_POSTER}
          alt={item.title}
          loading="lazy"
          className="w-full h-full object-cover group-hover:scale-105 transition-transform duration-500"
          onError={onImgError(FALLBACK_POSTER)}
        />
        <div className="absolute inset-0 bg-gradient-to-t from-black/85 via-black/10 to-transparent opacity-80 group-hover:opacity-100 transition" />
        <span className="absolute top-3 right-3 bg-black/70 text-red-400 text-[11px] px-2.5 py-1 rounded-full font-bold">{item.quality || "HD"}</span>
        {item.adult && (
          <span className="absolute top-3 left-3">
            <AdultBadge size="sm" />
          </span>
        )}
        <span className="absolute inset-0 flex items-center justify-center opacity-0 group-hover:opacity-100 transition">
          <span className="w-14 h-14 rounded-full bg-red-600 flex items-center justify-center shadow-xl shadow-red-600/50 scale-75 group-hover:scale-100 transition-transform duration-300">
            <Ico name="play" className="w-7 h-7 ml-0.5 text-white" />
          </span>
        </span>
        {item.rating && <span className="absolute bottom-2 left-2 bg-black/70 text-yellow-400 text-[11px] font-bold px-2 py-0.5 rounded-full"><Ico name="star" className="inline-block w-[1.1em] h-[1.1em] align-[-0.18em]" /> {item.rating}</span>}
        {item.type === "series" && <span className="absolute bottom-2 right-2 bg-red-600/90 text-white text-[10px] font-black px-2 py-0.5 rounded-full">SERIES</span>}
      </div>
      <div className="p-3 sm:p-4">
        <h3 className="font-bold text-sm sm:text-base text-white group-hover:text-red-500 truncate transition">{item.title}</h3>
        <p className="text-xs text-gray-400 truncate mt-0.5">{item.genres?.slice(0, 2).join(" / ") || item.category}</p>
      </div>
    </div>
  );

  const renderTrending = (list, refEl, label) => (
    <div className="pt-28 max-w-7xl mx-auto px-6 py-8">
      <p className="text-red-500 font-bold text-xs uppercase tracking-widest mb-1">Top Rated Highlights</p>
      <h2 className="text-2xl sm:text-3xl font-black mb-6">{label}</h2>
      <div
        ref={refEl}
        className="flex gap-5 overflow-x-auto pb-4 scroll-smooth"
        style={{ scrollbarWidth: "none", msOverflowStyle: "none" }}
      >
        {list.map((item, index) => (
          <div
            key={item.id}
            onClick={() => handleSelectMovie(item)}
            className="min-w-[210px] sm:min-w-[230px] w-[230px] group relative bg-neutral-900 rounded-2xl overflow-hidden border border-white/10 cursor-pointer hover:scale-105 transition-all duration-300 flex-shrink-0 flex items-end"
          >
            <span
              className="absolute -left-1 -bottom-2 text-6xl font-black text-black z-20 group-hover:text-red-600 transition-colors pointer-events-none select-none"
              style={{ WebkitTextStroke: "2px rgba(255,255,255,0.7)" }}
            >
              {index + 1}
            </span>
            <div className="relative aspect-[2/3] w-full overflow-hidden ml-5 bg-neutral-800">
              <img
                src={item.poster || FALLBACK_POSTER}
                alt={item.title}
                loading="lazy"
                className="w-full h-full object-cover group-hover:scale-110 transition-transform duration-500"
                onError={onImgError(FALLBACK_POSTER)}
              />
              <div className="absolute inset-0 bg-gradient-to-t from-black via-transparent to-transparent"></div>
              <span className="absolute top-2 right-2 bg-black/70 text-yellow-400 text-xs px-2 py-0.5 rounded font-bold">
                <Ico name="star" className="inline-block w-[1.1em] h-[1.1em] align-[-0.18em]" /> {item.rating}
              </span>
              {item.adult && (
                <span className="absolute top-2 left-2">
                  <AdultBadge size="xs" />
                </span>
              )}
              <div className="absolute bottom-2 left-2 right-2 z-30">
                <h4 className="font-bold text-xs text-white truncate">{item.title}</h4>
              </div>
            </div>
          </div>
        ))}
      </div>
    </div>
  );

  return (
    <div className="min-h-screen flex flex-col bg-[#0a0a0a] text-white selection:bg-red-600 selection:text-white font-sans overflow-x-hidden">
      {/* Web-app settings (iPhone "Add to Home Screen" opens full screen without the address bar) */}
      <meta name="apple-mobile-web-app-capable" content="yes" />
      <meta name="mobile-web-app-capable" content="yes" />
      <meta name="apple-mobile-web-app-title" content="CineLabz" />
      <meta name="apple-mobile-web-app-status-bar-style" content="black" />
      <meta name="theme-color" content="#000000" />

      {/* --- MORPHING NAVBAR --- */}
      <nav
        style={{
          width: isSearching ? "90%" : `${100 - scrollProgress * 10}%`,
          borderRadius: "9999px",
          top: isSearching ? "16px" : `${scrollProgress * 16}px`,
          paddingLeft: `${isMobile ? 14 : 32 - scrollProgress * 8}px`,
          paddingRight: `${isMobile ? 14 : 32 - scrollProgress * 8}px`,
          paddingTop: `${isMobile ? 12 - scrollProgress * 3 : 20 - scrollProgress * 6}px`,
          paddingBottom: `${isMobile ? 12 - scrollProgress * 3 : 20 - scrollProgress * 6}px`,
          backgroundColor: isSearching ? "rgba(10, 10, 10, 0.9)" : `rgba(10, 10, 10, ${scrollProgress * 0.85})`,
          backdropFilter: isSearching || scrollProgress > 0 ? "blur(20px)" : "none",
          borderWidth: isSearching || scrollProgress > 0 ? "1px" : "0px",
          borderColor: `rgba(255, 255, 255, ${scrollProgress * 0.12 || 0.1})`,
          boxShadow: isSearching || scrollProgress > 0.5 ? "0 10px 30px rgba(0, 0, 0, 0.6)" : "none",
          transition: isSearching ? "all 0.3s cubic-bezier(0.16, 1, 0.3, 1)" : "none",
        }}
        className="fixed left-1/2 -translate-x-1/2 z-50 flex justify-between items-center"
      >
        {isSearching ? (
          <div className="flex items-center w-full gap-4 px-2">
            <span className="text-red-600 text-lg"><CuteText>🔍</CuteText></span>
            <input
              type="text"
              autoFocus
              value={searchQuery}
              onChange={(e) => {
                setSearchQuery(e.target.value);
                if (selectedId || selectedActor || showRequest) {
                  setShowRequest(false);
                  setShowContact(false);
                  setShowDmca(false);
                  setSelectedId(null);
                  setSelectedActor(null);
                  window.history.pushState({}, "", "/");
                }
              }}
              placeholder="Search movies, series, cast..."
              className="w-full bg-transparent text-white placeholder-gray-400 text-sm sm:text-base focus:outline-none"
            />
            <button
              onClick={() => {
                setIsSearching(false);
                setSearchQuery("");
              }}
              className="bg-white/10 hover:bg-white/20 text-gray-300 hover:text-white w-8 h-8 rounded-full flex items-center justify-center text-sm transition"
            ><Ico name="close" className="w-4 h-4" /></button>
          </div>
        ) : (
          <>
            {/* Desktop: logo → home */}
            <div onClick={handleBackToHome} className="hidden md:flex items-center cursor-pointer group">
              {renderBrand()}
            </div>

            {/* Mobile: ☰ (left of logo) opens the side drawer, logo → home */}
            <div className="md:hidden flex items-center gap-3">
              <button
                onClick={() => setDrawerOpen(true)}
                aria-label="Open menu"
                className="w-10 h-10 rounded-full bg-white/10 hover:bg-white/20 border border-white/20 flex items-center justify-center cursor-pointer transition"
              >
                <Ico name="menu" className="w-6 h-6 text-white" />
              </button>
              <div onClick={handleBackToHome} className="cursor-pointer group flex items-center">
                {renderBrand()}
              </div>
            </div>

            <div className="hidden md:flex items-center gap-6 text-sm font-semibold tracking-wide text-gray-300">
              <button
                onClick={handleBackToHome}
                className={`transition-colors duration-200 ${selectedType === "all" && !selectedActor ? "text-white font-bold" : "hover:text-white"}`}
              >
                Home
              </button>

              <button
                onClick={() => goType("movie")}
                className={`transition-colors duration-200 ${selectedType === "movie" ? "text-red-500 font-bold" : "hover:text-white"}`}
              >
                Movies
              </button>

              {/* TV Series Dropdown — hover (mouse) or tap/click (iPad / touch) */}
              <div
                data-menu
                className="relative group py-2"
                onMouseLeave={() => openMenu === "series" && setOpenMenu(null)}
              >
                <button
                  onClick={() => toggleMenu("series")}
                  aria-expanded={openMenu === "series"}
                  className={`transition-colors duration-200 flex items-center gap-1.5 cursor-pointer ${isSeriesFilter ? "text-red-500 font-bold" : "hover:text-white"}`}
                >
                  TV Series{" "}
                  {isSeriesFilter && (
                    <span className="text-xs bg-red-600 text-white px-1.5 py-0.5 rounded-full capitalize">
                      {selectedType.replace("-", " ")}
                    </span>
                  )}
                  <span className={`text-xs text-red-500 transition-transform duration-200 ${openMenu === "series" ? "rotate-180" : ""} [@media(hover:hover)]:group-hover:rotate-180`}><Ico name="chevron-down" className="w-3.5 h-3.5" /></span>
                </button>

                <div className={`absolute top-full left-0 ${openMenu === "series" ? "flex" : "hidden"} [@media(hover:hover)]:group-hover:flex flex-col bg-neutral-900/95 border border-white/10 backdrop-blur-xl rounded-2xl p-2 min-w-[160px] shadow-2xl z-50`}>
                  {[
                    ["series-all", "📺 All TV Series"],
                    ["ongoing", "🔥 Ongoing Series"],
                    ["completed", "✨ Completed Series"],
                  ].map(([val, label]) => (
                    <button
                      key={val}
                      onClick={() => {
                        goType(val);
                        setOpenMenu(null);
                      }}
                      className={`text-left px-3.5 py-2 text-xs rounded-xl transition-all cursor-pointer ${selectedType === val ? "bg-red-600 text-white font-bold" : "text-gray-300 hover:bg-white/10"}`}
                    >
                      <CuteText>{label}</CuteText>
                    </button>
                  ))}
                </div>
              </div>

              {/* Language Dropdown */}
              <div
                data-menu
                className="relative group py-2"
                onMouseLeave={() => openMenu === "language" && setOpenMenu(null)}
              >
                <button
                  onClick={() => toggleMenu("language")}
                  aria-expanded={openMenu === "language"}
                  className="hover:text-white transition-colors duration-200 flex items-center gap-1.5 cursor-pointer"
                >
                  Language{" "}
                  {selectedLanguage !== "All" && (
                    <span className="text-xs bg-red-600 text-white px-1.5 py-0.5 rounded-full">{selectedLanguage}</span>
                  )}
                  <span className={`text-xs text-red-500 transition-transform duration-200 ${openMenu === "language" ? "rotate-180" : ""} [@media(hover:hover)]:group-hover:rotate-180`}><Ico name="chevron-down" className="w-3.5 h-3.5" /></span>
                </button>
                <div className={`absolute top-full left-0 ${openMenu === "language" ? "flex" : "hidden"} [@media(hover:hover)]:group-hover:flex flex-col bg-neutral-900/95 border border-white/10 backdrop-blur-xl rounded-2xl p-2 min-w-[140px] shadow-2xl z-50`}>
                  {languages.map((lang) => (
                    <button
                      key={lang}
                      onClick={() => {
                        setSelectedLanguage(lang);
                        if (selectedId || selectedActor || showRequest) handleBackToHomeKeepFilters();
                        setOpenMenu(null);
                      }}
                      className={`text-left px-3 py-2 text-xs rounded-xl transition-all cursor-pointer ${selectedLanguage === lang ? "bg-red-600 text-white font-bold" : "text-gray-300 hover:bg-white/10"}`}
                    >
                      {lang}
                    </button>
                  ))}
                </div>
              </div>

              {/* Genre Dropdown */}
              <div
                data-menu
                className="relative group py-2"
                onMouseLeave={() => openMenu === "genre" && setOpenMenu(null)}
              >
                <button
                  onClick={() => toggleMenu("genre")}
                  aria-expanded={openMenu === "genre"}
                  className="hover:text-white transition-colors duration-200 flex items-center gap-1.5 cursor-pointer"
                >
                  Genre{" "}
                  {selectedGenre !== "All" && (
                    <span className="text-xs bg-red-600 text-white px-1.5 py-0.5 rounded-full">{selectedGenre}</span>
                  )}
                  <span className={`text-xs text-red-500 transition-transform duration-200 ${openMenu === "genre" ? "rotate-180" : ""} [@media(hover:hover)]:group-hover:rotate-180`}><Ico name="chevron-down" className="w-3.5 h-3.5" /></span>
                </button>
                <div className={`absolute top-full left-0 ${openMenu === "genre" ? "flex" : "hidden"} [@media(hover:hover)]:group-hover:flex flex-col bg-neutral-900/95 border border-white/10 backdrop-blur-xl rounded-2xl p-2 min-w-[140px] shadow-2xl z-50`}>
                  {genres.map((genre) => (
                    <button
                      key={genre}
                      onClick={() => {
                        setSelectedGenre(genre);
                        if (selectedId || selectedActor || showRequest) handleBackToHomeKeepFilters();
                        setOpenMenu(null);
                      }}
                      className={`text-left px-3 py-2 text-xs rounded-xl transition-all cursor-pointer ${selectedGenre === genre ? "bg-red-600 text-white font-bold" : "text-gray-300 hover:bg-white/10"}`}
                    >
                      {genre}
                    </button>
                  ))}
                </div>
              </div>
              {/* Request (red) */}
              <button
                onClick={openRequest}
                className={`text-red-500 hover:text-red-400 font-bold transition-colors duration-200 cursor-pointer py-2 ${showRequest ? "underline underline-offset-8 decoration-2" : ""}`}
              >
                Request
              </button>
            </div>

            <div className="flex items-center gap-3 sm:gap-4">
              <NotificationBell user={user} />
              <button
                onClick={() => setSearchOpen(true)}
                className="h-10 min-w-10 rounded-full bg-white/10 hover:bg-white/20 border border-white/20 flex items-center justify-center gap-2 px-2.5 lg:px-4 text-white transition-all shadow-md active:scale-95"
                title="Search ( / )"
                aria-label="Search"
              >
                <Ico name="search" className="w-5 h-5" />
                <span className="hidden lg:inline text-sm text-gray-300">Search</span>
                <kbd className="hidden lg:inline text-[10px] border border-white/20 rounded px-1.5 py-0.5 text-gray-400">/</kbd>
              </button>
              {authLoading ? (
                <div className="w-10 h-10 rounded-full bg-white/10 animate-pulse" />
              ) : user ? (
                /* Signed in → Google profile picture + account menu */
                <div data-menu className="relative">
                  <button
                    onClick={() => toggleMenu("profile")}
                    aria-label="Account"
                    aria-expanded={openMenu === "profile"}
                    className="w-10 h-10 rounded-full overflow-hidden ring-2 ring-red-600 hover:ring-red-400 transition cursor-pointer flex items-center justify-center bg-red-600 text-white font-bold"
                  >
                    {user.photoURL && !avatarFailed ? (
                      <img
                        src={user.photoURL}
                        alt={user.displayName || "Profile"}
                        referrerPolicy="no-referrer"
                        className="w-full h-full object-cover"
                        onError={() => setAvatarFailed(true)}
                      />
                    ) : (
                      (user.displayName || user.email || "U").charAt(0).toUpperCase()
                    )}
                  </button>

                  {openMenu === "profile" && (
                    <div className="absolute right-0 top-full mt-3 w-72 bg-neutral-900/95 border border-white/10 backdrop-blur-xl rounded-2xl p-4 shadow-2xl z-50 text-left">
                      <div className="flex items-center gap-3 pb-4 border-b border-white/10">
                        <div className="w-12 h-12 rounded-full overflow-hidden ring-2 ring-red-600 flex-shrink-0 flex items-center justify-center bg-red-600 font-bold">
                          {user.photoURL && !avatarFailed ? (
                            <img
                              src={user.photoURL}
                              alt=""
                              referrerPolicy="no-referrer"
                              className="w-full h-full object-cover"
                            />
                          ) : (
                            (user.displayName || user.email || "U").charAt(0).toUpperCase()
                          )}
                        </div>
                        <div className="min-w-0">
                          <p className="font-bold text-sm text-white truncate">{user.displayName || "CineLabz user"}</p>
                          <p className="text-xs text-gray-400 truncate">{user.email}</p>
                        </div>
                      </div>

                      {tg ? (
                        <div className="mt-3 flex items-center gap-2 rounded-full bg-sky-400/15 border border-sky-400/40 text-sky-300 px-3.5 py-2 text-xs font-bold">
                          <TelegramLogo className="w-5 h-5 flex-shrink-0" />
                          <span className="truncate">TG: {tg.username ? `@${tg.username}` : tg.name || "account"} connected</span>
                        </div>
                      ) : BOT_USERNAME ? (
                        <button
                          onClick={connectTelegram}
                          className="w-full mt-3 flex items-center justify-center gap-2 rounded-full bg-sky-400/10 hover:bg-sky-400/20 border border-sky-400/30 text-sky-300 px-3.5 py-2 text-xs font-bold cursor-pointer transition"
                        >
                          <TelegramLogo className="w-5 h-5" /> Connect Telegram for request updates
                        </button>
                      ) : null}

                      <button
                        onClick={openRequest}
                        className="w-full text-left mt-3 px-3 py-2.5 rounded-xl text-sm text-gray-300 hover:bg-white/10 transition cursor-pointer"
                      ><CuteText>
                        🎯 My requests
                      </CuteText></button>
                      <button
                        onClick={openContact}
                        className="w-full text-left mt-1 px-3 py-2.5 rounded-xl text-sm text-gray-300 hover:bg-white/10 transition cursor-pointer"
                      ><CuteText>
                        💬 Contact us
                      </CuteText></button>
                      {isAdminEmail(user.email) && (
                        <a
                          href="/admin"
                          className="block w-full text-left mt-1 px-3 py-2.5 rounded-xl text-sm text-red-400 font-semibold hover:bg-white/10 transition cursor-pointer"
                        ><CuteText>
                          🛠️ Admin panel
                        </CuteText></a>
                      )}
                      <button
                        onClick={async () => {
                          setOpenMenu(null);
                          await signOutUser();
                        }}
                        className="w-full mt-1 px-3 py-2.5 rounded-xl text-sm font-bold bg-red-600/15 text-red-400 hover:bg-red-600 hover:text-white transition cursor-pointer text-center"
                      >
                        Sign Out
                      </button>
                    </div>
                  )}
                </div>
              ) : (
                <button
                  onClick={openSignIn}
                  className="bg-red-600 hover:bg-red-700 text-white text-xs sm:text-sm px-5 py-2 rounded-full font-bold shadow-lg cursor-pointer"
                >
                  Sign In
                </button>
              )}
            </div>
          </>
        )}
      </nav>

      {/* --- MOBILE SIDE DRAWER --- */}
      <div
        onClick={() => setDrawerOpen(false)}
        className={`fixed inset-0 z-[60] bg-black/70 backdrop-blur-sm transition-opacity duration-300 md:hidden ${drawerOpen ? "opacity-100" : "opacity-0 pointer-events-none"}`}
      />
      <aside
        className={`fixed top-0 left-0 z-[70] h-full w-[80%] max-w-xs bg-neutral-950 border-r border-white/10 shadow-2xl flex flex-col transition-transform duration-300 ease-out md:hidden ${drawerOpen ? "translate-x-0" : "-translate-x-full"}`}
      >
        <div className="flex items-center justify-between px-5 py-5 border-b border-white/10">
          <div
            onClick={() => {
              handleBackToHome();
              setDrawerOpen(false);
            }}
            className="cursor-pointer group"
          >
            {renderBrand()}
          </div>
          <button
            onClick={() => setDrawerOpen(false)}
            aria-label="Close menu"
            className="w-9 h-9 rounded-full bg-white/10 hover:bg-white/20 flex items-center justify-center text-sm cursor-pointer"
          ><Ico name="close" className="w-4 h-4" /></button>
        </div>

        <div className="flex-1 overflow-y-auto px-4 py-5 space-y-6">
          <div className="space-y-1.5">
            {[
              ["all", "🏠 Home", () => handleBackToHome()],
              ["movie", "🎬 Movies", () => goType("movie")],
            ].map(([val, label, action]) => (
              <button
                key={val}
                onClick={() => {
                  action();
                  setDrawerOpen(false);
                }}
                className={`w-full text-left px-4 py-3 rounded-xl text-sm font-semibold transition cursor-pointer ${
                  selectedType === val && !selectedActor && !selectedId
                    ? "bg-red-600 text-white"
                    : "text-gray-300 hover:bg-white/10"
                }`}
              >
                <CuteText>{label}</CuteText>
              </button>
            ))}

            <button
              onClick={openRequest}
              className={`w-full text-left px-4 py-3 rounded-xl text-sm font-bold text-red-500 transition cursor-pointer ${showRequest ? "bg-red-600/15" : "hover:bg-white/10"}`}
            ><CuteText>
              🎯 Request
            </CuteText></button>
            <button
              onClick={openContact}
              className={`w-full text-left px-4 py-3 rounded-xl text-sm font-semibold transition cursor-pointer ${showContact ? "bg-white/10 text-white" : "text-gray-300 hover:bg-white/10"}`}
            ><CuteText>
              💬 Contact us
            </CuteText></button>

            <p className="px-4 pt-3 pb-1 text-[11px] uppercase tracking-widest text-gray-500 font-bold">TV Series</p>
            {[
              ["series-all", "📺 All TV Series"],
              ["ongoing", "🔥 Ongoing Series"],
              ["completed", "✨ Completed Series"],
            ].map(([val, label]) => (
              <button
                key={val}
                onClick={() => {
                  goType(val);
                  setDrawerOpen(false);
                }}
                className={`w-full text-left px-4 py-3 rounded-xl text-sm font-semibold transition cursor-pointer ${
                  selectedType === val && !selectedActor && !selectedId
                    ? "bg-red-600 text-white"
                    : "text-gray-300 hover:bg-white/10"
                }`}
              >
                <CuteText>{label}</CuteText>
              </button>
            ))}
          </div>

          <div>
            <p className="px-1 pb-2 text-[11px] uppercase tracking-widest text-gray-500 font-bold">Language</p>
            <div className="flex flex-wrap gap-2">
              {languages.map((lang) => (
                <button
                  key={lang}
                  onClick={() => {
                    setSelectedLanguage(lang);
                    if (selectedId || selectedActor || showRequest) handleBackToHomeKeepFilters();
                    setDrawerOpen(false);
                  }}
                  className={`px-3.5 py-1.5 rounded-full text-xs font-semibold transition cursor-pointer ${
                    selectedLanguage === lang ? "bg-red-600 text-white" : "bg-white/10 text-gray-300 hover:bg-white/20"
                  }`}
                >
                  {lang}
                </button>
              ))}
            </div>
          </div>

          <div>
            <p className="px-1 pb-2 text-[11px] uppercase tracking-widest text-gray-500 font-bold">Genre</p>
            <div className="flex flex-wrap gap-2">
              {genres.map((genre) => (
                <button
                  key={genre}
                  onClick={() => {
                    setSelectedGenre(genre);
                    if (selectedId || selectedActor || showRequest) handleBackToHomeKeepFilters();
                    setDrawerOpen(false);
                  }}
                  className={`px-3.5 py-1.5 rounded-full text-xs font-semibold transition cursor-pointer ${
                    selectedGenre === genre ? "bg-red-600 text-white" : "bg-white/10 text-gray-300 hover:bg-white/20"
                  }`}
                >
                  {genre}
                </button>
              ))}
            </div>
          </div>
        </div>

        <div className="px-5 py-4 border-t border-white/10 flex items-center justify-between">
          <span className="text-[11px] text-gray-500">© 2026 CineLabz</span>
          <div className="flex gap-2">
            {SOCIAL_LINKS.map((s) => (
              <a
                key={s.name}
                href={s.href}
                target="_blank"
                rel="noopener noreferrer"
                aria-label={s.name}
                className="w-8 h-8 rounded-full bg-white/10 flex items-center justify-center text-gray-300 hover:text-white"
              >
                {s.icon}
              </a>
            ))}
          </div>
        </div>
      </aside>

      {/* --- 1. ACTOR PAGE --- */}
      {showDmca ? (
        /* --- DMCA POLICY PAGE --- */
        <DmcaPage onBack={handleBackToHome} />
      ) : showContact ? (
        /* --- CONTACT US PAGE --- */
        <ContactPage user={user} authLoading={authLoading} onSignIn={openSignIn} onBack={handleBackToHome} />
      ) : showRequest ? (
        /* --- 0. REQUEST PAGE (sign-in required) --- */
        <RequestPage
          user={user}
          authLoading={authLoading}
          onSignIn={openSignIn}
          onBack={handleBackToHome}
          tg={tg}
          onConnectTelegram={BOT_USERNAME ? connectTelegram : null}
          movies={movies}
          onOpenTitle={handleSelectMovie}
        />
      ) : selectedActor ? (
        <div className="pt-28 sm:pt-36 w-full min-w-0 max-w-7xl mx-auto px-6 pb-16 space-y-8">
          <button
            onClick={handleBackToHome}
            className="bg-white/10 hover:bg-white/20 border border-white/10 px-5 py-2.5 rounded-xl text-sm flex items-center gap-2 cursor-pointer transition"
          ><Ico name="chevron-left" className="w-4 h-4" /> Back to Home</button>

          <div className="bg-neutral-900/80 border border-white/10 p-6 sm:p-10 rounded-3xl backdrop-blur-xl flex flex-col sm:flex-row items-center gap-6 sm:gap-8 shadow-2xl">
            <div className="relative w-32 h-32 sm:w-40 sm:h-40 rounded-full overflow-hidden border-4 border-red-600 shadow-xl flex-shrink-0">
              <img
                src={actorPhoto || FALLBACK_ACTOR}
                alt={selectedActor}
                className="w-full h-full object-cover"
                onError={onImgError(FALLBACK_ACTOR)}
              />
            </div>
            <div className="text-center sm:text-left space-y-2">
              <span className="bg-red-600/20 text-red-500 border border-red-600/30 text-xs px-3 py-1 rounded-full font-bold uppercase tracking-wider">
                Actor / Cast Member
              </span>
              <h1 className="text-3xl sm:text-5xl font-black">{selectedActor}</h1>
              <p className="text-gray-400 text-sm">
                Starring in {actorMovies.length} movie{actorMovies.length === 1 ? "" : "s"} & TV series on CineLabz
              </p>
            </div>
          </div>

          <div className="space-y-6">
            <h2 className="text-xl sm:text-2xl font-bold flex items-center gap-2"><CuteText>
              🎬 Movies & TV Series starring </CuteText><span className="text-red-500">{selectedActor}</span>
            </h2>
            {actorMovies.length === 0 ? (
              <div className="text-center py-16 text-gray-400 bg-neutral-900/40 rounded-2xl border border-white/5">
                <p>No other movies found for this cast member.</p>
              </div>
            ) : (
              <div className="grid grid-cols-2 md:grid-cols-3 lg:grid-cols-4 gap-3 sm:gap-8">
                {actorMovies.map((item) => (
                  <div key={item.id}>{renderCard(item)}</div>
                ))}
              </div>
            )}
          </div>
        </div>
      ) : selectedMovie ? (
        /* --- 2. WATCH PAGE --- */
        <div className="pt-24 sm:pt-36 w-full min-w-0 max-w-6xl mx-auto px-4 sm:px-6 pb-16 space-y-6 sm:space-y-8">
          <div className="flex justify-between items-center gap-2 flex-wrap">
            <button
              onClick={handleBackToHome}
              className="bg-white/10 hover:bg-white/20 border border-white/10 px-4 sm:px-5 py-2.5 rounded-xl text-sm flex items-center gap-2 cursor-pointer transition"
            ><Ico name="chevron-left" className="w-4 h-4" /> Back to Home</button>
            <button
              onClick={async () => {
                try {
                  await navigator.clipboard.writeText(window.location.href);
                  showToast("Link copied ✓");
                } catch {
                  window.prompt("Copy this link:", window.location.href);
                }
              }}
              className="bg-red-600 hover:bg-red-700 px-4 sm:px-5 py-2.5 rounded-xl text-xs font-bold transition flex items-center gap-2 shadow-lg shadow-red-600/30 cursor-pointer"
            >
              🔗 Share Movie Link
            </button>
          </div>

          <div className="space-y-4">
            <div className="flex flex-col sm:flex-row justify-between items-start sm:items-center gap-4">
              <div>
                <h1 className="text-2xl sm:text-4xl font-extrabold tracking-wide">
                  {selectedMovie.title}
                  {selectedMovie.adult && <AdultBadge size="md" className="ml-3 align-middle" />}
                </h1>
                <p className="text-xs sm:text-sm text-gray-400 mt-1">
                  {selectedMovie.genres?.length ? selectedMovie.genres.join(" / ") : selectedMovie.category} •{" "}
                  {selectedMovie.language} • <Ico name="star" className="inline-block w-[1.1em] h-[1.1em] align-[-0.18em]" /> {selectedMovie.rating}
                </p>
                {activeEpisode && (
                  <p className="text-xs sm:text-sm text-gray-200 font-semibold mt-1">
                    Season {activeSeason.number} • Episode {activeEpisode.number}
                    {activeEpisode.title ? ` — ${activeEpisode.title}` : ""}
                  </p>
                )}
                {selectedMovie.tagline && (
                  <p className="text-xs text-red-400 italic mt-1">{selectedMovie.tagline}</p>
                )}
              </div>

              {source?.videoLinks && isMegaEmbed && (
                <div className="flex items-center justify-between sm:justify-start gap-2 w-full sm:w-auto bg-neutral-900 border border-white/10 px-4 py-2 rounded-xl shadow-lg">
                  <span className="text-xs text-gray-400 font-bold uppercase tracking-wider">Quality:</span>
                  <select
                    value={selectedQuality}
                    onChange={(e) => setSelectedQuality(e.target.value)}
                    className="bg-transparent text-red-500 font-bold text-sm focus:outline-none cursor-pointer"
                  >
                    {qualityKeys.map((q) => (
                      <option key={q} value={q} className="bg-neutral-900 text-white">
                        {q} HD
                      </option>
                    ))}
                  </select>
                </div>
              )}
            </div>

            <NoticeBar notice={selectedMovie.notice} />

            {AltPlayer ? (
              <AltPlayer
                url={source.altServers[altId]}
                poster={selectedMovie.backdrop || selectedMovie.poster || FALLBACK_POSTER}
                title={downloadTitle}
                subtitles={subtitleList}
              />
            ) : isMegaEmbed ? (
              <div className="relative aspect-video bg-black -mx-4 sm:mx-0 rounded-none sm:rounded-3xl overflow-hidden shadow-2xl border-y sm:border border-white/10">
                <iframe
                  src={currentLink}
                  className="w-full h-full border-0"
                  allow="fullscreen; autoplay"
                  allowFullScreen
                  loading="lazy"
                ></iframe>
              </div>
            ) : finalSrc ? (
              <AdvancedPlayer
                key={`${selectedMovie.id}-${activeSeason?.number ?? 0}-${activeEpisode?.number ?? 0}`}
                src={finalSrc}
                isHls={isHlsUrl}
                onProgress={saveProgress}
                onNext={nextEp ? goNext : undefined}
                nextLabel={nextEp ? `S${nextEp.season} · E${nextEp.episode}${nextEp.title ? ` — ${nextEp.title}` : ""}` : ""}
                poster={selectedMovie.backdrop || selectedMovie.poster || FALLBACK_POSTER}
                subtitles={subtitleList}
                title={downloadTitle}
                storageKey={`${selectedMovie.id}-${activeEpisode ? `${activeSeason.number}-${activeEpisode.number}` : "m"}`}
                qualities={qualityKeys}
                quality={qualityKeys.includes(selectedQuality) ? selectedQuality : qualityKeys[0] || ""}
                onQuality={setSelectedQuality}
              />
            ) : (
              <div className="relative aspect-video bg-black -mx-4 sm:mx-0 rounded-none sm:rounded-3xl border-y sm:border border-white/10 flex items-center justify-center">
                <div className="w-10 h-10 rounded-full border-4 border-red-600/30 border-t-red-600 animate-spin" />
              </div>
            )}

            <ServerBar servers={serverList} value={altId} onChange={setServer} />

            {nextEp && (
              <div className="flex justify-end">
                <button onClick={goNext} className="bg-white/10 hover:bg-red-600 border border-white/10 px-4 py-2 rounded-xl text-xs sm:text-sm font-bold transition cursor-pointer">
                  Next episode: S{nextEp.season} · E{nextEp.episode} →
                </button>
              </div>
            )}

            {/* TV series: season dropdown + episode list */}
            {selectedMovie.seasons && (
              <SeasonEpisodes
                seasons={selectedMovie.seasons}
                seasonNo={activeSeason?.number}
                episodeNo={activeEpisode?.number}
                onSeason={(n) => {
                  setSelectedSeason(n);
                  const first = selectedMovie.seasons.find((s) => s.number === n)?.episodes?.[0];
                  setSelectedEpisode(first?.number ?? 1);
                }}
                onEpisode={setSelectedEpisode}
              />
            )}

            {/* Download: Direct (servers popup) + Telegram bot */}
            <DownloadButtons downloads={source?.downloads} title={downloadTitle} subtitleUrl={subtitleDownloadUrl} />
          </div>

          {/* ABOUT */}
          <section className="relative overflow-hidden rounded-3xl border border-white/10 bg-neutral-950">
            {(selectedMovie.backdrop || selectedMovie.poster) && (
              <img
                src={selectedMovie.backdrop || selectedMovie.poster}
                alt=""
                aria-hidden="true"
                className="absolute inset-0 w-full h-full object-cover opacity-25 scale-110 blur-sm"
                onError={(e) => (e.target.style.display = "none")}
              />
            )}
            <div className="absolute inset-0 bg-gradient-to-t from-neutral-950 via-neutral-950/85 to-neutral-950/50" />
            <div className="pointer-events-none absolute -top-24 -left-24 w-72 h-72 rounded-full bg-red-600/20 blur-3xl" />

            <div className="relative p-5 sm:p-8 space-y-8">
              <div className="flex items-center gap-3">
                <span className="w-1.5 h-7 rounded-full bg-gradient-to-b from-red-500 to-red-800" />
                <h2 className="text-xl sm:text-2xl font-black tracking-tight">
                  About this {selectedMovie.type === "series" ? "series" : "movie"}
                </h2>
              </div>

              <div className="flex flex-col sm:flex-row gap-6 sm:gap-8">
                <div className="relative self-center sm:self-start flex-shrink-0">
                  <div className="absolute -inset-2 rounded-3xl bg-gradient-to-br from-red-600/50 to-transparent blur-xl opacity-60" />
                  <img
                    src={selectedMovie.poster || FALLBACK_POSTER}
                    alt={selectedMovie.title}
                    className="relative w-40 sm:w-52 rounded-2xl shadow-2xl ring-1 ring-white/20"
                    onError={onImgError(FALLBACK_POSTER)}
                  />
                </div>

                <div className="min-w-0 flex-1 space-y-5">
                  <div>
                    <h3 className="text-2xl sm:text-3xl font-black leading-tight">{selectedMovie.title}</h3>
                    {selectedMovie.tagline && <p className="text-sm text-red-400 italic mt-1">“{selectedMovie.tagline}”</p>}
                  </div>

                  <div className="flex flex-wrap gap-2 text-xs font-bold">
                    {selectedMovie.rating && (
                      <span className="inline-flex items-center gap-1 bg-yellow-400/15 border border-yellow-400/30 text-yellow-300 px-3 py-1.5 rounded-full"><Ico name="star" className="inline-block w-[1.1em] h-[1.1em] align-[-0.18em]" /> {selectedMovie.rating}</span>
                    )}
                    {selectedMovie.adult && (
                      <span className="inline-flex items-center gap-2 bg-red-600/10 border border-red-600/30 text-red-200 pl-1.5 pr-3 py-1 rounded-full">
                        <AdultBadge size="sm" /> Adults only
                      </span>
                    )}
                    {selectedMovie.year && <span className="bg-white/10 border border-white/10 px-3 py-1.5 rounded-full">{selectedMovie.year}</span>}
                    {selectedMovie.language && <span className="bg-white/10 border border-white/10 px-3 py-1.5 rounded-full"><Ico name="globe" className="inline-block w-[1.1em] h-[1.1em] align-[-0.18em]" /> {selectedMovie.language}</span>}
                    {selectedMovie.quality && <span className="bg-red-600/20 border border-red-600/40 text-red-300 px-3 py-1.5 rounded-full">{selectedMovie.quality}</span>}
                    {selectedMovie.type === "series" && selectedMovie.status && (
                      <span className="bg-sky-400/15 border border-sky-400/30 text-sky-300 px-3 py-1.5 rounded-full capitalize">{selectedMovie.status}</span>
                    )}
                    {selectedMovie.seasons?.length > 0 && (
                      <span className="bg-white/10 border border-white/10 px-3 py-1.5 rounded-full">
                        {selectedMovie.seasons.length} season{selectedMovie.seasons.length === 1 ? "" : "s"} •{" "}
                        {selectedMovie.seasons.reduce((n, s) => n + s.episodes.length, 0)} episodes
                      </span>
                    )}
                  </div>

                  {(() => {
                    const g = selectedMovie.genres?.length
                      ? selectedMovie.genres
                      : (selectedMovie.category || "").split("/").map((x) => x.trim()).filter(Boolean);
                    return g.length > 0 ? (
                      <div className="flex flex-wrap gap-2">
                        {g.map((x) => (
                          <span key={x} className="text-[11px] font-semibold tracking-wide text-gray-300 border border-white/15 rounded-full px-3 py-1">
                            {x}
                          </span>
                        ))}
                      </div>
                    ) : null;
                  })()}

                  {selectedMovie.overview ? (
                    <p className="text-gray-300 text-sm sm:text-base leading-relaxed">{selectedMovie.overview}</p>
                  ) : (
                    !selectedMovie.sinhalaDescription && <p className="text-gray-500 text-sm">Loading description…</p>
                  )}

                  {selectedMovie.sinhalaDescription && (
                    <div className="rounded-2xl bg-white/5 border border-white/10 border-l-4 border-l-red-600 px-4 py-3">
                      <p className="text-[10px] font-black uppercase tracking-widest text-red-400 mb-1">සිංහල විස්තරය</p>
                      <p className="text-gray-200 text-sm sm:text-base leading-relaxed">{selectedMovie.sinhalaDescription}</p>
                    </div>
                  )}

                  {selectedMovie.director && (
                    <p className="text-sm text-gray-400">
                      <span className="text-gray-200 font-semibold">Director:</span> {selectedMovie.director}
                    </p>
                  )}
                </div>
              </div>

              <div>
                <div className="flex justify-between items-center mb-4 gap-2 flex-wrap">
                  <h3 className="text-base font-black uppercase tracking-wider">Top Cast / ප්‍රධාන නළුවන්</h3>
                  <span className="text-xs text-gray-500">Tap a cast member to see their films</span>
                </div>

                {selectedMovie.castList && selectedMovie.castList.length > 0 ? (
                  <div className="flex gap-4 overflow-x-auto snap-x pb-4 scroll-smooth" style={{ scrollbarWidth: "none", msOverflowStyle: "none" }}>
                    {selectedMovie.castList.map((actor, idx) => (
                      <div
                        key={`${actor.name}-${idx}`}
                        onClick={() => handleSelectActor(actor.name)}
                        className="snap-start min-w-[140px] w-[150px] bg-white/5 border border-white/10 p-3 rounded-2xl hover:bg-white/10 hover:border-red-600/50 hover:-translate-y-1 transition-all duration-300 group cursor-pointer flex-shrink-0 flex flex-col items-center text-center"
                      >
                        <div className="relative w-20 h-20 mb-3 rounded-full overflow-hidden ring-2 ring-red-600/40 group-hover:ring-red-600 transition">
                          <img
                            src={actor.image || FALLBACK_ACTOR}
                            alt={actor.name}
                            loading="lazy"
                            className="w-full h-full object-cover group-hover:scale-110 transition duration-300"
                            onError={onImgError(FALLBACK_ACTOR)}
                          />
                        </div>
                        <h4 className="font-bold text-xs text-white group-hover:text-red-500 transition line-clamp-1">{actor.name}</h4>
                        <p className="text-[10px] text-gray-400 line-clamp-1 mt-0.5">{actor.role}</p>
                      </div>
                    ))}
                  </div>
                ) : (
                  <p className="text-xs text-gray-400">
                    {tmdbData[selectedMovie.id] ? selectedMovie.cast || "Cast information not available." : "Loading cast…"}
                  </p>
                )}
              </div>
            </div>
          </section>

          <RecentUploads
            items={recentAll.filter((m) => m.id !== selectedMovie.id).slice(0, 14)}
            onSelect={handleSelectMovie}
            fallback={FALLBACK_POSTER}
            title="Recently uploaded"
          />

          {/* COMMENTS (sign in to post) */}
          <Comments contentId={selectedMovie.id} user={user} authLoading={authLoading} onSignIn={openSignIn} />
        </div>
      ) : selectedId && !selectedMovie && !titlesReady ? (
        /* opened a movie link directly: wait for the list instead of flashing the home page */
        <div className="pt-48 flex justify-center">
          <div className="w-12 h-12 rounded-full border-4 border-red-600/30 border-t-red-600 animate-spin" />
        </div>
      ) : (
        /* --- 3. HOME --- */
        <div>
          {showHero && !heroItem && showSkeleton && <div className="h-[100svh] w-full bg-neutral-900 animate-pulse" />}
          {showHero && heroItem && (
            <div
              className="relative h-[100svh] min-h-[560px] w-full flex items-end overflow-hidden"
              onMouseEnter={() => setHeroPaused(true)}
              onMouseLeave={() => setHeroPaused(false)}
            >
              <div className="absolute inset-0 bg-neutral-900">
                {heroSlides.map((s, i) => (
                  <img
                    key={s.item.id}
                    src={s.item.backdrop || FALLBACK_POSTER}
                    alt={s.item.title}
                    className={`absolute inset-0 w-full h-full object-cover transition-opacity duration-1000 ${i === heroIndex ? "opacity-100" : "opacity-0"}`}
                    style={{ animation: i === heroIndex ? "kenburns 18s ease-out both" : "none" }}
                    onError={onImgError(FALLBACK_POSTER)}
                  />
                ))}
                <div className="absolute inset-0 bg-gradient-to-t from-[#0a0a0a] via-[#0a0a0a]/55 to-black/25" />
                <div className="absolute inset-0 bg-gradient-to-r from-[#0a0a0a] via-[#0a0a0a]/50 to-transparent" />
                <div className="absolute inset-x-0 bottom-0 h-40 bg-gradient-to-t from-[#0a0a0a] to-transparent" />
              </div>

              <div key={heroItem.id} className="relative z-10 w-full max-w-7xl mx-auto px-6 sm:px-10 pb-24 sm:pb-28 space-y-5 animate-[fadeIn_0.8s_ease]">
                <div className="flex flex-wrap items-center gap-2.5">
                  <span className="bg-red-600 text-white text-[11px] px-3 py-1 rounded-full font-black uppercase tracking-wider shadow-lg shadow-red-600/40">{activeHero.label}</span>
                  {heroItem.rating && <span className="text-yellow-300 font-bold text-sm bg-black/50 px-2.5 py-1 rounded-full"><Ico name="star" className="inline-block w-[1.1em] h-[1.1em] align-[-0.18em]" /> {heroItem.rating}</span>}
                  {heroItem.year && <span className="text-gray-200 text-sm font-semibold bg-black/50 px-2.5 py-1 rounded-full">{heroItem.year}</span>}
                  {heroItem.language && <span className="text-gray-200 text-sm font-semibold bg-black/50 px-2.5 py-1 rounded-full"><Ico name="globe" className="inline-block w-[1.1em] h-[1.1em] align-[-0.18em]" /> {heroItem.language}</span>}
                  {heroItem.adult && <AdultBadge size="md" />}
                </div>
                <h1 className="text-4xl sm:text-6xl lg:text-7xl font-black leading-[1.05] max-w-3xl drop-shadow-2xl">{heroItem.title}</h1>
                {(heroItem.genres?.length ? heroItem.genres : (heroItem.category || "").split("/").map((x) => x.trim()).filter(Boolean)).length > 0 && (
                  <div className="flex flex-wrap gap-2">
                    {(heroItem.genres?.length ? heroItem.genres : (heroItem.category || "").split("/").map((x) => x.trim()).filter(Boolean)).slice(0, 4).map((g) => (
                      <span key={g} className="text-[11px] font-semibold tracking-wide text-gray-200 border border-white/25 rounded-full px-3 py-1">{g}</span>
                    ))}
                  </div>
                )}
                <p className="text-gray-300 text-sm sm:text-lg line-clamp-3 max-w-2xl leading-relaxed">{heroItem.overview || heroItem.sinhalaDescription}</p>
                <div className="flex flex-wrap items-center gap-3 pt-2">
                  <button
                    onClick={() => handleSelectMovie(heroItem)}
                    className="bg-gradient-to-r from-red-600 to-red-500 hover:from-red-700 hover:to-red-600 text-white px-8 py-3.5 rounded-2xl font-bold flex items-center gap-3 shadow-2xl shadow-red-600/40 hover:-translate-y-0.5 transition cursor-pointer"
                  ><Ico name="play" className="inline-block w-[1.1em] h-[1.1em] align-[-0.18em] mr-1" />Watch Now</button>
                  <button
                    onClick={() => document.getElementById("collection")?.scrollIntoView({ behavior: "smooth" })}
                    className="bg-white/10 hover:bg-white/20 border border-white/25 text-white px-6 py-3.5 rounded-2xl font-semibold transition cursor-pointer"
                  >
                    Browse all ↓
                  </button>
                </div>

                {heroSlides.length > 1 && (
                  <div className="flex items-center gap-2 pt-3">
                    <button onClick={() => setHeroIndex((i) => (i - 1 + heroSlides.length) % heroSlides.length)} aria-label="Previous" className="w-8 h-8 rounded-full bg-white/10 hover:bg-red-600 flex items-center justify-center transition cursor-pointer"><Ico name="chevron-left" className="w-4 h-4" /></button>
                    {heroSlides.map((s, i) => (
                      <button
                        key={s.item.id}
                        onClick={() => setHeroIndex(i)}
                        aria-label={`Show ${s.item.title}`}
                        className={`h-1.5 rounded-full transition-all duration-500 ${i === heroIndex ? "w-8 bg-red-600" : "w-3 bg-white/30 hover:bg-white/60"}`}
                      />
                    ))}
                    <button onClick={() => setHeroIndex((i) => (i + 1) % heroSlides.length)} aria-label="Next" className="w-8 h-8 rounded-full bg-white/10 hover:bg-red-600 flex items-center justify-center transition cursor-pointer"><Ico name="chevron-right" className="w-4 h-4" /></button>
                  </div>
                )}
              </div>
              <div className="pointer-events-none absolute bottom-5 inset-x-0 hidden sm:flex justify-center text-white/60 text-xl animate-bounce">⌄</div>
            </div>
          )}

          {showHero && (continueEntries.length > 0 || recentAll.length > 0) && (
            <div className="max-w-7xl w-full mx-auto px-6 pt-10 space-y-12">
              <ContinueWatching entries={continueEntries} onResume={(item, c) => handleSelectMovie(item, { season: c.season, episode: c.episode })} fallback={FALLBACK_POSTER} />
              {hasFlagged && trendingNow.length > 0 && <RecentUploads items={trendingNow} onSelect={handleSelectMovie} fallback={FALLBACK_POSTER} title="Trending now" />}
              <RecentUploads items={recentAll.slice(0, 14)} onSelect={handleSelectMovie} fallback={FALLBACK_POSTER} title="Recently uploaded" />
            </div>
          )}

          {showTrending && selectedType === "movie" &&
            renderTrending(trendingMovies, movieCarouselRef, "Trending Movies Top 10")}
          {showTrending && isSeriesFilter &&
            renderTrending(trendingSeries, seriesCarouselRef, "Trending TV Series Top 10")}

          <div
            id="collection"
            className={`max-w-7xl w-full mx-auto px-6 py-8 scroll-mt-28 ${showHero ? "pt-12" : showTrending ? "" : "pt-28"}`}
          >
            <div className="flex justify-between items-center mb-8 gap-3 flex-wrap">
              <h2 className="text-2xl sm:text-3xl font-black capitalize">
                {isSearchActive ? (
                  <>
                    Results for “<span className="text-red-500">{searchQuery.trim()}</span>”
                    <span className="text-sm font-semibold text-gray-400 ml-3">
                      {filteredMovies.length} found
                    </span>
                    <button onClick={() => setSearchQuery("")} className="ml-3 align-middle text-xs normal-case bg-white/10 hover:bg-white/20 px-3 py-1 rounded-full font-semibold text-gray-300 cursor-pointer transition">
                      Clear ✕
                    </button>
                  </>
                ) : selectedType === "all" ? (
                  "All Movies & TV Series"
                ) : selectedType === "series-all" ? (
                  "All TV Series Collection"
                ) : (
                  `${selectedType} Collection`
                )}
              </h2>
              {(selectedLanguage !== "All" || selectedGenre !== "All" || selectedType !== "all") && (
                <button
                  onClick={() => {
                    setSelectedLanguage("All");
                    setSelectedGenre("All");
                    setSelectedType("all");
                  }}
                  className="text-xs bg-white/10 hover:bg-white/20 px-3 py-1.5 rounded-full text-gray-300 cursor-pointer"
                >
                  Reset Filters ✕
                </button>
              )}
            </div>

            {!isSearchActive && (
              <div className="space-y-3 mb-8">
                <div className="flex items-center gap-2 overflow-x-auto pb-1 -mx-6 px-6 sm:mx-0 sm:px-0" style={{ scrollbarWidth: "none" }}>
                  {[["all", "All"], ["movie", "Movies"], ["series-all", "TV Series"]].map(([v, l]) => (
                    <button key={v} onClick={() => setSelectedType(v)} className={chip(selectedType === v)}>{l}</button>
                  ))}
                  <span className="w-px h-6 bg-white/15 mx-1 flex-shrink-0" />
                  {languages.map((l) => (
                    <button key={l} onClick={() => setSelectedLanguage(l)} className={chip(selectedLanguage === l)}>{l === "All" ? "Any language" : l}</button>
                  ))}
                </div>
                <div className="flex items-center gap-2 overflow-x-auto pb-1 -mx-6 px-6 sm:mx-0 sm:px-0" style={{ scrollbarWidth: "none" }}>
                  {genres.map((g) => (
                    <button key={g} onClick={() => setSelectedGenre(g)} className={chip(selectedGenre === g)}>{g === "All" ? "Any genre" : g}</button>
                  ))}
                  <span className="flex-1" />
                  <select value={sortBy} onChange={(e) => setSortBy(e.target.value)} aria-label="Sort" className="flex-shrink-0 bg-neutral-900 border border-white/10 rounded-full px-4 py-2 text-xs font-semibold text-gray-200 focus:outline-none cursor-pointer">
                    <option value="new">Newest first</option>
                    <option value="rating">Top rated</option>
                    <option value="az">A → Z</option>
                  </select>
                </div>
              </div>
            )}

            {showSkeleton ? (
              <div className="grid grid-cols-2 md:grid-cols-3 lg:grid-cols-4 gap-3 sm:gap-8">
                {Array.from({ length: 8 }).map((_, i) => (
                  <div key={i} className="rounded-2xl overflow-hidden bg-neutral-900 border border-white/5 animate-pulse">
                    <div className="aspect-[2/3] bg-neutral-800" />
                    <div className="p-3 sm:p-4 space-y-2">
                      <div className="h-3 w-2/3 bg-neutral-800 rounded" />
                      <div className="h-4 w-full bg-neutral-800 rounded" />
                    </div>
                  </div>
                ))}
              </div>
            ) : filteredMovies.length === 0 ? (
              <div className="text-center py-20 text-gray-400">
                <p className="text-lg"><CuteText>No movies or series found! 🔍</CuteText></p>
              </div>
            ) : (
              <div className="grid grid-cols-2 md:grid-cols-3 lg:grid-cols-4 gap-3 sm:gap-8">
                {pagedMovies.map((item) => (
                  <div key={item.id}>{renderCard(item)}</div>
                ))}
              </div>
            )}

            {/* PAGINATION */}
            {totalPages > 1 && (
              <div className="flex items-center justify-center gap-2 mt-12 flex-wrap">
                <button
                  onClick={() => goToPage(currentPage - 1)}
                  disabled={currentPage === 1}
                  className="px-4 py-2 rounded-xl text-sm font-semibold bg-white/10 hover:bg-white/20 disabled:opacity-30 disabled:cursor-not-allowed transition cursor-pointer"
                >
                  ← Prev
                </button>
                {pageList.map((p, i) =>
                  p === "…" ? (
                    <span key={`dots-${i}`} className="px-2 text-gray-500">
                      …
                    </span>
                  ) : (
                    <button
                      key={p}
                      onClick={() => goToPage(p)}
                      className={`w-10 h-10 rounded-xl text-sm font-bold transition cursor-pointer ${
                        p === currentPage
                          ? "bg-red-600 text-white shadow-lg shadow-red-600/30"
                          : "bg-white/10 hover:bg-white/20 text-gray-300"
                      }`}
                    >
                      {p}
                    </button>
                  )
                )}
                <button
                  onClick={() => goToPage(currentPage + 1)}
                  disabled={currentPage === totalPages}
                  className="px-4 py-2 rounded-xl text-sm font-semibold bg-white/10 hover:bg-white/20 disabled:opacity-30 disabled:cursor-not-allowed transition cursor-pointer"
                >
                  Next →
                </button>
              </div>
            )}
          </div>
        </div>
      )}

      {/* --- GOOGLE SIGN-IN POPUP --- */}
      <style>{GLOBAL_CSS}</style>

      {toast && (
        <div className="fixed left-1/2 -translate-x-1/2 bottom-24 z-[140] bg-neutral-900 border border-white/10 text-sm font-semibold px-5 py-3 rounded-full shadow-2xl" style={{ animation: "fadeIn .3s ease" }}>
          {toast}
        </div>
      )}
      {showTop && (
        <button
          onClick={() => window.scrollTo({ top: 0, behavior: "smooth" })}
          aria-label="Back to top"
          className="fixed z-[80] left-4 sm:left-6 w-11 h-11 rounded-full bg-neutral-900 hover:bg-red-600 border border-white/15 flex items-center justify-center shadow-2xl transition cursor-pointer"
          style={{ bottom: "calc(1rem + env(safe-area-inset-bottom))" }}
        >
          <Ico name="arrow-up" className="w-5 h-5" />
        </button>
      )}
      <SearchOverlay
        open={searchOpen}
        onClose={() => setSearchOpen(false)}
        items={movies}
        fallback={FALLBACK_POSTER}
        onOpenTitle={handleSelectMovie}
        onOpenActor={handleSelectActor}
        onRequest={openRequest}
        onSeeAll={(q) => {
          setShowRequest(false);
          setShowContact(false);
          setShowDmca(false);
          setSelectedId(null);
          setSelectedActor(null);
          window.history.pushState({}, "", "/");
          setSearchQuery(q);
          window.scrollTo({ top: 0, behavior: "smooth" });
        }}
      />
      <Novie
        items={movies}
        onOpenTitle={handleSelectMovie}
        fallback={FALLBACK_POSTER}
        actions={{ request: openRequest, contact: openContact, dmca: openDmca, telegram: BOT_USERNAME ? connectTelegram : openContact, home: handleBackToHome }}
      />
      <StartupPopup />

      <SignInModal
        open={showSignIn && !user}
        onClose={() => setShowSignIn(false)}
        onGoogle={signIn}
        error={authError}
        reason={
          showContact
            ? "Sign in with your Google account to send a message to the admin."
            : showRequest
            ? "Sign in with your Google account to request movies & TV series."
            : selectedMovie
            ? "Sign in with your Google account to join the comments."
            : undefined
        }
      />

      {/* --- FOOTER --- */}
      <div className="mt-auto">
        <TmdbAttribution />
      <footer className="border-t border-white/10 bg-black/40 backdrop-blur-md">
        <nav className="max-w-7xl mx-auto px-6 pt-8 flex flex-wrap justify-center sm:justify-start gap-x-7 gap-y-2 text-sm text-gray-400">
          <button onClick={handleBackToHome} className="hover:text-white transition cursor-pointer">Home</button>
          <button onClick={openRequest} className="hover:text-white transition cursor-pointer">Request a title</button>
          <button onClick={openContact} className="hover:text-white transition cursor-pointer">Contact us</button>
          <button onClick={openDmca} className="hover:text-white transition cursor-pointer">DMCA</button>
        </nav>
        <div className="max-w-7xl mx-auto px-6 py-6 flex flex-col sm:flex-row items-center justify-between gap-4">
          <p className="text-xs sm:text-sm text-gray-400 text-center sm:text-left">
            © 2026 <span className="text-red-500 font-bold">CineLabz</span>. All rights reserved
            <span className="mx-2 text-gray-600">|</span>
            Developed by <span className="text-white font-semibold">Shakya Rishmika</span>
            <span className="mx-2 text-gray-600">|</span>
            <button onClick={openDmca} className="text-gray-300 hover:text-red-500 underline-offset-4 hover:underline cursor-pointer transition">
              DMCA Policy
            </button>
          </p>

          <div className="flex items-center gap-3">
            {SOCIAL_LINKS.map((s) => (
              <a
                key={s.name}
                href={s.href}
                target="_blank"
                rel="noopener noreferrer"
                aria-label={s.name}
                title={s.name}
                className={`w-10 h-10 rounded-full bg-white/10 border border-white/10 flex items-center justify-center text-gray-300 transition-all duration-300 hover:-translate-y-1 hover:scale-110 hover:text-white hover:border-transparent hover:shadow-lg ${s.hover}`}
              >
                {s.icon}
              </a>
            ))}
          </div>
        </div>
      </footer>
      </div>
    </div>
  );

  // Close detail/actor pages but keep the language/genre filter the user just picked
  function handleBackToHomeKeepFilters() {
    setShowRequest(false);
    setShowContact(false);
    setShowDmca(false);
    setSelectedId(null);
    setSelectedActor(null);
    window.history.pushState({}, "", "/");
  }
}