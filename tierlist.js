const STORAGE_KEY = "popexplorer_movie_tierlist_v1";
const SAVED_LISTS_KEY = "popexplorer_saved_tierlists_v1";
const TMDB_KEY_STORAGE = "awarddb_api_key";
const TMDB_IMG_BASE = "https://image.tmdb.org/t/p/w185";
const DRAWER_PAGE_SIZE = 150;
const HOLD_MS = 450;

const DEFAULT_TIERS = [
  { id: "tier-s", label: "S", color: "#ff7f7f" },
  { id: "tier-a", label: "A", color: "#ffbf7f" },
  { id: "tier-b", label: "B", color: "#ffdf7f" },
  { id: "tier-c", label: "C", color: "#ffff7f" },
  { id: "tier-d", label: "D", color: "#bfff7f" },
  { id: "tier-f", label: "F", color: "#7fbfff" },
];

const COLOR_PALETTE = [
  "#ff7f7f",
  "#ffbf7f",
  "#ffdf7f",
  "#ffff7f",
  "#bfff7f",
  "#7fff7f",
  "#7fbfff",
  "#b28dff",
  "#ff8ad8",
  "#94a3b8",
];

// Standard TMDB movie genre taxonomy (works for ANY movie, not just awards)
const TMDB_GENRE_MAP = {
  28: "Action",
  12: "Adventure",
  16: "Animation",
  35: "Comedy",
  80: "Crime",
  99: "Documentary",
  18: "Drama",
  10751: "Family",
  14: "Fantasy",
  36: "History",
  27: "Horror",
  10402: "Music",
  9648: "Mystery",
  10749: "Romance",
  878: "Sci-Fi",
  53: "Thriller",
  10752: "War",
  37: "Western",
};

const GENRE_ORDER = [
  "Action",
  "Adventure",
  "Animation",
  "Comedy",
  "Crime",
  "Documentary",
  "Drama",
  "Family",
  "Fantasy",
  "History",
  "Horror",
  "Music",
  "Mystery",
  "Romance",
  "Sci-Fi",
  "Thriller",
  "War",
  "Western",
];

const SORT_MODES = [
  { id: "release_desc", label: "Release ↓", title: "Release order: newest first" },
  { id: "release_asc", label: "Release ↑", title: "Release order: oldest first" },
  { id: "title_asc", label: "A–Z", title: "Alphabetical order" },
];

const SVG_COG = `<svg viewBox="0 0 24 24" width="14" height="14" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><circle cx="12" cy="12" r="3"></circle><path d="M19.4 15a1.65 1.65 0 0 0 .33 1.82l.06.06a2 2 0 1 1-2.83 2.83l-.06-.06a1.65 1.65 0 0 0-1.82-.33 1.65 1.65 0 0 0-1 1.51V21a2 2 0 1 1-4 0v-.09A1.65 1.65 0 0 0 9 19.4a1.65 1.65 0 0 0-1.82.33l-.06.06a2 2 0 1 1-2.83-2.83l.06-.06a1.65 1.65 0 0 0 .33-1.82 1.65 1.65 0 0 0-1.51-1H3a2 2 0 1 1 0-4h.09A1.65 1.65 0 0 0 4.6 9a1.65 1.65 0 0 0-.33-1.82l-.06-.06a2 2 0 1 1 2.83-2.83l.06.06a1.65 1.65 0 0 0 1.82.33H9a1.65 1.65 0 0 0 1-1.51V3a2 2 0 1 1 4 0v.09a1.65 1.65 0 0 0 1 1.51 1.65 1.65 0 0 0 1.82-.33l.06-.06a2 2 0 1 1 2.83 2.83l-.06.06a1.65 1.65 0 0 0-.33 1.82V9c.26.604.852.997 1.51 1H21a2 2 0 1 1 0 4h-.09a1.65 1.65 0 0 0-1.51 1Z"></path></svg>`;

const SVG_TRASH = `<svg viewBox="0 0 24 24" width="15" height="15" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><polyline points="3 6 5 6 21 6"></polyline><path d="M19 6l-1 14a2 2 0 0 1-2 2H8a2 2 0 0 1-2-2L5 6"></path><path d="M10 11v6"></path><path d="M14 11v6"></path><path d="M9 6V4a1 1 0 0 1 1-1h4a1 1 0 0 1 1 1v2"></path></svg>`;

const SVG_PENCIL = `<svg viewBox="0 0 24 24" width="16" height="16" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><path d="M17 3a2.828 2.828 0 1 1 4 4L7.5 20.5 2 22l1.5-5.5L17 3z"></path></svg>`;

function esc(str) {
  return String(str ?? "")
    .replaceAll("&", "&amp;")
    .replaceAll("<", "&lt;")
    .replaceAll(">", "&gt;")
    .replaceAll('"', "&quot;")
    .replaceAll("'", "&#39;");
}

function normKey(s) {
  return String(s ?? "")
    .toLowerCase()
    .replace(/&/g, "and")
    .replace(/\([^)]*\)/g, "")
    .replace(/[^a-z0-9]+/g, " ")
    .trim()
    .replace(/^the /, "");
}

function posterUrl(path, size = "w185") {
  if (!path) return "";
  if (path.startsWith("http://") || path.startsWith("https://")) return path;
  return `https://image.tmdb.org/t/p/${size}${path}`;
}

function slugify(str) {
  return (
    String(str || "movie-tier-list")
      .toLowerCase()
      .replace(/[^a-z0-9]+/g, "-")
      .replace(/^-+|-+$/g, "")
      .slice(0, 60) || "movie-tier-list"
  );
}

function textColorForBg(hex) {
  const clean = String(hex || "#888888").replace("#", "");
  if (clean.length !== 6) return "#111827";
  const r = parseInt(clean.slice(0, 2), 16);
  const g = parseInt(clean.slice(2, 4), 16);
  const b = parseInt(clean.slice(4, 6), 16);
  const lum = (0.299 * r + 0.587 * g + 0.114 * b) / 255;
  return lum > 0.55 ? "#111827" : "#ffffff";
}

function genId(prefix = "tier") {
  return `${prefix}-${Date.now().toString(36)}-${Math.random().toString(36).slice(2, 7)}`;
}

function decadeOf(yr) {
  const n = Number(yr);
  if (!n || n < 1900) return "";
  return `${Math.floor(n / 10) * 10}s`;
}

// Fallback mapping when reading Oscar category names before a dedicated movies-data.json is generated
function mapOscarCategoryToGenres(categoryName) {
  const cat = String(categoryName || "").toLowerCase();
  const out = [];
  if (cat.includes("animated")) out.push("Animation");
  if (cat.includes("documentary")) out.push("Documentary");
  if (cat.includes("music") || cat.includes("song") || cat.includes("score") || cat.includes("dance")) {
    out.push("Music");
  }
  if (cat.includes("visual effects") || cat.includes("engineering effects") || cat.includes("special effects")) {
    out.push("Sci-Fi");
  }
  if (cat.includes("comedy")) out.push("Comedy");
  if (cat.includes("dramatic") || cat.includes("actor") || cat.includes("actress") || cat.includes("directing") || cat.includes("writing")) {
    out.push("Drama");
  }
  return out;
}

function loadSavedState() {
  try {
    const raw = localStorage.getItem(STORAGE_KEY);
    if (!raw) return null;
    const parsed = JSON.parse(raw);
    if (!parsed || !Array.isArray(parsed.tiers) || !parsed.tiers.length) return null;
    return parsed;
  } catch {
    return null;
  }
}

