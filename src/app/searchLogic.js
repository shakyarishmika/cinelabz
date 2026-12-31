// src/app/searchLogic.js : the search used by the Search overlay (typo-friendly, searches titles,
// genres, languages, cast). Plain functions, easy to test.
import { norm } from "./novieBrain";

const isSubsequence = (a, b) => {
  let i = 0;
  for (const ch of b) if (ch === a[i]) i++;
  return i === a.length;
};

export function searchTitles(items, q, limit = 8) {
  const query = norm(q);
  if (!query) return [];
  const words = query.split(" ").filter(Boolean);
  return items
    .map((m) => {
      const title = norm(m.title);
      const tWords = title.split(" ");
      const meta = norm(`${m.category || ""} ${(m.genres || []).join(" ")}`);
      const lang = norm(m.language);
      let s = 0;
      if (title === query) s += 200;
      if (title.startsWith(query)) s += 120;
      if (title.includes(query)) s += 80;
      let matched = 0;
      for (const w of words) {
        let hit = false;
        if (tWords.some((t) => t.startsWith(w))) { s += 30; hit = true; }
        else if (title.includes(w)) { s += 15; hit = true; }
        if (meta.includes(w)) { s += 20; hit = true; }
        if (lang && (lang === w || lang.startsWith(w))) { s += 20; hit = true; }
        if (m.type === "series" && /^(series|tv|show)/.test(w)) { s += 20; hit = true; }
        if (m.type !== "series" && /^(movie|film)/.test(w)) { s += 20; hit = true; }
        if ((m.castList || []).some((a) => norm(a.name).includes(w))) { s += 12; hit = true; }
        if (hit) matched++;
      }
      if (matched < words.length) s = matched === 0 ? 0 : s * 0.4; // every word should match
      const squeezed = query.replace(/ /g, "");
      if (s === 0 && squeezed.length >= 4 && isSubsequence(squeezed, title.replace(/ /g, ""))) s = 25; // typos like "incption"
      return { m, s };
    })
    .filter((x) => x.s >= 15)
    .sort((a, b) => b.s - a.s || (parseFloat(b.m.rating) || 0) - (parseFloat(a.m.rating) || 0))
    .slice(0, limit)
    .map((x) => x.m);
}

export function searchActors(items, q, limit = 4) {
  const query = norm(q);
  if (query.length < 2) return [];
  const map = new Map();
  items.forEach((m) =>
    (m.castList || []).forEach((a) => {
      if (!a?.name) return;
      const n = norm(a.name);
      if (!n.includes(query)) return;
      const cur = map.get(a.name) || { name: a.name, image: a.image || "", count: 0, starts: n.startsWith(query) };
      cur.count += 1;
      if (!cur.image && a.image) cur.image = a.image;
      map.set(a.name, cur);
    })
  );
  return [...map.values()].sort((a, b) => Number(b.starts) - Number(a.starts) || b.count - a.count).slice(0, limit);
}

// text -> [{ t, hit }] so the matching words can be coloured
export function highlight(text, q) {
  const words = norm(q).split(" ").filter((w) => w.length > 0);
  if (!words.length) return [{ t: String(text), hit: false }];
  const re = new RegExp(`(${words.map((w) => w.replace(/[.*+?^${}()|[\]\\-]/g, "\\$&")).join("|")})`, "gi");
  return String(text)
    .split(re)
    .filter((p) => p !== "")
    .map((p) => ({ t: p, hit: words.includes(p.toLowerCase()) }));
}
