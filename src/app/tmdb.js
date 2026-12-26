// src/app/tmdb.js : small helpers for the TMDB API (used by the Request page)
// The key is the same one page.js uses. Better: set NEXT_PUBLIC_TMDB_API_KEY in your hosting settings.
export const TMDB_API_KEY = process.env.NEXT_PUBLIC_TMDB_API_KEY || "11b62acb01b14ccb50539617ec367524";
export const TMDB_IMG = "https://image.tmdb.org/t/p";
const API = "https://api.themoviedb.org/3";

// TMDB language code -> the language names used on CineLabz
export const LANG_NAME = { en: "English", ta: "Tamil", hi: "Hindi", te: "Telugu", ml: "Malayalam", kn: "Kannada", ko: "Korean", si: "Sinhala" };

const shape = (x, kind) => ({
  id: x.id,
  kind, // "movie" | "tv"
  title: x.title || x.name || "",
  year: (x.release_date || x.first_air_date || "").slice(0, 4),
  rating: x.vote_average ? x.vote_average.toFixed(1) : "",
  overview: x.overview || "",
  poster: x.poster_path || "",
  backdrop: x.backdrop_path || "",
  lang: x.original_language || "",
});

// kind: "movie" | "tv"
export async function tmdbSearch(kind, query, signal) {
  const r = await fetch(`${API}/search/${kind}?api_key=${TMDB_API_KEY}&query=${encodeURIComponent(query)}&include_adult=false&language=en-US&page=1`, { signal });
  if (!r.ok) throw new Error(`TMDB ${r.status}`);
  const j = await r.json();
  return (j.results || []).slice(0, 12).map((x) => shape(x, kind));
}

export async function tmdbTrending(kind, signal) {
  const r = await fetch(`${API}/trending/${kind}/week?api_key=${TMDB_API_KEY}&language=en-US`, { signal });
  if (!r.ok) throw new Error(`TMDB ${r.status}`);
  const j = await r.json();
  return (j.results || []).slice(0, 12).map((x) => shape(x, kind));
}