export function createTierListController({
  stage,
  controls,
  drawerBody,
  summaryEl,
  resultCountEl,
  backBtn,
  getOscarsData,
  onOpenDrawer,
  onCloseDrawer,
  onSyncSticky,
  onHashChange,
}) {
  let loaded = false;
  let loadPromise = null;
  let drawerMounted = false;
  let catalogSource = "archive"; // "movies-db" | "archive"
  let catalog = []; // [{ id, title, year, ceremonyYear, releaseDate, decade, poster, genres, collections, searchText, source }]
  let availableDecades = [];
  let availableYears = [];
  let movieById = new Map();

  // Persistent tier list data
  const saved = loadSavedState();
  const tlState = {
    title: saved?.title || "My Movie Tier List",
    tiers: saved?.tiers
      ? saved.tiers.map((t) => ({
          id: t.id || genId("tier"),
          label: String(t.label ?? ""),
          color: t.color || "#94a3b8",
          items: Array.isArray(t.items) ? t.items.filter((it) => it && it.title) : [],
        }))
      : DEFAULT_TIERS.map((t) => ({ ...t, items: [] })),
  };

  // Persistent drawer filter state (defaults to 2026 & Release ↓!)
  const hasSavedDecades = Array.isArray(saved?.drawer?.decades) && saved.drawer.decades.length > 0;
  const hasSavedYears = Array.isArray(saved?.drawer?.years) && saved.drawer.years.length > 0;
  const validSortIds = new Set(SORT_MODES.map((s) => s.id));

  const drawerState = {
    query: saved?.drawer?.query || "",
    selectedDecades: new Set(hasSavedDecades ? saved.drawer.decades.map(String) : []),
    selectedYears: new Set(hasSavedYears ? saved.drawer.years.map(String) : hasSavedDecades ? [] : ["2026"]),
    selectedGenres: new Set(
      Array.isArray(saved?.drawer?.genres)
        ? saved.drawer.genres.filter((g) => GENRE_ORDER.includes(g))
        : []
    ),
    sort: validSortIds.has(saved?.drawer?.sort) ? saved.drawer.sort : "release_desc",
    limit: DRAWER_PAGE_SIZE,
    targetTierId: "",
    scrollTop: 0,
    // Live TMDB state (used automatically when user connects a TMDB key)
    tmdbResults: [],
    tmdbPage: 1,
    tmdbTotalPages: 1,
    tmdbLoading: false,
    tmdbError: "",
  };

  let editingTierId = null;
  let openSettingsTierId = null;
  let pickerDialog = null;
  let pickerMovie = null;
  let suppressClickUntil = 0;
  let suppressFilterClickUntil = 0;
  let toastEl = null;
  let toastTimer = null;
  let tmdbAbort = null;
  let tmdbDebounce = null;
  let tmdbPopoverOpen = false;

  // Cached drawer DOM refs
  let dTargetBanner = null;
  let dSearchInput = null;
  let dSearchClear = null;
  let dDecadeRail = null;
  let dYearRail = null;
  let dGenreRail = null;
  let dGenreWrap = null;
  let dCountNote = null;
  let dSortBtn = null;
  let dGridWrap = null;
  let dGrid = null;
  let dLoadMoreBtn = null;
  let dTmdbBtn = null;
  let dTmdbPopover = null;
  let dTmdbKeyInput = null;

  function getTmdbKey() {
    try {
      return (localStorage.getItem(TMDB_KEY_STORAGE) || "").trim();
    } catch {
      return "";
    }
  }

  function setTmdbKey(val) {
    try {
      const clean = String(val || "").trim();
      if (clean) localStorage.setItem(TMDB_KEY_STORAGE, clean);
      else localStorage.removeItem(TMDB_KEY_STORAGE);
    } catch {}
  }

  function showToast(msg) {
    if (!toastEl) {
      toastEl = document.createElement("div");
      toastEl.className = "tl-toast";
      toastEl.setAttribute("role", "status");
      toastEl.setAttribute("aria-live", "polite");
      document.body.appendChild(toastEl);
    }
    toastEl.textContent = msg;
    toastEl.classList.add("visible");
    clearTimeout(toastTimer);
    toastTimer = setTimeout(() => {
      toastEl?.classList.remove("visible");
    }, 2400);
  }

  function saveState() {
    try {
      localStorage.setItem(
        STORAGE_KEY,
        JSON.stringify({
          title: tlState.title,
          tiers: tlState.tiers,
          drawer: {
            query: drawerState.query,
            decades: Array.from(drawerState.selectedDecades),
            years: Array.from(drawerState.selectedYears),
            genres: Array.from(drawerState.selectedGenres),
            sort: drawerState.sort,
          },
        })
      );
    } catch {}
  }

  function getPlacedMap() {
    const map = new Map();
    for (const tier of tlState.tiers) {
      for (let i = 0; i < tier.items.length; i++) {
        map.set(tier.items[i].id, { tier, index: i });
      }
    }
    return map;
  }

  function totalPlacedCount() {
    return tlState.tiers.reduce((sum, t) => sum + t.items.length, 0);
  }

  function normalizeReleaseSortValue(m) {
    if (m.releaseDate) return m.releaseDate;
    const yr = m.year || m.ceremonyYear || "";
    return yr ? `${yr}-01-01` : "0000-01-01";
  }

  function buildCatalogFromMoviesDb(payload) {
    const rawList = Array.isArray(payload?.movies) ? payload.movies : [];
    const yrSet = new Set();
    const decSet = new Set();
    const list = [];

    for (const m of rawList) {
      const title = String(m.title || "").trim();
      const poster = String(m.poster || m.poster_path || "").trim();
      if (!title || !poster) continue;
      const releaseDate = String(m.releaseDate || m.release_date || "").slice(0, 10);
      const year = String(m.year || (releaseDate ? releaseDate.slice(0, 4) : "")).trim();
      const dec = decadeOf(year);
      const rawGenres = Array.isArray(m.genres)
        ? m.genres
        : Array.isArray(m.genre_ids)
          ? m.genre_ids.map((id) => TMDB_GENRE_MAP[id]).filter(Boolean)
          : [];
      const genres = GENRE_ORDER.filter((g) => rawGenres.includes(g));
      const collections = Array.isArray(m.collections)
        ? m.collections
        : m.collection
          ? [String(m.collection)]
          : [];
      const cast = Array.isArray(m.cast) ? m.cast : [];
      const directors = Array.isArray(m.directors) ? m.directors : m.director ? [m.director] : [];
      const searchText = [
        title,
        year,
        ...genres,
        ...collections,
        ...cast,
        ...directors,
      ]
        .filter(Boolean)
        .join(" ")
        .toLowerCase();

      if (year) yrSet.add(year);
      if (dec) decSet.add(dec);

      list.push({
        id: m.id ? String(m.id) : `mv:${normKey(title)}:${year}`,
        title,
        year,
        ceremonyYear: year,
        releaseDate,
        decade: dec,
        poster,
        genres,
        collections,
        searchText,
        source: "movies-db",
      });
    }

    catalog = list;
    catalogSource = "movies-db";
    availableYears = Array.from(yrSet)
      .filter((y) => Number(y) >= 1900)
      .sort((a, b) => Number(b) - Number(a));
    availableDecades = Array.from(decSet)
      .filter(Boolean)
      .sort((a, b) => parseInt(b, 10) - parseInt(a, 10));
    movieById = new Map(catalog.map((m) => [m.id, m]));
  }

  function buildCatalogFromArchive(oscarsData, sfData) {
    const map = new Map();
    const fpRaw = oscarsData?.postersMap || oscarsData?.filmPosters || {};
    const fcRaw = oscarsData?.creditsMap || oscarsData?.filmCredits || {};
    const getPoster = (title) => (fpRaw instanceof Map ? fpRaw.get(title) : fpRaw[title]);
    const getCredits = (title) => (fcRaw instanceof Map ? fcRaw.get(title) : fcRaw[title]);
    const yrSet = new Set();
    const decSet = new Set();

    for (const c of oscarsData?.ceremonies || []) {
      const cy = Number(c.year) || 0;
      const cyStr = cy ? String(cy) : "";
      const decStr = decadeOf(cy);
      for (const g of c.results || []) {
        const catGenres = mapOscarCategoryToGenres(g.category);
        for (const e of g.entries || []) {
          const title = (e.workTitle || "").trim();
          if (!title) continue;
          const poster = getPoster(title);
          if (!poster) continue;
          const id = `osc:${normKey(title)}`;
          const releaseYr = cy > 1929 ? cy - 1 : cy;
          const releaseStr = releaseYr ? String(releaseYr) : "";

          const st = String(e.searchText || "");
          let collectionName = "";
          const searchBefore = Math.max(0, st.length - title.length - 12);
          const idx = st.lastIndexOf(title, searchBefore);
          const tail = idx >= 0 ? st.slice(idx + title.length).trim() : "";
          if (/\s+Collection$/i.test(tail)) {
            collectionName = tail.replace(/\s+Collection$/i, "").trim();
          }

          let entry = map.get(id);
          if (!entry) {
            const rawCredits = getCredits(title);
            const creditsArr = Array.isArray(rawCredits) ? rawCredits : [];
            const creditNames = creditsArr
              .map((item) =>
                typeof item === "string"
                  ? item.split("\t")[0]
                  : item && typeof item === "object"
                    ? item.name || ""
                    : ""
              )
              .filter(Boolean)
              .join(" ");
            entry = {
              id,
              title,
              year: releaseStr,
              ceremonyYear: cyStr,
              releaseDate: releaseStr ? `${releaseStr}-01-01` : "",
              decade: decStr,
              poster,
              genres: new Set(),
              collections: new Set(),
              searchParts: new Set([title, st, creditNames]),
              source: "oscars",
            };
            map.set(id, entry);
            if (cyStr) yrSet.add(cyStr);
            if (decStr) decSet.add(decStr);
          }

          for (const gn of catGenres) entry.genres.add(gn);
          if (collectionName) {
            entry.collections.add(collectionName);
            entry.searchParts.add(`${collectionName} Collection`);
          }
          if (Array.isArray(e.people)) {
            for (const p of e.people) entry.searchParts.add(p);
          }
          if (Array.isArray(e.relatedCategories)) {
            for (const rc of e.relatedCategories) {
              for (const gn of mapOscarCategoryToGenres(rc.category)) entry.genres.add(gn);
              if (rc.people) entry.searchParts.add(rc.people);
            }
          }
        }
      }
    }

    // Merge extra unique movies with TMDB poster paths from Schaffrillas data
    if (sfData && Array.isArray(sfData.videos)) {
      for (const v of sfData.videos) {
        if (v.category !== "Movies" && v.category !== "Directors & Actors") continue;
        for (const sec of v.sections || []) {
          for (const it of sec.items || []) {
            const title = (it.title || "").trim();
            const poster = it.poster || "";
            if (!title || !poster || !poster.startsWith("/")) continue;
            const id = `osc:${normKey(title)}`;
            if (!map.has(id)) {
              const entry = {
                id: `sf:${normKey(title)}`,
                title,
                year: "",
                ceremonyYear: "",
                releaseDate: "",
                decade: "",
                poster,
                genres: new Set(),
                collections: new Set(),
                searchParts: new Set([title, v.title || ""]),
                source: "schaffrillas",
              };
              map.set(entry.id, entry);
            }
          }
        }
      }
    }

    catalog = Array.from(map.values()).map((m) => {
      const genresArr = GENRE_ORDER.filter((g) => m.genres.has(g));
      const collsArr = Array.from(m.collections);
      const searchText = [
        ...m.searchParts,
        ...genresArr,
        ...collsArr,
        m.ceremonyYear,
        m.year,
      ]
        .filter(Boolean)
        .join(" ")
        .toLowerCase();
      return {
        id: m.id,
        title: m.title,
        year: m.year,
        ceremonyYear: m.ceremonyYear,
        releaseDate: m.releaseDate,
        decade: m.decade,
        poster: m.poster,
        genres: genresArr,
        collections: collsArr,
        searchText,
        source: m.source,
      };
    });
    catalogSource = "archive";
    availableYears = Array.from(yrSet)
      .filter((y) => Number(y) >= 1927)
      .sort((a, b) => Number(b) - Number(a));
    availableDecades = Array.from(decSet)
      .filter(Boolean)
      .sort((a, b) => parseInt(b, 10) - parseInt(a, 10));
    movieById = new Map(catalog.map((m) => [m.id, m]));
  }

  async function ensureLoaded() {
    if (loaded) return;
    if (loadPromise) return loadPromise;
    stage.innerHTML = `<div class="status-box">Loading movie poster library…</div>`;
    loadPromise = (async () => {
      // 1. Prefer dedicated general movie database if present
      try {
        const mvRes = await fetch("./movies-data.json?v=20261229k");
        if (mvRes.ok) {
          const mvData = await mvRes.json();
          if (Array.isArray(mvData?.movies) && mvData.movies.length > 0) {
            buildCatalogFromMoviesDb(mvData);
            loaded = true;
            return;
          }
        }
      } catch {
        // Fall through to bundled archive
      }

      // 2. Fallback to existing Oscar + Schaffrillas movie archive
      let oscData = typeof getOscarsData === "function" ? getOscarsData() : null;
      if (!oscData) {
        const res = await fetch("./oscars-data.json");
        if (!res.ok) throw new Error(`Could not load oscars-data.json (HTTP ${res.status})`);
        oscData = await res.json();
      }
      let sfData = null;
      try {
        const sfRes = await fetch("./schaffrillas-data.json?v=20261222j");
        if (sfRes.ok) sfData = await sfRes.json();
      } catch {}
      buildCatalogFromArchive(oscData, sfData);
      loaded = true;
    })().catch((err) => {
      loadPromise = null;
      throw err;
    });
    return loadPromise;
  }

  // ---- Tier Mutations ----
  function placeMovie(movie, tierId, insertIndex = -1) {
    if (!movie || !movie.title) return;
    const tier = tlState.tiers.find((t) => t.id === tierId);
    if (!tier) return;

    const clean = {
      id: movie.id || `m:${normKey(movie.title)}`,
      title: movie.title,
      year: movie.year || movie.ceremonyYear || "",
      poster: movie.poster || "",
      source: movie.source || "local",
    };

    let adjustedIdx = insertIndex;
    for (const t of tlState.tiers) {
      const existingIdx = t.items.findIndex((it) => it.id === clean.id);
      if (existingIdx !== -1) {
        t.items.splice(existingIdx, 1);
        if (t.id === tierId && adjustedIdx !== -1 && existingIdx < adjustedIdx) {
          adjustedIdx -= 1;
        }
      }
    }

    if (adjustedIdx >= 0 && adjustedIdx <= tier.items.length) {
      tier.items.splice(adjustedIdx, 0, clean);
    } else {
      tier.items.push(clean);
    }

    saveState();
    renderBoard();
    renderSummary();
    if (drawerMounted) refreshDrawerBadges();
    if (onHashChange) onHashChange();
  }

  function removeMovie(movieId) {
    let removed = false;
    for (const t of tlState.tiers) {
      const idx = t.items.findIndex((it) => it.id === movieId);
      if (idx !== -1) {
        t.items.splice(idx, 1);
        removed = true;
      }
    }
    if (!removed) return;
    saveState();
    renderBoard();
    renderSummary();
    if (drawerMounted) refreshDrawerBadges();
  }

  function addTier() {
    const usedColors = new Set(tlState.tiers.map((t) => t.color));
    const nextColor =
      COLOR_PALETTE.find((c) => !usedColors.has(c)) ||
      COLOR_PALETTE[tlState.tiers.length % COLOR_PALETTE.length];
    const newTier = {
      id: genId("tier"),
      label: "New",
      color: nextColor,
      items: [],
    };
    tlState.tiers.push(newTier);
    editingTierId = newTier.id;
    saveState();
    renderBoard();
    renderSummary();
    requestAnimationFrame(() => {
      const inp = stage.querySelector(`[data-tl-rename-input="${newTier.id}"]`);
      if (inp) {
        inp.focus();
        inp.select();
      }
    });
  }

  function removeTier(tierId) {
    if (tlState.tiers.length <= 1) {
      showToast("Keep at least one tier.");
      return;
    }
    const tier = tlState.tiers.find((t) => t.id === tierId);
    if (!tier) return;
    if (tier.items.length > 0) {
      const ok = window.confirm(
        `Remove tier "${tier.label}" and its ${tier.items.length} movie${tier.items.length === 1 ? "" : "s"}?`
      );
      if (!ok) return;
    }
    tlState.tiers = tlState.tiers.filter((t) => t.id !== tierId);
    if (openSettingsTierId === tierId) openSettingsTierId = null;
    if (drawerState.targetTierId === tierId) {
      drawerState.targetTierId = "";
      updateDrawerTargetBanner();
    }
    saveState();
    renderBoard();
    renderSummary();
    if (drawerMounted) refreshDrawerBadges();
  }

  function moveTier(tierId, delta) {
    const idx = tlState.tiers.findIndex((t) => t.id === tierId);
    const nextIdx = idx + delta;
    if (idx === -1 || nextIdx < 0 || nextIdx >= tlState.tiers.length) return;
    const [moved] = tlState.tiers.splice(idx, 1);
    tlState.tiers.splice(nextIdx, 0, moved);
    saveState();
    renderBoard();
  }

  function resetToDefaultTiers() {
    const count = totalPlacedCount();
    const ok = window.confirm(
      count
        ? `Clear all ${count} placed movies and reset tiers back to S–F?`
        : "Reset tiers back to S–F?"
    );
    if (!ok) return;
    tlState.tiers = DEFAULT_TIERS.map((t) => ({ ...t, items: [] }));
    openSettingsTierId = null;
    drawerState.targetTierId = "";
    saveState();
    renderBoard();
    renderSummary();
    if (drawerMounted) {
      updateDrawerTargetBanner();
      refreshDrawerBadges();
    }
  }

  // ---- Tier Picker Popup ----
  function ensurePickerDialog() {
    if (pickerDialog) return pickerDialog;
    pickerDialog = document.createElement("dialog");
    pickerDialog.className = "sheet tl-picker-dialog";
    pickerDialog.innerHTML = `<div class="sheet-card tl-picker-card">
      <div class="sheet-handle" aria-hidden="true"></div>
      <div class="tl-picker-body"></div>
    </div>`;
    pickerDialog.addEventListener("click", (e) => {
      if (e.target === pickerDialog) {
        pickerDialog.close();
        return;
      }
      const tierBtn = e.target.closest("[data-tl-pick-tier]");
      if (tierBtn && pickerMovie) {
        const tid = tierBtn.dataset.tlPickTier;
        const tier = tlState.tiers.find((t) => t.id === tid);
        placeMovie(pickerMovie, tid);
        pickerDialog.close();
        if (tier) showToast(`Added "${pickerMovie.title}" to ${tier.label}`);
        return;
      }
      if (e.target.closest("[data-tl-pick-remove]") && pickerMovie) {
        const title = pickerMovie.title;
        removeMovie(pickerMovie.id);
        pickerDialog.close();
        showToast(`Removed "${title}"`);
        return;
      }
      if (e.target.closest("[data-tl-pick-close]")) {
        pickerDialog.close();
      }
    });
    document.body.appendChild(pickerDialog);
    return pickerDialog;
  }

  function openTierPicker(movie) {
    if (!movie) return;
    pickerMovie = movie;
    const dlg = ensurePickerDialog();
    const placed = getPlacedMap().get(movie.id);
    const body = dlg.querySelector(".tl-picker-body");
    const imgHtml = movie.poster
      ? `<img class="tl-picker-poster" src="${esc(posterUrl(movie.poster, "w342"))}" alt="${esc(movie.title)}" referrerpolicy="no-referrer" />`
      : `<div class="tl-picker-poster tl-poster-fallback">${esc(movie.title)}</div>`;
    const tierBtns = tlState.tiers
      .map((t) => {
        const isCurrent = placed?.tier?.id === t.id;
        const isTarget = !placed && drawerState.targetTierId === t.id;
        const fg = textColorForBg(t.color);
        return `<button type="button" class="tl-pick-tier-btn${isCurrent ? " is-current" : ""}${isTarget ? " is-target" : ""}" data-tl-pick-tier="${esc(t.id)}" style="background:${esc(t.color)};color:${fg}">
          <span class="tl-pick-tier-label">${esc(t.label)}</span>
          ${isCurrent ? `<span class="tl-pick-badge">Current</span>` : isTarget ? `<span class="tl-pick-badge">Selected</span>` : ""}
        </button>`;
      })
      .join("");

    const yearMeta = movie.releaseDate ? movie.releaseDate.slice(0, 4) : movie.year || movie.ceremonyYear || "";
    const collMeta = movie.collections?.length ? ` • ${movie.collections[0]}` : "";
    body.innerHTML = `
      <button type="button" class="tl-picker-close-x" data-tl-pick-close aria-label="Close">×</button>
      <div class="tl-picker-hero">
        ${imgHtml}
        <h3 class="tl-picker-title">${esc(movie.title)}</h3>
        ${yearMeta || collMeta ? `<p class="tl-picker-year">${esc(yearMeta + collMeta)}</p>` : ""}
        <p class="tl-picker-prompt">${placed ? `Currently in <strong>${esc(placed.tier.label)}</strong> — move to:` : "Choose a tier:"}</p>
      </div>
      <div class="tl-pick-grid">${tierBtns}</div>
      ${
        placed
          ? `<div class="tl-picker-footer">
              <button type="button" class="tl-remove-btn" data-tl-pick-remove>Remove from Tier List</button>
            </div>`
          : ""
      }
    `;
    dlg.showModal();
  }

  // ---- Save / Load Named Tier Lists (+ JSON Export / Import) ----
  let savesDialog = null;

  function loadSavedLists() {
    try {
      const raw = localStorage.getItem(SAVED_LISTS_KEY);
      if (!raw) return [];
      const parsed = JSON.parse(raw);
      return Array.isArray(parsed) ? parsed : [];
    } catch {
      return [];
    }
  }

  function persistSavedLists(lists) {
    try {
      localStorage.setItem(SAVED_LISTS_KEY, JSON.stringify(lists));
    } catch {
      showToast("Storage full — try deleting an old saved list.");
    }
  }

  function cloneTiers(tiers) {
    return (tiers || []).map((t) => ({
      id: t.id || genId("tier"),
      label: String(t.label ?? ""),
      color: t.color || "#94a3b8",
      items: Array.isArray(t.items)
        ? t.items.filter((it) => it && it.title).map((it) => ({ ...it }))
        : [],
    }));
  }

  function formatSavedDate(ts) {
    if (!ts) return "";
    try {
      return new Date(ts).toLocaleDateString(undefined, {
        month: "short",
        day: "numeric",
        year: "numeric",
      });
    } catch {
      return "";
    }
  }

  function applyLoadedList(data) {
    if (!data || !Array.isArray(data.tiers) || !data.tiers.length) return false;
    tlState.title = String(data.title || "Untitled Tier List");
    tlState.tiers = cloneTiers(data.tiers);
    openSettingsTierId = null;
    editingTierId = null;
    drawerState.targetTierId = "";
    saveState();
    renderBoard();
    renderSummary();
    if (drawerMounted) {
      updateDrawerTargetBanner();
      refreshDrawerBadges();
    }
    return true;
  }

  function exportListJson() {
    const payload = {
      app: "PopExplorer",
      version: 1,
      title: tlState.title || "My Movie Tier List",
      exportedAt: new Date().toISOString(),
      tiers: cloneTiers(tlState.tiers),
    };
    const blob = new Blob([JSON.stringify(payload, null, 2)], { type: "application/json" });
    downloadBlob(blob, `${slugify(tlState.title)}.json`);
    showToast("Exported tier list JSON!");
  }

  function triggerImportJson() {
    const input = document.createElement("input");
    input.type = "file";
    input.accept = ".json,application/json";
    input.addEventListener("change", () => {
      const file = input.files?.[0];
      if (!file) return;
      const reader = new FileReader();
      reader.onload = () => {
        try {
          const parsed = JSON.parse(String(reader.result || ""));
          if (!parsed || !Array.isArray(parsed.tiers) || !parsed.tiers.length) {
            showToast("Invalid tier list JSON file.");
            return;
          }
          if (totalPlacedCount() > 0) {
            const ok = window.confirm(`Replace the current board with "${parsed.title || "Imported List"}"?`);
            if (!ok) return;
          }
          applyLoadedList(parsed);
          renderSavesModalContent();
          showToast(`Imported "${tlState.title}"`);
        } catch {
          showToast("Could not read JSON file.");
        }
      };
      reader.readAsText(file);
    });
    input.click();
  }

  function ensureSavesDialog() {
    if (savesDialog) return savesDialog;
    savesDialog = document.createElement("dialog");
    savesDialog.className = "sheet tl-saves-dialog";
    savesDialog.innerHTML = `<div class="sheet-card tl-saves-card">
      <div class="sheet-handle" aria-hidden="true"></div>
      <div class="tl-saves-body"></div>
    </div>`;

    savesDialog.addEventListener("click", (e) => {
      if (e.target === savesDialog || e.target.closest("[data-tl-saves-close]")) {
        savesDialog.close();
        return;
      }

      if (e.target.closest("[data-tl-save-new]")) {
        const nameInp = savesDialog.querySelector("#tl-save-name-input");
        const title = (nameInp?.value || tlState.title || "My Movie Tier List").trim();
        if (!title) return;
        tlState.title = title;
        saveState();
        const lists = loadSavedLists();
        lists.unshift({
          id: genId("list"),
          title,
          tiers: cloneTiers(tlState.tiers),
          movieCount: totalPlacedCount(),
          savedAt: Date.now(),
        });
        persistSavedLists(lists);
        renderSummary();
        renderBoard();
        renderSavesModalContent();
        showToast(`Saved "${title}"`);
        return;
      }

      const loadBtn = e.target.closest("[data-tl-load-id]");
      if (loadBtn) {
        const target = loadSavedLists().find((l) => l.id === loadBtn.dataset.tlLoadId);
        if (!target) return;
        applyLoadedList(target);
        savesDialog.close();
        showToast(`Loaded "${target.title}"`);
        return;
      }

      const updateBtn = e.target.closest("[data-tl-overwrite-id]");
      if (updateBtn) {
        const lists = loadSavedLists();
        const idx = lists.findIndex((l) => l.id === updateBtn.dataset.tlOverwriteId);
        if (idx === -1) return;
        const ok = window.confirm(`Overwrite saved list "${lists[idx].title}" with your current board?`);
        if (!ok) return;
        lists[idx] = {
          ...lists[idx],
          title: tlState.title.trim() || lists[idx].title,
          tiers: cloneTiers(tlState.tiers),
          movieCount: totalPlacedCount(),
          savedAt: Date.now(),
        };
        persistSavedLists(lists);
        renderSavesModalContent();
        showToast(`Updated "${lists[idx].title}"`);
        return;
      }

      const delBtn = e.target.closest("[data-tl-delete-save-id]");
      if (delBtn) {
        const lists = loadSavedLists();
        const target = lists.find((l) => l.id === delBtn.dataset.tlDeleteSaveId);
        if (!target) return;
        const ok = window.confirm(`Delete saved list "${target.title}"?`);
        if (!ok) return;
        persistSavedLists(lists.filter((l) => l.id !== target.id));
        renderSavesModalContent();
        showToast(`Deleted "${target.title}"`);
        return;
      }

      if (e.target.closest("[data-tl-export-json]")) {
        exportListJson();
        return;
      }

      if (e.target.closest("[data-tl-import-json]")) {
        triggerImportJson();
        return;
      }

      if (e.target.closest("[data-tl-new-blank]")) {
        const count = totalPlacedCount();
        if (count > 0) {
          const ok = window.confirm(`Start a new blank list? Any unsaved changes to your current ${count} movie${count === 1 ? "" : "s"} will be cleared.`);
          if (!ok) return;
        }
        tlState.title = "New Movie Tier List";
        tlState.tiers = DEFAULT_TIERS.map((t) => ({ ...t, items: [] }));
        openSettingsTierId = null;
        editingTierId = null;
        drawerState.targetTierId = "";
        saveState();
        renderBoard();
        renderSummary();
        if (drawerMounted) {
          updateDrawerTargetBanner();
          refreshDrawerBadges();
        }
        savesDialog.close();
        showToast("Started a new blank tier list");
      }
    });

    savesDialog.addEventListener("submit", (e) => {
      if (e.target.id === "tl-save-form") {
        e.preventDefault();
        savesDialog.querySelector("[data-tl-save-new]")?.click();
      }
    });

    document.body.appendChild(savesDialog);
    return savesDialog;
  }

  function renderSavesModalContent() {
    if (!savesDialog) return;
    const body = savesDialog.querySelector(".tl-saves-body");
    const lists = loadSavedLists();

    const itemsHtml = lists.length
      ? lists
          .map((l) => {
            const swatchHtml = (l.tiers || [])
              .slice(0, 8)
              .map((t) => `<span class="tl-save-swatch" style="background:${esc(t.color || "#94a3b8")}"></span>`)
              .join("");
            const mCount = typeof l.movieCount === "number"
              ? l.movieCount
              : (l.tiers || []).reduce((s, t) => s + (t.items?.length || 0), 0);
            const tCount = (l.tiers || []).length;
            const dateStr = formatSavedDate(l.savedAt);
            const meta = [`${mCount} movie${mCount === 1 ? "" : "s"}`, `${tCount} tiers`, dateStr].filter(Boolean).join(" • ");
            return `<div class="tl-save-item">
              <div class="tl-save-item-main">
                <div class="tl-save-swatches" aria-hidden="true">${swatchHtml}</div>
                <div class="tl-save-meta">
                  <div class="tl-save-title">${esc(l.title || "Untitled")}</div>
                  <div class="tl-save-sub">${esc(meta)}</div>
                </div>
              </div>
              <div class="tl-save-actions">
                <button type="button" class="tl-save-action-btn tl-save-load-btn" data-tl-load-id="${esc(l.id)}">Load</button>
                <button type="button" class="tl-save-action-btn" data-tl-overwrite-id="${esc(l.id)}" title="Overwrite with current board">Update</button>
                <button type="button" class="tl-setting-trash tl-save-del-btn" data-tl-delete-save-id="${esc(l.id)}" aria-label="Delete ${esc(l.title)}" title="Delete">${SVG_TRASH}</button>
              </div>
            </div>`;
          })
          .join("")
      : `<div class="tl-saves-empty">No saved tier lists yet. Save your current board above to keep multiple rankings!</div>`;

    body.innerHTML = `
      <div class="tl-saves-header">
        <h3 class="tl-saves-heading">Saved Tier Lists</h3>
        <button type="button" class="drawer-close-btn" data-tl-saves-close>Close</button>
      </div>

      <form id="tl-save-form" class="tl-save-current-row">
        <input id="tl-save-name-input" class="tl-save-name-input" type="text" value="${esc(tlState.title || "My Movie Tier List")}" placeholder="Name this tier list…" maxlength="80" aria-label="Name for saved tier list" />
        <button type="submit" class="trivia-nav-btn tl-action-btn tl-primary-btn" data-tl-save-new>Save List</button>
      </form>

      <div class="tl-saves-list">${itemsHtml}</div>

      <div class="tl-saves-footer">
        <button type="button" class="tl-save-action-btn" data-tl-export-json>↓ Export .json</button>
        <button type="button" class="tl-save-action-btn" data-tl-import-json>↑ Import .json</button>
        <button type="button" class="tl-save-action-btn tl-new-blank-btn" data-tl-new-blank>＋ New Blank</button>
      </div>
    `;
  }

  function openSavesModal() {
    const dlg = ensureSavesDialog();
    renderSavesModalContent();
    dlg.showModal();
  }

  // ---- Summary & Board Rendering ----
  function renderSummary() {
    if (summaryEl) summaryEl.textContent = tlState.title || "My Movie Tier List";
    if (resultCountEl) {
      const count = totalPlacedCount();
      resultCountEl.textContent = `${count} movie${count === 1 ? "" : "s"} • ${tlState.tiers.length} tiers`;
    }
    if (backBtn) backBtn.hidden = true;
  }

  function renderBoard() {
    const rowsHtml = tlState.tiers
      .map((tier, idx) => {
        const fg = textColorForBg(tier.color);
        const isRenaming = editingTierId === tier.id;
        const isSettingsOpen = openSettingsTierId === tier.id;

        const labelInner = isRenaming
          ? `<input type="text" class="tl-rename-input" data-tl-rename-input="${esc(tier.id)}" value="${esc(tier.label)}" maxlength="24" style="color:${fg}" aria-label="Rename tier" />`
          : `<button type="button" class="tl-tier-label-btn" data-tl-start-rename="${esc(tier.id)}" style="color:${fg}" title="Tap to rename tier">${esc(tier.label)}</button>`;

        const itemsHtml = tier.items
          .map(
            (it) => `<div class="tl-poster-card" data-tl-board-item="${esc(it.id)}" data-tl-tier-id="${esc(tier.id)}" title="${esc(it.title)}${it.year ? ` (${esc(it.year)})` : ""} — tap to move/remove or drag to reorder">
              ${
                it.poster
                  ? `<img src="${esc(posterUrl(it.poster))}" alt="${esc(it.title)}" referrerpolicy="no-referrer" draggable="false" loading="lazy" decoding="async" />`
                  : `<div class="tl-poster-fallback">${esc(it.title)}</div>`
              }
            </div>`
          )
          .join("");

        const settingsPanelHtml = isSettingsOpen
          ? `<div class="tl-tier-settings-panel" role="region" aria-label="Settings for ${esc(tier.label)} tier">
              <div class="tl-settings-left">
                <button type="button" class="tl-setting-btn" data-tl-move-up="${esc(tier.id)}" ${idx === 0 ? "disabled" : ""} title="Move tier up">↑ Up</button>
                <button type="button" class="tl-setting-btn" data-tl-move-down="${esc(tier.id)}" ${idx === tlState.tiers.length - 1 ? "disabled" : ""} title="Move tier down">↓ Down</button>
                <button type="button" class="tl-setting-btn" data-tl-start-rename="${esc(tier.id)}" title="Rename tier">${SVG_PENCIL} Rename</button>
                <label class="tl-setting-btn tl-setting-color" title="Change tier color">
                  <span class="tl-color-dot" style="background:${esc(tier.color)}"></span>
                  <span>Color</span>
                  <input type="color" data-tl-color="${esc(tier.id)}" value="${esc(tier.color)}" aria-label="Tier color for ${esc(tier.label)}" />
                </label>
              </div>
              <button type="button" class="tl-setting-trash" data-tl-del-tier="${esc(tier.id)}" aria-label="Delete ${esc(tier.label)} tier" title="Delete tier">${SVG_TRASH}</button>
            </div>`
          : "";

        return `<div class="tl-tier-block" data-tl-row-id="${esc(tier.id)}">
          <div class="tl-tier-row">
            <div class="tl-tier-label" style="background:${esc(tier.color)};color:${fg}">
              ${labelInner}
              <button type="button" class="tl-tier-cog-btn${isSettingsOpen ? " is-open" : ""}" data-tl-toggle-settings="${esc(tier.id)}" style="color:${fg}" aria-expanded="${isSettingsOpen}" aria-label="Settings for ${esc(tier.label)} tier" title="Tier settings">${SVG_COG}</button>
            </div>
            <div class="tl-tier-items" data-tl-tier-id="${esc(tier.id)}">
              ${itemsHtml}
              <button type="button" class="tl-add-slot" data-tl-add-to="${esc(tier.id)}" aria-label="Add movie to ${esc(tier.label)} tier" title="Add movie to ${esc(tier.label)}">
                <span aria-hidden="true">+</span>
              </button>
            </div>
          </div>
          ${settingsPanelHtml}
        </div>`;
      })
      .join("");

    stage.innerHTML = `
      <div class="tl-workspace">
        <div class="tl-topbar">
          <div class="tl-title-wrap">
            <div class="tl-title-row">
              <input id="tl-title-input" class="tl-title-input" type="text" value="${esc(tlState.title)}" placeholder="Title your tier list…" maxlength="80" aria-label="Tier list title" />
              <button type="button" class="tl-title-edit-btn" data-tl-edit-title aria-label="Rename tier list" title="Rename tier list">${SVG_PENCIL}</button>
            </div>
            <span class="tl-title-hint">Drag posters within or across tiers • Tap a tier's cog for options</span>
          </div>
          <div class="tl-top-actions">
            <button type="button" class="trivia-nav-btn tl-action-btn" data-tl-open-browse>＋ Add Movies</button>
            <button type="button" class="trivia-nav-btn tl-action-btn" data-tl-open-saves>Save / Load</button>
            <button type="button" class="trivia-nav-btn tl-action-btn tl-primary-btn" data-tl-save-img>↓ Save Image</button>
            <button type="button" class="trivia-nav-btn tl-action-btn" data-tl-share-img>↗ Share</button>
          </div>
        </div>

        <div class="tl-board" role="region" aria-label="Movie tier list board">
          ${rowsHtml}
        </div>

        <div class="tl-bottom-bar">
          <button type="button" class="trivia-nav-btn tl-add-tier-btn" data-tl-add-tier>＋ Add Tier</button>
          <button type="button" class="tl-reset-link" data-tl-reset-tiers>Reset to S–F</button>
        </div>
      </div>
    `;

    const titleInput = stage.querySelector("#tl-title-input");
    titleInput?.addEventListener("input", () => {
      tlState.title = titleInput.value;
      saveState();
      if (summaryEl) summaryEl.textContent = tlState.title || "My Movie Tier List";
    });
  }

  // ---- Filtering & Sorting (Decades, Years, Real Film Genres, Release Order) ----
  function isLiveTmdbActive() {
    return Boolean(getTmdbKey());
  }

  function sortMovies(list) {
    const mode = drawerState.sort;
    return [...list].sort((a, b) => {
      if (mode === "title_asc") {
        return a.title.localeCompare(b.title);
      }
      const da = normalizeReleaseSortValue(a);
      const db = normalizeReleaseSortValue(b);
      if (da !== db) {
        return mode === "release_asc" ? da.localeCompare(db) : db.localeCompare(da);
      }
      return a.title.localeCompare(b.title);
    });
  }

  function getTimeFilteredMovies() {
    const hasDec = drawerState.selectedDecades.size > 0;
    const hasYr = drawerState.selectedYears.size > 0;
    if (!hasDec && !hasYr) return catalog;
    return catalog.filter((m) => {
      if (hasYr && (drawerState.selectedYears.has(m.ceremonyYear) || drawerState.selectedYears.has(m.year))) {
        return true;
      }
      if (hasDec && drawerState.selectedDecades.has(m.decade)) {
        return true;
      }
      return false;
    });
  }

  function getAvailableGenresForCurrentScope() {
    if (isLiveTmdbActive()) return GENRE_ORDER;
    const q = drawerState.query.trim().toLowerCase();
    const pool = q ? catalog.filter((m) => m.searchText.includes(q)) : getTimeFilteredMovies();
    const present = new Set();
    for (const m of pool) {
      for (const g of m.genres) present.add(g);
    }
    return GENRE_ORDER.filter((g) => present.has(g));
  }

  function getFilteredMovies() {
    const q = drawerState.query.trim().toLowerCase();
    const base = q ? catalog.filter((m) => m.searchText.includes(q)) : getTimeFilteredMovies();
    const withGenre =
      drawerState.selectedGenres.size === 0
        ? base
        : base.filter((m) => m.genres.some((g) => drawerState.selectedGenres.has(g)));
    return sortMovies(withGenre);
  }

  function getVisibleYearsForRail() {
    if (drawerState.selectedDecades.size === 0) return availableYears;
    return availableYears.filter((y) => drawerState.selectedDecades.has(decadeOf(y)));
  }

  // ---- Optional Live TMDB Discover / Search (unlocks ANY movie ever released) ----
  async function fetchTmdbMovies({ append = false } = {}) {
    const key = getTmdbKey();
    if (!key) return;
    if (tmdbAbort) tmdbAbort.abort();
    tmdbAbort = new AbortController();

    drawerState.tmdbLoading = true;
    drawerState.tmdbError = "";
    const page = append ? drawerState.tmdbPage + 1 : 1;
    renderDrawerGrid(false);

    const q = drawerState.query.trim();
    const isBearer = key.startsWith("eyJ") || key.length > 40;
    const headers = isBearer ? { Authorization: `Bearer ${key}` } : {};

    let url = "";
    if (q) {
      const p = new URLSearchParams({ query: q, include_adult: "false", page: String(page) });
      if (!isBearer) p.set("api_key", key);
      url = `https://api.themoviedb.org/3/search/movie?${p.toString()}`;
    } else {
      const sortBy =
        drawerState.sort === "release_asc"
          ? "primary_release_date.asc"
          : drawerState.sort === "title_asc"
            ? "original_title.asc"
            : "primary_release_date.desc";
      const p = new URLSearchParams({
        sort_by: sortBy,
        include_adult: "false",
        "vote_count.gte": "5",
        page: String(page),
      });
      if (drawerState.selectedYears.size === 1) {
        p.set("primary_release_year", Array.from(drawerState.selectedYears)[0]);
      } else if (drawerState.selectedYears.size > 1) {
        const yrs = Array.from(drawerState.selectedYears).map(Number).sort((a, b) => a - b);
        p.set("primary_release_date.gte", `${yrs[0]}-01-01`);
        p.set("primary_release_date.lte", `${yrs[yrs.length - 1]}-12-31`);
      } else if (drawerState.selectedDecades.size > 0) {
        const decs = Array.from(drawerState.selectedDecades).map((d) => parseInt(d, 10)).sort((a, b) => a - b);
        p.set("primary_release_date.gte", `${decs[0]}-01-01`);
        p.set("primary_release_date.lte", `${decs[decs.length - 1] + 9}-12-31`);
      }
      if (drawerState.selectedGenres.size > 0) {
        const gIds = Object.entries(TMDB_GENRE_MAP)
          .filter(([, name]) => drawerState.selectedGenres.has(name))
          .map(([id]) => id);
        if (gIds.length) p.set("with_genres", gIds.join("|"));
      }
      if (!isBearer) p.set("api_key", key);
      url = `https://api.themoviedb.org/3/discover/movie?${p.toString()}`;
    }

    try {
      const res = await fetch(url, { headers, signal: tmdbAbort.signal });
      if (!res.ok) throw new Error(res.status === 401 ? "Invalid TMDB key" : `TMDB HTTP ${res.status}`);
      const data = await res.json();
      const mapped = (data.results || [])
        .filter((r) => r.poster_path)
        .map((r) => {
          const releaseDate = r.release_date ? String(r.release_date).slice(0, 10) : "";
          const yrStr = releaseDate ? releaseDate.slice(0, 4) : "";
          const genres = (r.genre_ids || []).map((id) => TMDB_GENRE_MAP[id]).filter(Boolean);
          const m = {
            id: `tmdb:${r.id}`,
            title: r.title || r.original_title || "Untitled",
            year: yrStr,
            ceremonyYear: yrStr,
            releaseDate,
            decade: decadeOf(yrStr),
            poster: r.poster_path,
            genres,
            collections: [],
            searchText: `${r.title || ""} ${genres.join(" ")}`.toLowerCase(),
            source: "tmdb",
          };
          movieById.set(m.id, m);
          return m;
        });

      drawerState.tmdbResults = append ? [...drawerState.tmdbResults, ...mapped] : mapped;
      drawerState.tmdbPage = Number(data.page) || page;
      drawerState.tmdbTotalPages = Number(data.total_pages) || 1;
    } catch (err) {
      if (err.name === "AbortError") return;
      drawerState.tmdbError = err.message || "Could not reach TMDB.";
    } finally {
      drawerState.tmdbLoading = false;
      renderDrawerGrid(false);
    }
  }

  // ---- Drawer Rendering ----
  function updateDrawerTargetBanner() {
    if (!dTargetBanner) return;
    const tier = tlState.tiers.find((t) => t.id === drawerState.targetTierId);
    if (!tier) {
      dTargetBanner.hidden = true;
      return;
    }
    const fg = textColorForBg(tier.color);
    dTargetBanner.hidden = false;
    dTargetBanner.innerHTML = `
      <span>Adding to <strong class="tl-target-chip" style="background:${esc(tier.color)};color:${fg}">${esc(tier.label)}</strong></span>
      <button type="button" class="tl-target-clear" data-tl-clear-target aria-label="Clear selected tier">×</button>
    `;
  }

  function updateSortButton() {
    if (!dSortBtn) return;
    const meta = SORT_MODES.find((s) => s.id === drawerState.sort) || SORT_MODES[0];
    dSortBtn.textContent = meta.label;
    dSortBtn.title = meta.title;
  }

  function renderFilterRails() {
    if (dDecadeRail) {
      dDecadeRail.innerHTML = availableDecades
        .map((dec) => {
          const active = drawerState.selectedDecades.has(dec);
          return `<button type="button" class="tl-filter-chip${active ? " active" : ""}" data-tl-decade="${esc(dec)}" aria-pressed="${active}">${esc(dec)}</button>`;
        })
        .join("");
    }

    if (dYearRail) {
      const yrs = getVisibleYearsForRail();
      dYearRail.innerHTML = yrs
        .map((y) => {
          const active = drawerState.selectedYears.has(y);
          return `<button type="button" class="tl-filter-chip${active ? " active" : ""}" data-tl-year="${esc(y)}" aria-pressed="${active}">${esc(y)}</button>`;
        })
        .join("");
    }

    if (dGenreRail && dGenreWrap) {
      const avail = getAvailableGenresForCurrentScope();
      let pruned = false;
      for (const g of Array.from(drawerState.selectedGenres)) {
        if (!avail.includes(g)) {
          drawerState.selectedGenres.delete(g);
          pruned = true;
        }
      }
      if (pruned) saveState();
      dGenreWrap.hidden = avail.length === 0;
      dGenreRail.innerHTML = avail
        .map((g) => {
          const active = drawerState.selectedGenres.has(g);
          return `<button type="button" class="tl-filter-chip tl-genre-chip${active ? " active" : ""}" data-tl-genre="${esc(g)}" aria-pressed="${active}">${esc(g)}</button>`;
        })
        .join("");
    }

    if (dTmdbBtn) {
      const connected = isLiveTmdbActive();
      dTmdbBtn.classList.toggle("connected", connected);
      dTmdbBtn.title = connected ? "TMDB live search connected" : "Connect optional TMDB key for ALL movies";
    }

    updateSortButton();
  }

  function drawerPosterHtml(m, placedMap) {
    const placed = placedMap.get(m.id);
    const badgeHtml = placed
      ? `<span class="tl-drawer-badge" style="background:${esc(placed.tier.color)};color:${textColorForBg(placed.tier.color)}">${esc(placed.tier.label)}</span>`
      : "";
    const borderStyle = placed ? ` style="--tl-placed-color:${esc(placed.tier.color)}"` : "";
    const yr = m.releaseDate ? m.releaseDate.slice(0, 4) : m.year || m.ceremonyYear || "";
    return `<div class="tl-drawer-poster${placed ? " is-placed" : ""}" data-tl-drawer-item="${esc(m.id)}"${borderStyle} role="button" tabindex="0" aria-label="${esc(m.title)}${yr ? ` (${esc(yr)})` : ""}" title="${esc(m.title)}${yr ? ` (${esc(yr)})` : ""}">
      <img src="${esc(posterUrl(m.poster))}" alt="${esc(m.title)}" referrerpolicy="no-referrer" draggable="false" loading="lazy" decoding="async" />
      ${badgeHtml}
    </div>`;
  }

  function renderDrawerGrid(resetScroll = false) {
    if (!dGrid || !dLoadMoreBtn) return;
    const placedMap = getPlacedMap();

    if (isLiveTmdbActive()) {
      const items = sortMovies(drawerState.tmdbResults);
      if (dCountNote) {
        if (drawerState.tmdbError) dCountNote.textContent = `TMDB: ${drawerState.tmdbError}`;
        else if (drawerState.tmdbLoading && items.length === 0) dCountNote.textContent = "Loading TMDB…";
        else dCountNote.textContent = `TMDB • ${items.length} movie${items.length === 1 ? "" : "s"}`;
      }
      dGrid.innerHTML = items.length
        ? items.map((m) => drawerPosterHtml(m, placedMap)).join("")
        : drawerState.tmdbLoading
          ? `<div class="tl-drawer-empty">Loading movies…</div>`
          : `<div class="tl-drawer-empty">${esc(drawerState.tmdbError || "No matching movies found.")}</div>`;
      dLoadMoreBtn.hidden = drawerState.tmdbPage >= drawerState.tmdbTotalPages;
      dLoadMoreBtn.textContent = drawerState.tmdbLoading ? "Loading…" : "Load more movies";
      if (resetScroll && dGridWrap) dGridWrap.scrollTop = 0;
      return;
    }

    const filtered = getFilteredMovies();
    const q = drawerState.query.trim();
    const isNarrow = Boolean(q) || drawerState.selectedYears.size > 0 || drawerState.selectedDecades.size > 0;
    const showing = isNarrow ? filtered.slice(0, Math.max(drawerState.limit, 240)) : filtered.slice(0, drawerState.limit);

    if (dCountNote) {
      if (q) {
        dCountNote.textContent = `${filtered.length.toLocaleString()} result${filtered.length === 1 ? "" : "s"}`;
      } else {
        const srcTag = catalogSource === "movies-db" ? "" : " • Archive";
        dCountNote.textContent = `${filtered.length.toLocaleString()} movie${filtered.length === 1 ? "" : "s"}${srcTag}`;
      }
    }

    dGrid.innerHTML = showing.length
      ? showing.map((m) => drawerPosterHtml(m, placedMap)).join("")
      : `<div class="tl-drawer-empty">No matching movies found.</div>`;

    const hasMore = filtered.length > showing.length;
    dLoadMoreBtn.hidden = !hasMore;
    dLoadMoreBtn.textContent = `Show more (${(filtered.length - showing.length).toLocaleString()} left)`;
    if (resetScroll && dGridWrap) dGridWrap.scrollTop = 0;
  }

  function refreshDrawerBadges() {
    if (!dGrid) return;
    const placedMap = getPlacedMap();
    dGrid.querySelectorAll("[data-tl-drawer-item]").forEach((el) => {
      const id = el.dataset.tlDrawerItem;
      const placed = placedMap.get(id);
      el.classList.toggle("is-placed", Boolean(placed));
      if (placed) {
        el.style.setProperty("--tl-placed-color", placed.tier.color);
      } else {
        el.style.removeProperty("--tl-placed-color");
      }
      const oldBadge = el.querySelector(".tl-drawer-badge");
      if (oldBadge) oldBadge.remove();
      if (placed) {
        const badge = document.createElement("span");
        badge.className = "tl-drawer-badge";
        badge.style.background = placed.tier.color;
        badge.style.color = textColorForBg(placed.tier.color);
        badge.textContent = placed.tier.label;
        el.appendChild(badge);
      }
    });
  }

  function bindHoldMultiSelect(railEl, attrName, onToggle) {
    if (!railEl) return;
    let timer = null;
    let heldVal = null;

    const clearHold = () => {
      clearTimeout(timer);
      timer = null;
      heldVal = null;
    };

    railEl.addEventListener("pointerdown", (e) => {
      const btn = e.target.closest(`[${attrName}]`);
      if (!btn) return;
      clearHold();
      const val = btn.getAttribute(attrName);
      heldVal = val;
      timer = setTimeout(() => {
        if (heldVal === val) {
          suppressFilterClickUntil = Date.now() + 450;
          onToggle(val, true);
          if (navigator.vibrate) {
            try { navigator.vibrate(15); } catch {}
          }
        }
        clearHold();
      }, HOLD_MS);
    });

    ["pointerup", "pointercancel", "pointerleave"].forEach((ev) => {
      railEl.addEventListener(ev, clearHold);
    });

    railEl.addEventListener("click", (e) => {
      if (Date.now() < suppressFilterClickUntil) return;
      const btn = e.target.closest(`[${attrName}]`);
      if (!btn) return;
      onToggle(btn.getAttribute(attrName), false);
    });
  }

  function triggerRefresh({ resetScroll = true } = {}) {
    renderFilterRails();
    if (isLiveTmdbActive()) {
      fetchTmdbMovies({ append: false });
    } else {
      renderDrawerGrid(resetScroll);
    }
  }

  function mountDrawer() {
    if (!drawerBody) return;
    if (drawerMounted && drawerBody.querySelector("#tl-drawer-grid")) {
      updateDrawerTargetBanner();
      renderFilterRails();
      refreshDrawerBadges();
      if (dGridWrap && drawerState.scrollTop > 0) {
        requestAnimationFrame(() => {
          dGridWrap.scrollTop = drawerState.scrollTop;
        });
      }
      return;
    }

    drawerBody.innerHTML = `
      <div class="tl-drawer-shell">
        <div class="tl-drawer-top">
          <div id="tl-target-banner" class="tl-target-banner" hidden></div>

          <div class="tl-filter-group">
            <div class="tl-filter-head">
              <span class="tl-filter-label">Decades</span>
              <span class="tl-filter-hint">Hold to multi-select</span>
            </div>
            <div id="tl-decade-rail" class="tl-chip-rail" role="group" aria-label="Filter movies by decade"></div>
          </div>

          <div class="tl-filter-group">
            <div class="tl-filter-head">
              <span class="tl-filter-label">Years</span>
              <div class="tl-head-right">
                <span id="tl-count-note" class="tl-count-note"></span>
                <button type="button" id="tl-sort-btn" class="tl-sort-btn" aria-label="Toggle movie sort order"></button>
              </div>
            </div>
            <div id="tl-year-rail" class="tl-chip-rail" role="group" aria-label="Filter movies by year"></div>
          </div>

          <div id="tl-genre-wrap" class="tl-filter-group">
            <span class="tl-filter-label">Genres</span>
            <div id="tl-genre-rail" class="tl-chip-rail" role="group" aria-label="Filter movies by genre"></div>
          </div>
        </div>

        <div id="tl-drawer-grid-wrap" class="tl-drawer-grid-wrap">
          <div id="tl-drawer-grid" class="tl-drawer-grid"></div>
          <button type="button" id="tl-load-more" class="tl-load-more-btn" hidden>Show more</button>
        </div>

        <div class="tl-drawer-footer">
          <form id="tl-search-form" class="tl-bottom-search-row">
            <div class="search-box tl-search-box">
              <span class="search-icon" aria-hidden="true">⌕</span>
              <input id="tl-search-input" type="search" placeholder="Search movies, actors, genres, collections…" value="${esc(drawerState.query)}" autocomplete="off" />
              <button id="tl-search-clear" class="search-clear-btn" type="button" ${drawerState.query ? "" : "hidden"}>Clear</button>
            </div>
            <button type="submit" class="search-submit-btn tl-search-submit-btn">Search</button>
          </form>
        </div>
      </div>
    `;

    dTargetBanner = drawerBody.querySelector("#tl-target-banner");
    dSearchInput = drawerBody.querySelector("#tl-search-input");
    dSearchClear = drawerBody.querySelector("#tl-search-clear");
    dDecadeRail = drawerBody.querySelector("#tl-decade-rail");
    dYearRail = drawerBody.querySelector("#tl-year-rail");
    dGenreWrap = drawerBody.querySelector("#tl-genre-wrap");
    dGenreRail = drawerBody.querySelector("#tl-genre-rail");
    dCountNote = drawerBody.querySelector("#tl-count-note");
    dSortBtn = drawerBody.querySelector("#tl-sort-btn");
    dGridWrap = drawerBody.querySelector("#tl-drawer-grid-wrap");
    dGrid = drawerBody.querySelector("#tl-drawer-grid");
    dLoadMoreBtn = drawerBody.querySelector("#tl-load-more");
    dTmdbBtn = null;
    dTmdbPopover = null;
    dTmdbKeyInput = null;

    const searchForm = drawerBody.querySelector("#tl-search-form");
    searchForm?.addEventListener("submit", (e) => {
      e.preventDefault();
      if (dSearchInput) drawerState.query = dSearchInput.value;
      drawerState.limit = DRAWER_PAGE_SIZE;
      if (dSearchClear) dSearchClear.hidden = !drawerState.query;
      saveState();
      triggerRefresh({ resetScroll: true });
      dSearchInput?.blur();
    });

    dGridWrap?.addEventListener("scroll", () => {
      drawerState.scrollTop = dGridWrap.scrollTop;
    });

    dTargetBanner?.addEventListener("click", (e) => {
      if (e.target.closest("[data-tl-clear-target]")) {
        drawerState.targetTierId = "";
        updateDrawerTargetBanner();
      }
    });

    dSortBtn?.addEventListener("click", () => {
      const idx = SORT_MODES.findIndex((s) => s.id === drawerState.sort);
      drawerState.sort = SORT_MODES[(idx + 1) % SORT_MODES.length].id;
      saveState();
      triggerRefresh({ resetScroll: true });
    });

    dSearchInput?.addEventListener("input", () => {
      drawerState.query = dSearchInput.value;
      drawerState.limit = DRAWER_PAGE_SIZE;
      if (dSearchClear) dSearchClear.hidden = !drawerState.query;
      saveState();
      if (isLiveTmdbActive()) {
        clearTimeout(tmdbDebounce);
        tmdbDebounce = setTimeout(() => fetchTmdbMovies({ append: false }), 260);
      } else {
        renderFilterRails();
        renderDrawerGrid(true);
      }
    });

    dSearchClear?.addEventListener("click", () => {
      drawerState.query = "";
      drawerState.limit = DRAWER_PAGE_SIZE;
      if (dSearchInput) dSearchInput.value = "";
      dSearchClear.hidden = true;
      saveState();
      triggerRefresh({ resetScroll: true });
    });

    // Decades: single tap = select decade, press-and-hold = multi-select!
    bindHoldMultiSelect(dDecadeRail, "data-tl-decade", (dec, isMulti) => {
      if (isMulti) {
        if (drawerState.selectedDecades.has(dec)) {
          drawerState.selectedDecades.delete(dec);
        } else {
          drawerState.selectedDecades.add(dec);
        }
        showToast(
          drawerState.selectedDecades.size
            ? `Decades: ${Array.from(drawerState.selectedDecades).join(", ")}`
            : "Cleared decade filter"
        );
      } else {
        if (drawerState.selectedDecades.size === 1 && drawerState.selectedDecades.has(dec) && drawerState.selectedYears.size === 0) {
          drawerState.selectedDecades.clear();
          drawerState.selectedYears.clear();
          drawerState.selectedYears.add("2026");
        } else {
          drawerState.selectedDecades.clear();
          drawerState.selectedDecades.add(dec);
          drawerState.selectedYears.clear();
        }
      }
      drawerState.limit = DRAWER_PAGE_SIZE;
      saveState();
      triggerRefresh({ resetScroll: true });
    });

    // Years: single tap = select year, press-and-hold = multi-select!
    bindHoldMultiSelect(dYearRail, "data-tl-year", (yr, isMulti) => {
      if (isMulti) {
        if (drawerState.selectedYears.has(yr)) {
          drawerState.selectedYears.delete(yr);
        } else {
          drawerState.selectedYears.add(yr);
        }
        showToast(
          drawerState.selectedYears.size
            ? `Years: ${Array.from(drawerState.selectedYears).sort((a, b) => Number(b) - Number(a)).join(", ")}`
            : "Cleared year filter"
        );
      } else {
        drawerState.selectedYears.clear();
        drawerState.selectedYears.add(yr);
      }
      drawerState.limit = DRAWER_PAGE_SIZE;
      saveState();
      triggerRefresh({ resetScroll: true });
    });

    // Dynamic Genre toggle chips
    dGenreRail?.addEventListener("click", (e) => {
      const btn = e.target.closest("[data-tl-genre]");
      if (!btn) return;
      const g = btn.dataset.tlGenre;
      if (drawerState.selectedGenres.has(g)) {
        drawerState.selectedGenres.delete(g);
      } else {
        drawerState.selectedGenres.add(g);
      }
      drawerState.limit = DRAWER_PAGE_SIZE;
      saveState();
      triggerRefresh({ resetScroll: true });
    });

    dLoadMoreBtn?.addEventListener("click", () => {
      if (isLiveTmdbActive()) {
        if (!drawerState.tmdbLoading) fetchTmdbMovies({ append: true });
      } else {
        drawerState.limit += DRAWER_PAGE_SIZE;
        renderDrawerGrid(false);
      }
    });

    // Click poster -> tier picker popup
    dGrid?.addEventListener("click", (e) => {
      if (Date.now() < suppressClickUntil) return;
      const card = e.target.closest("[data-tl-drawer-item]");
      if (!card) return;
      const movie = movieById.get(card.dataset.tlDrawerItem);
      if (movie) openTierPicker(movie);
    });

    dGrid?.addEventListener("keydown", (e) => {
      if (e.key !== "Enter" && e.key !== " ") return;
      const card = e.target.closest("[data-tl-drawer-item]");
      if (!card) return;
      e.preventDefault();
      const movie = movieById.get(card.dataset.tlDrawerItem);
      if (movie) openTierPicker(movie);
    });

    // Drag poster out of drawer
    dGrid?.addEventListener("pointerdown", (e) => {
      if (e.button !== 0 && e.pointerType === "mouse") return;
      const card = e.target.closest("[data-tl-drawer-item]");
      if (!card) return;
      const movie = movieById.get(card.dataset.tlDrawerItem);
      if (!movie) return;
      initDragCandidate(e, {
        movie,
        sourceEl: card,
        fromDrawer: true,
        fromTierId: null,
      });
    });

    drawerMounted = true;
    updateDrawerTargetBanner();
    renderFilterRails();
    if (isLiveTmdbActive()) {
      fetchTmdbMovies({ append: false });
    } else {
      renderDrawerGrid(false);
    }
  }

  // ---- Pointer-Events Drag & Drop with Live Translucent Snap Preview ----
  let drag = null;
  let holdTimer = null;

  function initDragCandidate(e, { movie, sourceEl, fromDrawer, fromTierId }) {
    cancelDrag();
    drag = {
      pointerId: e.pointerId,
      pointerType: e.pointerType,
      startX: e.clientX,
      startY: e.clientY,
      lastX: e.clientX,
      lastY: e.clientY,
      movie,
      sourceEl,
      fromDrawer,
      fromTierId,
      active: false,
      ghostEl: null,
      previewEl: null,
      dropTierId: null,
      dropIndex: -1,
      savedScrollTop: dGridWrap ? dGridWrap.scrollTop : 0,
    };

    if (e.pointerType === "touch" && fromDrawer) {
      holdTimer = setTimeout(() => {
        if (drag && !drag.active) activateDrag();
      }, 220);
    }

    window.addEventListener("pointermove", onPointerMove, { passive: false });
    window.addEventListener("touchmove", onTouchMoveBlock, { passive: false });
    window.addEventListener("pointerup", onPointerUp);
    window.addEventListener("pointercancel", onPointerCancel);
    window.addEventListener("keydown", onDragKeyDown);
  }

  function onTouchMoveBlock(e) {
    if (drag?.active) e.preventDefault();
  }

  let autoScrollRaf = 0;

  function stepAutoScroll() {
    if (!drag || !drag.active) {
      autoScrollRaf = 0;
      return;
    }
    const vh = window.innerHeight || document.documentElement.clientHeight || 0;
    const edge = Math.min(96, vh * 0.14);
    const maxSpeed = 16;
    let dy = 0;
    if (drag.lastY < edge) {
      const ratio = 1 - Math.max(0, drag.lastY) / edge;
      dy = -Math.ceil(ratio * maxSpeed);
    } else if (drag.lastY > vh - edge) {
      const ratio = 1 - Math.max(0, vh - drag.lastY) / edge;
      dy = Math.ceil(ratio * maxSpeed);
    }
    if (dy !== 0) {
      window.scrollBy(0, dy);
      updateHoverPreview(drag.lastX, drag.lastY);
    }
    autoScrollRaf = requestAnimationFrame(stepAutoScroll);
  }

  function startAutoScroll() {
    if (autoScrollRaf) return;
    autoScrollRaf = requestAnimationFrame(stepAutoScroll);
  }

  function stopAutoScroll() {
    if (autoScrollRaf) {
      cancelAnimationFrame(autoScrollRaf);
      autoScrollRaf = 0;
    }
  }

  function activateDrag() {
    if (!drag || drag.active) return;
    clearTimeout(holdTimer);
    drag.active = true;

    const ghost = document.createElement("div");
    ghost.className = "tl-drag-ghost";
    ghost.innerHTML = drag.movie.poster
      ? `<img src="${esc(posterUrl(drag.movie.poster))}" alt="" referrerpolicy="no-referrer" />`
      : `<div class="tl-poster-fallback">${esc(drag.movie.title)}</div>`;
    ghost.style.left = `${drag.lastX}px`;
    ghost.style.top = `${drag.lastY}px`;
    document.body.appendChild(ghost);
    drag.ghostEl = ghost;

    const preview = document.createElement("div");
    preview.className = "tl-poster-card tl-drop-preview";
    preview.innerHTML = drag.movie.poster
      ? `<img src="${esc(posterUrl(drag.movie.poster))}" alt="" referrerpolicy="no-referrer" />`
      : `<div class="tl-poster-fallback">${esc(drag.movie.title)}</div>`;
    drag.previewEl = preview;

    if (drag.fromDrawer) {
      document.body.classList.add("tl-dragging-from-drawer");
    } else if (drag.sourceEl) {
      drag.sourceEl.classList.add("tl-dragging-origin");
    }
    document.body.classList.add("tl-is-dragging");
    updateHoverPreview(drag.lastX, drag.lastY);
    startAutoScroll();
  }

  function findTierItemsAtPoint(x, y) {
    const elsAtPoint = document.elementsFromPoint(x, y);
    for (const el of elsAtPoint) {
      if (el.classList?.contains("tl-tier-items")) return el;
      const parentItems = el.closest?.(".tl-tier-items");
      if (parentItems) return parentItems;
      const block = el.closest?.(".tl-tier-block");
      if (block) {
        const itemsEl = block.querySelector(".tl-tier-items");
        if (itemsEl) return itemsEl;
      }
    }
    return null;
  }

  function updateHoverPreview(x, y) {
    if (!drag || !drag.active || !drag.previewEl) return;
    const targetRow = findTierItemsAtPoint(x, y);

    stage.querySelectorAll(".tl-tier-items.is-drag-over").forEach((el) => {
      if (el !== targetRow) el.classList.remove("is-drag-over");
    });

    if (!targetRow) {
      drag.previewEl.remove();
      drag.dropTierId = null;
      drag.dropIndex = -1;
      return;
    }

    targetRow.classList.add("is-drag-over");
    const tierId = targetRow.dataset.tlTierId;
    const addSlot = targetRow.querySelector(".tl-add-slot");
    const cards = Array.from(targetRow.querySelectorAll(".tl-poster-card")).filter(
      (c) => c !== drag.previewEl && c !== drag.sourceEl
    );

    let insertBeforeEl = addSlot || null;
    let computedIdx = cards.length;
    for (let i = 0; i < cards.length; i++) {
      const r = cards[i].getBoundingClientRect();
      const sameRow = y >= r.top - 10 && y <= r.bottom + 10;
      const beforeAbove = y < r.top - 10;
      if (beforeAbove || (sameRow && x < r.left + r.width / 2)) {
        insertBeforeEl = cards[i];
        computedIdx = i;
        break;
      }
    }

    if (drag.previewEl.parentElement !== targetRow || drag.previewEl.nextSibling !== insertBeforeEl) {
      targetRow.insertBefore(drag.previewEl, insertBeforeEl);
    }

    drag.dropTierId = tierId;
    drag.dropIndex = computedIdx;
  }

  function onPointerMove(e) {
    if (!drag || e.pointerId !== drag.pointerId) return;
    drag.lastX = e.clientX;
    drag.lastY = e.clientY;

    if (!drag.active) {
      const dx = e.clientX - drag.startX;
      const dy = e.clientY - drag.startY;
      const dist = Math.hypot(dx, dy);

      if (drag.pointerType === "touch" && drag.fromDrawer) {
        if (Math.abs(dy) > 10 && Math.abs(dy) > Math.abs(dx) * 1.15) {
          cancelDrag();
          return;
        }
        if (dx < -12) {
          activateDrag();
        } else {
          return;
        }
      } else if (dist > 6) {
        activateDrag();
      } else {
        return;
      }
    }

    if (drag.active) {
      e.preventDefault();
      if (drag.ghostEl) {
        drag.ghostEl.style.left = `${e.clientX}px`;
        drag.ghostEl.style.top = `${e.clientY}px`;
      }
      updateHoverPreview(e.clientX, e.clientY);
    }
  }

  function onPointerUp(e) {
    if (!drag || e.pointerId !== drag.pointerId) return;
    const finished = drag;
    clearTimeout(holdTimer);

    if (finished.active) {
      suppressClickUntil = Date.now() + 280;
      const didDrop = Boolean(finished.dropTierId);
      const targetTierId = finished.dropTierId;
      const targetIdx = finished.dropIndex;
      const movie = finished.movie;
      const fromDrawer = finished.fromDrawer;
      const savedScrollTop = finished.savedScrollTop;

      if (fromDrawer && didDrop && onCloseDrawer) {
        onCloseDrawer();
      }

      cleanupDragDOM(finished);
      drag = null;

      if (didDrop && targetTierId) {
        let finalIdx = targetIdx;
        if (finished.fromTierId === targetTierId) {
          const srcTier = tlState.tiers.find((t) => t.id === targetTierId);
          const oldIdx = srcTier ? srcTier.items.findIndex((it) => it.id === movie.id) : -1;
          if (oldIdx !== -1 && oldIdx < finalIdx) finalIdx += 1;
        }
        placeMovie(movie, targetTierId, finalIdx);
      }

      if (fromDrawer && dGridWrap) {
        requestAnimationFrame(() => {
          dGridWrap.scrollTop = savedScrollTop;
        });
      }
      return;
    }

    cleanupDragDOM(finished);
    drag = null;
  }

  function onPointerCancel(e) {
    if (!drag || e.pointerId !== drag.pointerId) return;
    if (drag.active) return;
    cancelDrag();
  }

  function onDragKeyDown(e) {
    if (e.key === "Escape" && drag?.active) {
      e.preventDefault();
      cancelDrag();
    }
  }

  function cleanupDragDOM(d) {
    stopAutoScroll();
    d?.ghostEl?.remove();
    d?.previewEl?.remove();
    d?.sourceEl?.classList.remove("tl-dragging-origin");
    stage.querySelectorAll(".tl-tier-items.is-drag-over").forEach((el) => {
      el.classList.remove("is-drag-over");
    });
    document.body.classList.remove("tl-dragging-from-drawer", "tl-is-dragging");
    window.removeEventListener("pointermove", onPointerMove);
    window.removeEventListener("touchmove", onTouchMoveBlock);
    window.removeEventListener("pointerup", onPointerUp);
    window.removeEventListener("pointercancel", onPointerCancel);
    window.removeEventListener("keydown", onDragKeyDown);
  }

  function cancelDrag() {
    clearTimeout(holdTimer);
    if (!drag) return;
    cleanupDragDOM(drag);
    drag = null;
  }

  // ---- Canvas Export / Save / Share as PNG ----
  async function loadCorsImage(url, timeoutMs = 8000) {
    if (!url) return null;
    const ctrl = new AbortController();
    const timer = setTimeout(() => ctrl.abort(), timeoutMs);
    try {
      // Cache-buster avoids reusing a non-CORS cached response from older <img> tags
      const sep = url.includes("?") ? "&" : "?";
      const res = await fetch(`${url}${sep}tlcors=1`, {
        mode: "cors",
        credentials: "omit",
        signal: ctrl.signal,
      });
      if (!res.ok) return null;
      const blob = await res.blob();
      const objUrl = URL.createObjectURL(blob);
      const img = await new Promise((resolve) => {
        const el = new Image();
        el.onload = () => resolve(el);
        el.onerror = () => {
          URL.revokeObjectURL(objUrl);
          resolve(null);
        };
        el.src = objUrl;
      });
      if (img) img._blobUrl = objUrl;
      return img;
    } catch {
      return null;
    } finally {
      clearTimeout(timer);
    }
  }

  function roundRect(ctx, x, y, w, h, r) {
    ctx.beginPath();
    ctx.moveTo(x + r, y);
    ctx.arcTo(x + w, y, x + w, y + h, r);
    ctx.arcTo(x + w, y + h, x, y + h, r);
    ctx.arcTo(x, y + h, x, y, r);
    ctx.arcTo(x, y, x + w, y, r);
    ctx.closePath();
  }

  function wrapCanvasText(ctx, text, maxWidth, maxLines = 3) {
    const words = String(text || "").split(/\s+/);
    const lines = [];
    let current = "";
    for (const word of words) {
      const test = current ? `${current} ${word}` : word;
      if (ctx.measureText(test).width > maxWidth && current) {
        lines.push(current);
        current = word;
        if (lines.length === maxLines - 1) break;
      } else {
        current = test;
      }
    }
    if (current) lines.push(current);
    return lines.slice(0, maxLines);
  }

  async function renderTierListToBlob() {
    const width = 1280;
    const padX = 40;
    const headerH = 112;
    const footerH = 54;
    const labelW = 140;
    const rowGap = 12;
    const itemGap = 10;
    const posterW = 104;
    const posterH = 156;
    const rowInnerPad = 12;
    const laneW = width - padX * 2 - labelW - itemGap;
    const perRow = Math.max(1, Math.floor((laneW - rowInnerPad * 2 + itemGap) / (posterW + itemGap)));

    const rowMetrics = tlState.tiers.map((tier) => {
      const rows = Math.max(1, Math.ceil(tier.items.length / perRow));
      const height = rows * posterH + (rows - 1) * itemGap + rowInnerPad * 2;
      return { tier, rows, height };
    });

    const boardH = rowMetrics.reduce((s, r) => s + r.height, 0) + Math.max(0, rowMetrics.length - 1) * rowGap;
    const height = headerH + boardH + footerH;

    const canvas = document.createElement("canvas");
    canvas.width = width;
    canvas.height = height;
    const ctx = canvas.getContext("2d");

    const bgGrad = ctx.createLinearGradient(0, 0, width, height);
    bgGrad.addColorStop(0, "#0c0d14");
    bgGrad.addColorStop(1, "#141624");
    ctx.fillStyle = bgGrad;
    ctx.fillRect(0, 0, width, height);

    ctx.fillStyle = "#f8fafc";
    ctx.font = "800 40px -apple-system, BlinkMacSystemFont, 'Segoe UI', Roboto, sans-serif";
    ctx.textBaseline = "middle";
    ctx.fillText(tlState.title || "My Movie Tier List", padX, 50, width - padX * 2 - 220);

    const count = totalPlacedCount();
    ctx.fillStyle = "#94a3b8";
    ctx.font = "600 18px -apple-system, BlinkMacSystemFont, 'Segoe UI', Roboto, sans-serif";
    ctx.fillText(`${count} movie${count === 1 ? "" : "s"} • ${tlState.tiers.length} tiers`, padX, 86);

    ctx.textAlign = "right";
    ctx.fillStyle = "#a5b4fc";
    ctx.font = "700 18px -apple-system, BlinkMacSystemFont, 'Segoe UI', Roboto, sans-serif";
    ctx.fillText("PopExplorer", width - padX, 50);
    ctx.textAlign = "left";

    const allItems = tlState.tiers.flatMap((t) => t.items);
    const imgEntries = await Promise.all(
      allItems.map(async (it) => [it.id, await loadCorsImage(posterUrl(it.poster, "w342"))])
    );
    const imgMap = new Map(imgEntries);

    let curY = headerH;
    for (const { tier, height: rowH } of rowMetrics) {
      roundRect(ctx, padX, curY, labelW, rowH, 12);
      ctx.fillStyle = tier.color || "#94a3b8";
      ctx.fill();

      ctx.fillStyle = textColorForBg(tier.color);
      const labelFont = tier.label.length > 5 ? 24 : tier.label.length > 2 ? 32 : 44;
      ctx.font = `800 ${labelFont}px -apple-system, BlinkMacSystemFont, 'Segoe UI', Roboto, sans-serif`;
      ctx.textAlign = "center";
      ctx.textBaseline = "middle";
      const lines = wrapCanvasText(ctx, tier.label, labelW - 18, 3);
      const lineStep = labelFont * 1.15;
      const startTextY = curY + rowH / 2 - ((lines.length - 1) * lineStep) / 2;
      lines.forEach((ln, li) => ctx.fillText(ln, padX + labelW / 2, startTextY + li * lineStep));
      ctx.textAlign = "left";

      const laneX = padX + labelW + itemGap;
      roundRect(ctx, laneX, curY, laneW, rowH, 12);
      ctx.fillStyle = "rgba(255, 255, 255, 0.04)";
      ctx.fill();
      ctx.strokeStyle = "rgba(255, 255, 255, 0.08)";
      ctx.lineWidth = 1.5;
      ctx.stroke();

      for (let i = 0; i < tier.items.length; i++) {
        const it = tier.items[i];
        const col = i % perRow;
        const r = Math.floor(i / perRow);
        const px = laneX + rowInnerPad + col * (posterW + itemGap);
        const py = curY + rowInnerPad + r * (posterH + itemGap);

        ctx.save();
        roundRect(ctx, px, py, posterW, posterH, 8);
        ctx.clip();

        const img = imgMap.get(it.id);
        if (img && img.naturalWidth > 0) {
          const targetRatio = posterW / posterH;
          const imgRatio = img.naturalWidth / img.naturalHeight;
          let sx = 0,
            sy = 0,
            sw = img.naturalWidth,
            sh = img.naturalHeight;
          if (imgRatio > targetRatio) {
            sw = sh * targetRatio;
            sx = (img.naturalWidth - sw) / 2;
          } else {
            sh = sw / targetRatio;
            sy = (img.naturalHeight - sh) / 2;
          }
          ctx.drawImage(img, sx, sy, sw, sh, px, py, posterW, posterH);
        } else {
          ctx.fillStyle = "#1e293b";
          ctx.fillRect(px, py, posterW, posterH);
          ctx.fillStyle = "#e2e8f0";
          ctx.font = "700 13px -apple-system, BlinkMacSystemFont, 'Segoe UI', Roboto, sans-serif";
          ctx.textAlign = "center";
          const tLines = wrapCanvasText(ctx, it.title, posterW - 14, 4);
          tLines.forEach((ln, li) => ctx.fillText(ln, px + posterW / 2, py + 48 + li * 17));
          ctx.textAlign = "left";
        }
        ctx.restore();

        roundRect(ctx, px, py, posterW, posterH, 8);
        ctx.strokeStyle = "rgba(255,255,255,0.14)";
        ctx.lineWidth = 1;
        ctx.stroke();
      }

      curY += rowH + rowGap;
    }

    ctx.fillStyle = "#64748b";
    ctx.font = "500 14px -apple-system, BlinkMacSystemFont, 'Segoe UI', Roboto, sans-serif";
    ctx.textAlign = "center";
    ctx.fillText("Made with PopExplorer Movie Tier List Maker", width / 2, height - 24);
    ctx.textAlign = "left";

    return new Promise((resolve, reject) => {
      canvas.toBlob((blob) => {
        if (blob) resolve(blob);
        else reject(new Error("Could not generate PNG image."));
      }, "image/png");
    });
  }

  function downloadBlob(blob, filename) {
    const url = URL.createObjectURL(blob);
    const a = document.createElement("a");
    a.href = url;
    a.download = filename;
    document.body.appendChild(a);
    a.click();
    a.remove();
    setTimeout(() => URL.revokeObjectURL(url), 1500);
  }

  async function saveImage({ share = false } = {}) {
    showToast(share ? "Preparing image to share…" : "Rendering tier list image…");
    try {
      const blob = await renderTierListToBlob();
      const filename = `${slugify(tlState.title)}.png`;
      if (share && navigator.share && navigator.canShare) {
        const file = new File([blob], filename, { type: "image/png" });
        if (navigator.canShare({ files: [file] })) {
          await navigator.share({
            files: [file],
            title: tlState.title || "My Movie Tier List",
          });
          showToast("Shared tier list image!");
          return;
        }
      }
      downloadBlob(blob, filename);
      showToast(share ? "Saved image (sharing not supported here)" : "Saved tier list as PNG!");
    } catch (err) {
      if (err?.name === "AbortError") return;
      showToast(`Export failed: ${err.message || "Unknown error"}`);
    }
  }

  // ---- Stage Event Delegation ----
  stage.addEventListener("click", (e) => {
    if (!stage.querySelector(".tl-workspace")) return;
    if (Date.now() < suppressClickUntil) return;

    if (e.target.closest("[data-tl-edit-title]")) {
      const inp = stage.querySelector("#tl-title-input");
      if (inp) {
        inp.focus();
        inp.select();
      }
      return;
    }

    const cogBtn = e.target.closest("[data-tl-toggle-settings]");
    if (cogBtn) {
      const tid = cogBtn.dataset.tlToggleSettings;
      openSettingsTierId = openSettingsTierId === tid ? null : tid;
      renderBoard();
      return;
    }

    const addSlot = e.target.closest("[data-tl-add-to]");
    if (addSlot) {
      drawerState.targetTierId = addSlot.dataset.tlAddTo;
      if (drawerMounted) updateDrawerTargetBanner();
      if (onOpenDrawer) onOpenDrawer();
      return;
    }

    if (e.target.closest("[data-tl-open-browse]")) {
      if (onOpenDrawer) onOpenDrawer();
      return;
    }

    if (e.target.closest("[data-tl-open-saves]")) {
      openSavesModal();
      return;
    }

    if (e.target.closest("[data-tl-add-tier]")) {
      addTier();
      return;
    }

    if (e.target.closest("[data-tl-reset-tiers]")) {
      resetToDefaultTiers();
      return;
    }

    if (e.target.closest("[data-tl-save-img]")) {
      saveImage({ share: false });
      return;
    }

    if (e.target.closest("[data-tl-share-img]")) {
      saveImage({ share: true });
      return;
    }

    const delBtn = e.target.closest("[data-tl-del-tier]");
    if (delBtn) {
      removeTier(delBtn.dataset.tlDelTier);
      return;
    }

    const upBtn = e.target.closest("[data-tl-move-up]");
    if (upBtn) {
      moveTier(upBtn.dataset.tlMoveUp, -1);
      return;
    }

    const downBtn = e.target.closest("[data-tl-move-down]");
    if (downBtn) {
      moveTier(downBtn.dataset.tlMoveDown, 1);
      return;
    }

    const renameBtn = e.target.closest("[data-tl-start-rename]");
    if (renameBtn) {
      editingTierId = renameBtn.dataset.tlStartRename;
      renderBoard();
      requestAnimationFrame(() => {
        const inp = stage.querySelector(`[data-tl-rename-input="${editingTierId}"]`);
        if (inp) {
          inp.focus();
          inp.select();
        }
      });
      return;
    }

    const boardItem = e.target.closest("[data-tl-board-item]");
    if (boardItem) {
      const tier = tlState.tiers.find((t) => t.id === boardItem.dataset.tlTierId);
      const movie = tier?.items.find((it) => it.id === boardItem.dataset.tlBoardItem);
      if (movie) openTierPicker(movie);
    }
  });

  stage.addEventListener("focusout", (e) => {
    const inp = e.target.closest?.("[data-tl-rename-input]");
    if (!inp) return;
    const tierId = inp.dataset.tlRenameInput;
    const tier = tlState.tiers.find((t) => t.id === tierId);
    if (tier) {
      const val = inp.value.trim();
      if (val) tier.label = val;
      saveState();
    }
    editingTierId = null;
    renderBoard();
    if (drawerMounted) {
      updateDrawerTargetBanner();
      refreshDrawerBadges();
    }
  });

  stage.addEventListener("keydown", (e) => {
    const inp = e.target.closest?.("[data-tl-rename-input]");
    if (!inp) return;
    if (e.key === "Enter") {
      e.preventDefault();
      inp.blur();
    } else if (e.key === "Escape") {
      editingTierId = null;
      renderBoard();
    }
  });

  stage.addEventListener("input", (e) => {
    const picker = e.target.closest?.("[data-tl-color]");
    if (!picker) return;
    const tierId = picker.dataset.tlColor;
    const tier = tlState.tiers.find((t) => t.id === tierId);
    if (!tier) return;
    tier.color = picker.value;
    const block = picker.closest(".tl-tier-block");
    const labelBox = block?.querySelector(".tl-tier-label");
    const labelBtn = block?.querySelector(".tl-tier-label-btn, .tl-rename-input");
    const cogBtn = block?.querySelector(".tl-tier-cog-btn");
    const dot = block?.querySelector(".tl-color-dot");
    const fg = textColorForBg(tier.color);
    if (labelBox) {
      labelBox.style.background = tier.color;
      labelBox.style.color = fg;
    }
    if (labelBtn) labelBtn.style.color = fg;
    if (cogBtn) cogBtn.style.color = fg;
    if (dot) dot.style.background = tier.color;
    saveState();
    if (drawerMounted) {
      updateDrawerTargetBanner();
      refreshDrawerBadges();
    }
  });

  stage.addEventListener("pointerdown", (e) => {
    if (!stage.querySelector(".tl-workspace")) return;
    if (e.button !== 0 && e.pointerType === "mouse") return;
    const boardItem = e.target.closest("[data-tl-board-item]");
    if (!boardItem) return;
    const tier = tlState.tiers.find((t) => t.id === boardItem.dataset.tlTierId);
    const movie = tier?.items.find((it) => it.id === boardItem.dataset.tlBoardItem);
    if (!movie) return;
    initDragCandidate(e, {
      movie,
      sourceEl: boardItem,
      fromDrawer: false,
      fromTierId: tier.id,
    });
  });

  function renderAll() {
    if (!loaded) return;
    renderSummary();
    renderBoard();
    if (drawerMounted) {
      updateDrawerTargetBanner();
      renderFilterRails();
      refreshDrawerBadges();
    }
    if (onSyncSticky) onSyncSticky();
  }

  function reset() {
    renderAll();
  }

  function clearFilters() {
    drawerState.query = "";
    drawerState.selectedDecades.clear();
    drawerState.selectedYears.clear();
    drawerState.selectedYears.add("2026");
    drawerState.selectedGenres.clear();
    drawerState.limit = DRAWER_PAGE_SIZE;
    if (dSearchInput) dSearchInput.value = "";
    if (dSearchClear) dSearchClear.hidden = true;
    saveState();
    triggerRefresh({ resetScroll: true });
  }

  return {
    ensureLoaded,
    mountDrawer,
    renderAll,
    reset,
    clearFilters,
    goBack: () => false,
    hasBackHistory: () => false,
    getHashParams: () => new URLSearchParams(),
    applyHashParams: () => {},
    triggerShareImage: () => saveImage({ share: true }),
  };
}
