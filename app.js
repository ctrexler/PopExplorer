import { createTriviaController } from "./trivia.js?v=20261219w";

const AWARDDB_BASE = "https://awarddb.com/api/v1";
const STORAGE_KEY = "awarddb_api_key";
const THEME_KEY = "oscar_explorer_theme";
const ALL_CATEGORIES = "All Categories";
const ALL_DECADES = "All Decades";
const CUSTOM_OPT = "Custom";
const ALL_DECADE_ID = "__ALL_DECADE__";

const DEMO_CEREMONIES = [
  {
    id: "demo-97",
    label: "97th (2025)",
    year: 2025,
    results: [
      {
        category: "Best Picture",
        entries: [
          { id: "d1", title: "Anora", subtitle: "", winner: true, details: ["Producers: Sean Baker, Alex Coco, Samantha Quan", "Category: Best Picture"] },
          { id: "d2", title: "The Brutalist", subtitle: "", winner: false, details: ["Producers: Brady Corbet, D.J. Gugenheim, et al.", "Category: Best Picture"] },
          { id: "d3", title: "Conclave", subtitle: "", winner: false, details: ["Producers: Tessa Ross, Juliette Howell, Michael A. Jackman", "Category: Best Picture"] },
        ],
      },
      {
        category: "Best Director",
        entries: [
          { id: "d4", title: "Sean Baker", subtitle: "Anora", winner: true, details: ["Category: Best Director"] },
          { id: "d5", title: "Brady Corbet", subtitle: "The Brutalist", winner: false, details: ["Category: Best Director"] },
        ],
      },
    ],
  },
  {
    id: "demo-96",
    label: "96th (2024)",
    year: 2024,
    results: [
      {
        category: "Best Picture",
        entries: [
          { id: "d6", title: "Oppenheimer", subtitle: "", winner: true, details: ["Producers: Emma Thomas, Charles Roven, Christopher Nolan", "Category: Best Picture"] },
          { id: "d7", title: "Poor Things", subtitle: "", winner: false, details: ["Producers: Ed Guiney, Andrew Lowe, Yorgos Lanthimos, Emma Stone", "Category: Best Picture"] },
        ],
      },
    ],
  },
];

const resultsCache = new Map();
const navHistory = [];
let filmCreditsMap = new Map();
let filmPostersMap = new Map();
let personPhotosMap = new Map();
let companyLogosSet = new Set();
let categoryDescriptions = { oscars: {}, gameawards: {}, emmys: {} };
let crossIndex = {};
let oscarsDataset = null;
let gameAwardsDataset = null;
let emmysDataset = null;
let searchIndexPeople = [];
let searchIndexNetworks = [];
let searchIndexMovies = [];
let searchIndexFranchises = [];
let franchiseToMovies = new Map();
let movieToFranchise = new Map();

const state = {
  show: "home",
  tgaSource: "tga",
  apiKey: localStorage.getItem(STORAGE_KEY) || "",
  ceremonies: [],
  minBound: 1929,
  maxBound: 2026,
  yearMin: 1929,
  yearMax: 2026,
  sliderFiltering: false,
  selectedDecade: "2020s",
  selectedCeremonyId: "",
  selectedCategory: ALL_CATEGORIES,
  winnersOnly: false,
  filtersCollapsed: true,
  searchQuery: "",
  searchMode: "",
  activePersonSearch: "",
  renderLimit: 120,
  expandedId: null,
  currentResults: [],
  loadingResults: true,
};

const els = {
  brandResetBtn: document.getElementById("brand-reset-btn"),
  brandIcon: document.getElementById("brand-icon"),
  brandTitle: document.getElementById("brand-title"),
  brandSwitchBtn: document.getElementById("brand-switch-btn"),
  brandSwitchDropdown: document.getElementById("brand-switch-dropdown"),
  tgaSourceBar: document.getElementById("tga-source-bar"),
  headerMenuBtn: document.getElementById("header-menu-btn"),
  headerMenuDropdown: document.getElementById("header-menu-dropdown"),
  menuTriviaBtn: document.getElementById("menu-trivia-btn"),
  menuThemeBtn: document.getElementById("menu-theme-btn"),
  menuInstallBtn: document.getElementById("menu-install-btn"),
  menuAboutBtn: document.getElementById("menu-about-btn"),
  aboutDialog: document.getElementById("about-dialog"),
  aboutTitle: document.getElementById("about-title"),
  aboutBody: document.getElementById("about-body"),
  aboutCloseBtn: document.getElementById("about-close-btn"),
  explorerControls: document.getElementById("explorer-controls"),
  landingView: document.getElementById("landing-view"),
  triviaView: document.getElementById("trivia-view"),
  searchForm: document.getElementById("search-form"),
  searchInput: document.getElementById("search-input"),
  searchDropdown: document.getElementById("search-dropdown"),
  searchClearBtn: document.getElementById("search-clear-btn"),
  backBtn: document.getElementById("back-btn"),
  shareBtn: document.getElementById("share-btn"),
  winnersToggle: document.getElementById("winners-toggle"),
  winnersToggleLabel: document.getElementById("winners-toggle-label"),
  awardsDrawerBody: document.getElementById("awards-drawer-body"),
  tzDrawerBody: document.getElementById("tz-drawer-body"),
  sfDrawerBody: document.getElementById("sf-drawer-body"),
  tlDrawerBody: document.getElementById("tl-drawer-body"),
  filtersPanel: document.getElementById("filters-panel"),
  dockBackdrop: document.getElementById("dock-backdrop"),
  filtersToggle: document.getElementById("filters-toggle"),
  drawerCloseBtn: document.getElementById("drawer-close-btn"),
  filtersSummary: document.getElementById("filters-summary"),
  yearRangeLabel: document.getElementById("year-range-label"),
  yearMinReadout: document.getElementById("year-min-readout"),
  yearMaxReadout: document.getElementById("year-max-readout"),
  rangeBubble: document.getElementById("range-bubble"),
  yearRangeFill: document.getElementById("year-range-fill"),
  rangeSliderWrap: document.getElementById("range-slider-wrap"),
  rangeTicks: document.getElementById("range-ticks"),
  yearMinInput: document.getElementById("year-min"),
  yearMaxInput: document.getElementById("year-max"),
  personBannerWrap: document.getElementById("person-banner-wrap"),
  bannerThumb: document.getElementById("banner-thumb"),
  personBanner: document.getElementById("person-banner"),
  crossPills: document.getElementById("cross-pills"),
  searchSwitchBtn: document.getElementById("search-switch-btn"),
  decadeSection: document.getElementById("decade-section"),
  decadeRail: document.getElementById("decade-rail"),
  ceremonySummary: document.getElementById("ceremony-summary"),
  ceremonySection: document.getElementById("ceremony-section"),
  ceremonyRail: document.getElementById("ceremony-rail"),
  categoryRail: document.getElementById("category-rail"),
  resultCount: document.getElementById("result-count"),
  stage: document.getElementById("stage"),
  posterLightbox: document.getElementById("poster-lightbox"),
  posterLightboxImg: document.getElementById("poster-lightbox-img"),
  posterLightboxCaption: document.getElementById("poster-lightbox-caption"),
};

function getDecade(year) {
  return `${Math.floor(year / 10) * 10}s`;
}

function formatOrdinal(n) {
  const num = Number(n);
  if (!Number.isFinite(num)) return String(n);
  const mod100 = num % 100;
  if (mod100 >= 11 && mod100 <= 13) return `${num}th`;
  switch (num % 10) {
    case 1:
      return `${num}st`;
    case 2:
      return `${num}nd`;
    case 3:
      return `${num}rd`;
    default:
      return `${num}th`;
  }
}

function fixLabelOrdinals(label) {
  return String(label || "").replace(/^(\d+)(?:st|nd|rd|th)\b/i, (_, d) => formatOrdinal(d));
}

function asArray(val) {
  if (Array.isArray(val)) return val;
  return val != null && val !== "" ? [val] : [];
}

function escapeHtml(str) {
  return String(str)
    .replaceAll("&", "&amp;")
    .replaceAll("<", "&lt;")
    .replaceAll(">", "&gt;")
    .replaceAll('"', "&quot;");
}

async function fetchAwardDB(path, retries = 2) {
  const res = await fetch(`${AWARDDB_BASE}${path}`, {
    headers: {
      Authorization: `Bearer ${state.apiKey}`,
      Accept: "application/json",
    },
  });
  if (res.status === 429 && retries > 0) {
    await new Promise((resolve) => setTimeout(resolve, 1600));
    return fetchAwardDB(path, retries - 1);
  }
  if (!res.ok) {
    throw new Error(`HTTP ${res.status}`);
  }
  return res.json();
}

function isGameMode() {
  return state.show === "gameawards";
}

function isEmmyMode() {
  return state.show === "emmys";
}

function isHomeMode() {
  return state.show === "home";
}

function isTierZooMode() {
  return state.show === "tierzoo";
}

function isSchaffrillasMode() {
  return state.show === "schaffrillas";
}

function isTierListMode() {
  return state.show === "tierlist";
}

function getMediaUrl(pathOrId, size = "w92", isLogo = false) {
  if (!pathOrId) return "";
  const s = String(pathOrId);
  if (s.startsWith("http://") || s.startsWith("https://")) {
    return s;
  }
  if (s.startsWith("/")) {
    return `https://image.tmdb.org/t/p/${size}${s}`;
  }
  if (isLogo) {
    return `https://images.igdb.com/igdb/image/upload/t_logo_med/${s}.png`;
  }
  const igdbSize = size === "w500" ? "t_cover_big" : "t_cover_small";
  return `https://images.igdb.com/igdb/image/upload/${igdbSize}/${s}.jpg`;
}

function isPersonCategory(categoryName) {
  if (isGameMode()) {
    return /\b(performance|actor|actress|voice|cast|content creator|esports player|esports coach|esports host|developer|studio|esports team|esports org)\b/i.test(
      categoryName
    );
  }
  if (isEmmyMode()) {
    return /\b(actor|actress|performer|performance|host|guest|individual)\b/i.test(categoryName) &&
      !/\b(directing|writing)\b/i.test(categoryName);
  }
  return /\b(actor|actress|directing|director|performer)\b/i.test(categoryName);
}

function isStudioCategory(categoryName) {
  return isGameMode() && /^(developer|studio|esports team|esports org)/i.test(categoryName);
}

function isActingCategory(categoryName) {
  return /\b(actor|actress|performer|performance|voice)\b/i.test(categoryName);
}

function showChipsForCategory(categoryName) {
  if (isGameMode()) return true;
  if (isEmmyMode()) return true;
  return /\b(actor|actress|directing|director|performer|writing|screenplay|story|music|score|song|cinematography)\b/i.test(
    categoryName
  );
}

function isSongCategory(categoryName) {
  return /\bsong\b/i.test(categoryName);
}

function splitPeopleNames(peopleList) {
  const out = [];
  for (const raw of asArray(peopleList)) {
    const parts = String(raw)
      .split(/\s*,\s*|\s+and\s+/i)
      .map((s) => s.trim())
      .filter((s) => s && !/^(jr\.?|sr\.?|ii|iii|iv)$/i.test(s));
    for (const p of parts) {
      if (!out.includes(p)) out.push(p);
    }
  }
  return out;
}

function normalizeResults(apiData, fallbackLabel = "", fallbackCeremonyId = "") {
  const ev = apiData.event;
  const ceremonyId = ev?.id || fallbackCeremonyId;
  const ceremonyLabel = ev
    ? `${ev.ordinal ? `${ev.ordinal}th` : ev.display_name} (${ev.event_year})`
    : fallbackLabel;

  const groups = (apiData.results || [])
    .filter((group) => (group.category?.kind || "competitive") === "competitive")
    .map((group) => {
      const categoryName = group.category?.display_name || group.category?.name_exact || "Other";
      const groupedMap = new Map();

      for (const rec of group.records || []) {
        const unitId = rec.group_id || rec.id;
        const works = (rec.works || []).map((w) => w.display_title || w.title).filter(Boolean);
        const people = (rec.persons || rec.recipients || [])
          .map((p) => p.display_name || p.name)
          .filter(Boolean);

        if (!groupedMap.has(unitId)) {
          groupedMap.set(unitId, {
            id: unitId,
            works: new Set(works),
            people: new Set(people),
            namesAsListed: new Set(rec.name_as_listed ? [rec.name_as_listed] : []),
            creditName: rec.credit_name || "",
            detail: rec.detail || "",
            kind: rec.kind || "",
            citation: rec.citation || "",
            note: rec.note || "",
            exAequo: Boolean(rec.ex_aequo),
            winner: Boolean(rec.is_winner),
          });
        } else {
          const existing = groupedMap.get(unitId);
          works.forEach((w) => existing.works.add(w));
          people.forEach((p) => existing.people.add(p));
          if (rec.name_as_listed) existing.namesAsListed.add(rec.name_as_listed);
          if (!existing.creditName && rec.credit_name) existing.creditName = rec.credit_name;
          if (!existing.detail && rec.detail) existing.detail = rec.detail;
          if (!existing.citation && rec.citation) existing.citation = rec.citation;
          if (!existing.note && rec.note) existing.note = rec.note;
          if (rec.ex_aequo) existing.exAequo = true;
          if (rec.is_winner) existing.winner = true;
        }
      }

      const entries = [...groupedMap.values()]
        .map((u) => {
          const workList = [...u.works];
          const peopleList = [...u.people];
          const listedList = [...u.namesAsListed];
          const personFocused = isPersonCategory(categoryName);
          const people = peopleList.length ? peopleList : listedList;
          const peopleText = people.join(", ") || u.creditName;
          const workTitle = workList[0] || "";

          const primaryTitle = personFocused
            ? peopleText || workTitle || "Untitled"
            : workTitle || peopleText || "Untitled";

          const subtitle = personFocused ? workTitle : "";

          const notes = [];
          if (u.detail) notes.push(u.detail);
          if (u.citation) notes.push(u.citation);
          if (u.note) notes.push(u.note);
          if (u.exAequo) notes.push("Shared award (Ex Aequo)");

          return {
            id: u.id,
            ceremonyId,
            ceremonyLabel,
            workTitle,
            people,
            title: primaryTitle,
            subtitle,
            searchText: `${primaryTitle} ${subtitle} ${u.creditName} ${peopleText} ${workList.join(" ")}`,
            winner: u.winner,
            notes,
            relatedCategories: [],
          };
        })
        .sort((a, b) => Number(b.winner) - Number(a.winner));

      return { category: categoryName, entries };
    })
    .filter((g) => g.entries.some((e) => e.winner));

  return attachRelatedCategories(groups);
}

function attachRelatedCategories(groups) {
  const filmMap = new Map();
  for (const g of groups) {
    for (const entry of g.entries) {
      if (!entry.workTitle) continue;
      if (!filmMap.has(entry.workTitle)) {
        filmMap.set(entry.workTitle, []);
      }
      const list = filmMap.get(entry.workTitle);
      const existing = list.find((item) => item.category === g.category);
      if (existing) {
        if (entry.winner) existing.winner = true;
        for (const p of asArray(entry.people)) {
          if (!existing.people.includes(p)) existing.people.push(p);
        }
      } else {
        list.push({
          category: g.category,
          winner: entry.winner,
          people: [...asArray(entry.people)],
        });
      }
    }
  }

  for (const g of groups) {
    for (const entry of g.entries) {
      if (entry.workTitle && filmMap.has(entry.workTitle)) {
        entry.relatedCategories = filmMap
          .get(entry.workTitle)
          .slice()
          .sort((a, b) => Number(b.winner) - Number(a.winner));
      }
    }
  }

  return groups;
}

async function getCeremonyResults(ceremony) {
  if (ceremony.results) {
    return ceremony.results.map((g) => ({
      ...g,
      entries: g.entries.map((e) => ({
        ...e,
        ceremonyId: e.ceremonyId || ceremony.id,
        ceremonyLabel: e.ceremonyLabel || ceremony.label,
      })),
    }));
  }
  if (resultsCache.has(ceremony.id)) return resultsCache.get(ceremony.id);
  const data = await fetchAwardDB(`/events/${ceremony.id}/results`);
  const normalized = normalizeResults(data, ceremony.label, ceremony.id);
  resultsCache.set(ceremony.id, normalized);
  return normalized;
}

function mergeDecadeResults(ceremonies, resultsList) {
  const byCategory = new Map();

  ceremonies.forEach((ceremony, idx) => {
    const groups = resultsList[idx] || [];
    for (const g of groups) {
      if (!byCategory.has(g.category)) {
        byCategory.set(g.category, []);
      }
      const target = byCategory.get(g.category);
      for (const item of g.entries) {
        target.push({
          ...item,
          id: `${ceremony.id}:${item.id}`,
          ceremonyLabel: item.ceremonyLabel || ceremony.label,
        });
      }
    }
  });

  return [...byCategory.entries()]
    .map(([category, entries]) => ({
      category,
      entries: entries.sort((a, b) => Number(b.winner) - Number(a.winner)),
    }))
    .filter((g) => g.entries.some((e) => e.winner));
}

function getCeremoniesInRange() {
  return state.ceremonies.filter((c) => c.year >= state.yearMin && c.year <= state.yearMax);
}

function getCeremoniesForSelection() {
  const inRange = getCeremoniesInRange();
  if (state.selectedDecade === ALL_DECADES || state.selectedDecade === CUSTOM_OPT) {
    return inRange;
  }
  return inRange.filter((c) => getDecade(c.year) === state.selectedDecade);
}

async function fetchCeremoniesBatched(ceremonies, onProgress) {
  const results = new Array(ceremonies.length);
  const batchSize = 6;
  let completed = 0;

  for (let i = 0; i < ceremonies.length; i += batchSize) {
    const slice = ceremonies.slice(i, i + batchSize);
    const batchResults = await Promise.all(
      slice.map(async (c, offset) => {
        const res = await getCeremonyResults(c);
        results[i + offset] = res;
        completed += 1;
        onProgress?.(completed, ceremonies.length);
        return res;
      })
    );
    void batchResults;
  }
  return results;
}

async function selectCeremony(ceremonyId) {
  state.selectedCeremonyId = ceremonyId;
  state.expandedId = null;

  if (ceremonyId === ALL_DECADE_ID) {
    if (!state.searchQuery.trim()) {
      enableWinnersOnly();
    }
    const targetCeremonies = getCeremoniesForSelection();
    const allCached = targetCeremonies.every((c) => c.results || resultsCache.has(c.id));
    if (!allCached) {
      state.loadingResults = true;
      render();
    }

    try {
      const resultsList = await fetchCeremoniesBatched(targetCeremonies, (done, total) => {
        if (state.selectedCeremonyId === ALL_DECADE_ID && state.loadingResults) {
          els.resultCount.textContent = `Loading ${done}/${total}…`;
          const box = els.stage.querySelector(".status-box");
          if (box) {
            box.textContent = `Loading ${state.selectedDecade} ceremonies (${done} of ${total})…`;
          }
        }
      });
      if (state.selectedCeremonyId === ALL_DECADE_ID) {
        state.currentResults = mergeDecadeResults(targetCeremonies, resultsList);
        state.loadingResults = false;
        ensureValidCategory();
        render();
      }
    } catch (err) {
      state.loadingResults = false;
      els.stage.innerHTML = `
        <div class="status-box">
          <strong>Could not load ${escapeHtml(state.selectedDecade)} ceremonies:</strong> ${escapeHtml(err.message)}
        </div>
      `;
    }
    return;
  }

  const ceremony = state.ceremonies.find((c) => c.id === ceremonyId);
  if (!ceremony) return;

  state.sliderFiltering = false;
  state.selectedDecade = getDecade(ceremony.year);
  state.yearMin = ceremony.year;
  state.yearMax = ceremony.year;

  if (ceremony.results || resultsCache.has(ceremonyId)) {
    state.currentResults = await getCeremonyResults(ceremony);
    state.loadingResults = false;
    ensureValidCategory();
    render();
    return;
  }

  state.loadingResults = true;
  render();

  try {
    const normalized = await getCeremonyResults(ceremony);
    if (state.selectedCeremonyId === ceremonyId) {
      state.currentResults = normalized;
      state.loadingResults = false;
      ensureValidCategory();
      render();
    }
  } catch (err) {
    state.loadingResults = false;
    els.stage.innerHTML = `
      <div class="status-box">
        <strong>Could not load ceremony:</strong> ${escapeHtml(err.message)}
      </div>
    `;
  }
}

function setWinnersOnly(val) {
  state.winnersOnly = Boolean(val);
  els.winnersToggle.checked = state.winnersOnly;
}

function enableWinnersOnly() {
  setWinnersOnly(true);
}

function ensureValidCategory() {
  if (state.selectedCategory === null) return;
  const visible = getVisibleGroups();
  const hasSearch = state.searchQuery.trim().length > 0;
  if (state.selectedDecade === ALL_DECADES && !hasSearch) {
    if (
      state.selectedCategory === ALL_CATEGORIES ||
      !visible.some((g) => g.category === state.selectedCategory)
    ) {
      state.selectedCategory = visible[0]?.category || ALL_CATEGORIES;
    }
    return;
  }
  if (state.selectedCategory === ALL_CATEGORIES) return;
  if (!visible.some((g) => g.category === state.selectedCategory)) {
    state.selectedCategory = ALL_CATEGORIES;
  }
}

const IDB_NAME = "oscars_explorer_db";
const IDB_STORE = "ceremonies";

function openUpdatesDB() {
  return new Promise((resolve, reject) => {
    if (!("indexedDB" in window)) {
      resolve(null);
      return;
    }
    const req = indexedDB.open(IDB_NAME, 1);
    req.onupgradeneeded = () => {
      if (!req.result.objectStoreNames.contains(IDB_STORE)) {
        req.result.createObjectStore(IDB_STORE, { keyPath: "id" });
      }
    };
    req.onsuccess = () => resolve(req.result);
    req.onerror = () => reject(req.error);
  });
}

async function getCachedUpdates() {
  try {
    const db = await openUpdatesDB();
    if (!db) return [];
    return await new Promise((resolve) => {
      const tx = db.transaction(IDB_STORE, "readonly");
      const req = tx.objectStore(IDB_STORE).getAll();
      req.onsuccess = () => resolve(req.result || []);
      req.onerror = () => resolve([]);
    });
  } catch {
    return [];
  }
}

async function saveCachedUpdates(ceremonies) {
  try {
    const db = await openUpdatesDB();
    if (!db || !ceremonies.length) return;
    await new Promise((resolve) => {
      const tx = db.transaction(IDB_STORE, "readwrite");
      const store = tx.objectStore(IDB_STORE);
      ceremonies.forEach((c) => store.put(c));
      tx.oncomplete = () => resolve();
      tx.onerror = () => resolve();
    });
  } catch {
    // Ignore storage errors in private browsing
  }
}

async function checkForApiUpdates() {
  if (!state.apiKey || isGameMode()) return;
  try {
    const orgData = await fetchAwardDB("/organizations/oscars");
    const remoteEvents = orgData.events || [];
    const byId = new Map(state.ceremonies.map((c) => [c.id, c]));

    const changedEvents = remoteEvents.filter((ev) => {
      const local = byId.get(ev.id);
      return !local || (ev.records_count != null && local.recordsCount !== ev.records_count);
    });

    if (!changedEvents.length) {
      return;
    }

    const updated = [];
    for (const ev of changedEvents) {
      const label = `${ev.ordinal ? `${ev.ordinal}th` : ev.display_name} (${ev.event_year})`;
      const data = await fetchAwardDB(`/events/${ev.id}/results`);
      const normalized = normalizeResults(data, label, ev.id);
      const item = {
        id: ev.id,
        label,
        year: ev.event_year,
        recordsCount: ev.records_count,
        results: normalized,
      };
      resultsCache.set(ev.id, normalized);
      byId.set(ev.id, item);
      updated.push(item);
    }

    await saveCachedUpdates(updated);
    state.ceremonies = [...byId.values()].sort((a, b) => b.year - a.year || b.id.localeCompare(a.id));
    await selectCeremony(state.selectedCeremonyId);
  } catch {
    // Keep pre-loaded data silently if background update check fails
  }
}

function renderLoadingSkeletons(count = 5) {
  els.stage.innerHTML = Array.from({ length: count })
    .map(
      () => `
      <div class="skeleton-card" aria-hidden="true">
        <div class="skeleton-row" style="justify-content:space-between;">
          <div class="skeleton-bar" style="width:92px;height:20px;"></div>
          <div class="skeleton-bar" style="width:64px;height:18px;border-radius:999px;"></div>
        </div>
        <div class="skeleton-row">
          <div class="skeleton-poster"></div>
          <div class="skeleton-lines">
            <div class="skeleton-bar" style="width:68%;height:16px;"></div>
            <div class="skeleton-bar" style="width:45%;"></div>
          </div>
        </div>
      </div>`
    )
    .join("");
}

function ceremonyHasCategory(ceremony, categoryName) {
  if (!ceremony || !categoryName || categoryName === ALL_CATEGORIES) return false;
  return (ceremony.results || []).some(
    (g) => g.category === categoryName && (g.entries || []).some((e) => e.winner)
  );
}

async function loadAllCeremonies() {
  renderLoadingSkeletons(5);

  try {
    const res = await fetch("./oscars-data.json?v=20261219a");
    if (!res.ok) throw new Error(`HTTP ${res.status}`);
    const payload = await res.json();
    filmPostersMap = new Map();
    if (payload.filmPosters && typeof payload.filmPosters === "object") {
      for (const [film, pp] of Object.entries(payload.filmPosters)) {
        if (pp) filmPostersMap.set(film, String(pp));
      }
    }
    personPhotosMap = new Map();
    if (payload.personPhotos && typeof payload.personPhotos === "object") {
      for (const [person, pp] of Object.entries(payload.personPhotos)) {
        if (pp) personPhotosMap.set(person, String(pp));
      }
    }
    filmCreditsMap = new Map();
    if (payload.filmCredits && typeof payload.filmCredits === "object") {
      for (const [film, entries] of Object.entries(payload.filmCredits)) {
        const parsed = asArray(entries).map((raw) => {
          const [name, role = ""] = String(raw).split("\t");
          return { name, nameLower: name.toLowerCase(), role };
        });
        filmCreditsMap.set(film, parsed);
      }
    }
    const baseCeremonies = (payload.ceremonies || []).map((c) => {
      const fixedLabel = fixLabelOrdinals(c.label);
      return {
        ...c,
        label: fixedLabel,
        results: attachRelatedCategories(
          asArray(c.results).map((g) => ({
            ...g,
            entries: asArray(g.entries).map((e) => ({
              ...e,
              ceremonyLabel: fixLabelOrdinals(e.ceremonyLabel || fixedLabel),
              people: asArray(e.people),
              notes: asArray(e.notes),
              relatedCategories: [],
            })),
          }))
        ),
      };
    });
    oscarsDataset = {
      ceremonies: baseCeremonies,
      postersMap: filmPostersMap,
      creditsMap: filmCreditsMap,
      photosMap: personPhotosMap,
    };
    const cachedUpdates = await getCachedUpdates();

    const mergedMap = new Map(baseCeremonies.map((c) => [c.id, c]));
    for (const upd of cachedUpdates) {
      mergedMap.set(upd.id, upd);
    }
    oscarsDataset.ceremonies = [...mergedMap.values()].sort(
      (a, b) => b.year - a.year || b.id.localeCompare(a.id)
    );
    if (isGameMode() || isEmmyMode() || isTierZooMode() || isHomeMode()) return;

    state.ceremonies = oscarsDataset.ceremonies;
    buildSearchIndex();
    const years = state.ceremonies.map((c) => c.year);
    state.minBound = Math.min(...years);
    state.maxBound = Math.max(...years);
    state.yearMin = state.minBound;
    state.yearMax = state.maxBound;
    state.selectedDecade = getDecade(state.ceremonies[0].year);
    await selectCeremony(state.ceremonies[0].id);

    // Non-blocking background check for any new/updated ceremonies
    checkForApiUpdates();
  } catch (err) {
    console.error("Failed to load oscars-data.json:", err);
    state.ceremonies = DEMO_CEREMONIES;
    state.selectedDecade = getDecade(DEMO_CEREMONIES[0].year);
    await selectCeremony(DEMO_CEREMONIES[0].id);
  }
}

function renderYearRange() {
  els.yearMinInput.min = String(state.minBound);
  els.yearMinInput.max = String(state.maxBound);
  els.yearMaxInput.min = String(state.minBound);
  els.yearMaxInput.max = String(state.maxBound);
  els.yearMinInput.value = String(state.yearMin);
  els.yearMaxInput.value = String(state.yearMax);
  els.yearRangeLabel.textContent = `${state.yearMin} – ${state.yearMax}`;
  if (els.yearMinReadout) els.yearMinReadout.textContent = String(state.yearMin);
  if (els.yearMaxReadout) els.yearMaxReadout.textContent = String(state.yearMax);

  const span = Math.max(1, state.maxBound - state.minBound);
  const leftPct = ((state.yearMin - state.minBound) / span) * 100;
  const rightPct = ((state.yearMax - state.minBound) / span) * 100;
  els.yearRangeFill.style.left = `${leftPct}%`;
  els.yearRangeFill.style.width = `${Math.max(0, rightPct - leftPct)}%`;

  if (els.rangeTicks) {
    const marks = [
      { year: state.minBound, label: String(state.minBound), cls: "edge-start" },
      ...[1940, 1950, 1960, 1970, 1980, 1990, 2000, 2010, 2020].map((y) => ({
        year: y,
        label: `'${String(y).slice(2)}`,
        cls: "",
      })),
      { year: state.maxBound, label: String(state.maxBound), cls: "edge-end" },
    ];
    els.rangeTicks.innerHTML = marks
      .filter((m) => m.year >= state.minBound && m.year <= state.maxBound)
      .map((m) => {
        const pct = ((m.year - state.minBound) / span) * 100;
        return `<span class="range-tick ${m.cls}" style="left:${pct}%">${m.label}</span>`;
      })
      .join("");
  }
}

function syncYearRangeToDecade(dec) {
  if (dec === ALL_DECADES) {
    state.yearMin = state.minBound;
    state.yearMax = state.maxBound;
    return;
  }
  const decYears = state.ceremonies
    .filter((c) => getDecade(c.year) === dec)
    .map((c) => c.year);
  if (decYears.length) {
    state.yearMin = Math.min(...decYears);
    state.yearMax = Math.max(...decYears);
  }
}

function centerActiveInWheel(railEl, { smooth = false } = {}) {
  if (!railEl || !state.filtersCollapsed) return;
  const active = railEl.querySelector(".pill.active");
  if (!active) return;
  const targetTop = active.offsetTop - railEl.clientHeight / 2 + active.clientHeight / 2;
  railEl.scrollTo({ top: Math.max(0, targetTop), behavior: smooth ? "smooth" : "auto" });
}

function snapAllWheels({ smooth = true } = {}) {
  if (!state.filtersCollapsed || inTriviaMode) return;
  centerActiveInWheel(els.decadeRail, { smooth });
  centerActiveInWheel(els.ceremonyRail, { smooth });
  centerActiveInWheel(els.categoryRail, { smooth });
}

function renderDecadeRail() {
  if (isGameMode()) {
    if (els.decadeSection) els.decadeSection.hidden = true;
    els.decadeRail.innerHTML = "";
    return;
  }
  if (els.decadeSection) els.decadeSection.hidden = false;
  const allDecades = [...new Set(state.ceremonies.map((c) => getDecade(c.year)))];
  const isAllYears =
    state.yearMin === state.minBound &&
    state.yearMax === state.maxBound &&
    state.selectedCeremonyId === ALL_DECADE_ID;

  const isFullDecadeSelected = (dec) => {
    if (isAllYears) return false;
    if (state.selectedCeremonyId !== ALL_DECADE_ID && !state.sliderFiltering) return false;
    const decYears = state.ceremonies
      .filter((c) => getDecade(c.year) === dec)
      .map((c) => c.year);
    if (!decYears.length) return false;
    return state.yearMin <= Math.min(...decYears) && state.yearMax >= Math.max(...decYears);
  };

  const anyFullDecade = allDecades.some(isFullDecadeSelected);
  els.decadeRail.innerHTML = "";

  if (state.sliderFiltering) {
    const customBtn = document.createElement("button");
    customBtn.type = "button";
    customBtn.className = `pill${!anyFullDecade ? " active" : ""}`;
    customBtn.textContent = CUSTOM_OPT;
    els.decadeRail.appendChild(customBtn);
  }

  const allDecBtn = document.createElement("button");
  allDecBtn.type = "button";
  allDecBtn.className = `pill${isAllYears ? " active" : ""}`;
  allDecBtn.textContent = ALL_DECADES;
  allDecBtn.addEventListener("click", () => {
    state.sliderFiltering = false;
    state.selectedDecade = ALL_DECADES;
    syncYearRangeToDecade(ALL_DECADES);
    selectCeremony(ALL_DECADE_ID);
  });
  els.decadeRail.appendChild(allDecBtn);

  let activeBox = null;
  for (const dec of allDecades) {
    const btn = document.createElement("button");
    btn.type = "button";
    btn.className = "pill";
    btn.textContent = dec;
    btn.addEventListener("click", () => {
      state.sliderFiltering = false;
      state.selectedDecade = dec;
      syncYearRangeToDecade(dec);
      selectCeremony(ALL_DECADE_ID);
    });
    if (isFullDecadeSelected(dec)) {
      if (!activeBox) {
        activeBox = document.createElement("div");
        activeBox.className = "ceremony-range-box";
        els.decadeRail.appendChild(activeBox);
      }
      activeBox.appendChild(btn);
    } else {
      activeBox = null;
      els.decadeRail.appendChild(btn);
    }
  }
  requestAnimationFrame(() => {
    const target =
      els.decadeRail.querySelector(".ceremony-range-box") ||
      els.decadeRail.querySelector(".pill.active");
    if (target) target.scrollIntoView({ block: "nearest", behavior: "smooth" });
  });
}

function renderCeremonyRail() {
  els.ceremonySection.hidden = false;
  els.ceremonyRail.innerHTML = "";

  const isRangeHighlighted =
    state.sliderFiltering ||
    (state.selectedCeremonyId === ALL_DECADE_ID && state.selectedDecade !== ALL_DECADES);

  const createCeremonyBtn = (ceremony, inRangeBox = false) => {
    const btn = document.createElement("button");
    btn.type = "button";
    const hasCat = ceremonyHasCategory(ceremony, state.selectedCategory);
    const isSingleActive = !inRangeBox && !isRangeHighlighted && ceremony.id === state.selectedCeremonyId;
    btn.className = `pill${isSingleActive ? " active" : ""}${hasCat ? " has-cat" : ""}`;
    btn.innerHTML = `<span>${escapeHtml(ceremony.label)}</span>${hasCat ? '<span class="ceremony-has-cat-dot" aria-label="Has selected category"></span>' : ""}`;
    btn.addEventListener("click", () => selectCeremony(ceremony.id));
    return btn;
  };

  const appendListWithRangeBox = (ceremoniesList, targetContainer = els.ceremonyRail) => {
    let activeBox = null;
    for (const ceremony of ceremoniesList) {
      const inRange =
        isRangeHighlighted &&
        ceremony.year >= state.yearMin &&
        ceremony.year <= state.yearMax;
      if (inRange) {
        if (!activeBox) {
          activeBox = document.createElement("div");
          activeBox.className = "ceremony-range-box";
          targetContainer.appendChild(activeBox);
        }
        activeBox.appendChild(createCeremonyBtn(ceremony, true));
      } else {
        activeBox = null;
        targetContainer.appendChild(createCeremonyBtn(ceremony, false));
      }
    }
  };

  if (isGameMode()) {
    const allBtn = document.createElement("button");
    allBtn.type = "button";
    allBtn.className = `pill${state.selectedCeremonyId === ALL_DECADE_ID ? " active" : ""}`;
    allBtn.textContent = state.sliderFiltering ? CUSTOM_OPT : "All Ceremonies";
    allBtn.addEventListener("click", () => {
      if (state.sliderFiltering) return;
      state.selectedDecade = ALL_DECADES;
      state.yearMin = state.minBound;
      state.yearMax = state.maxBound;
      selectCeremony(ALL_DECADE_ID);
    });
    els.ceremonyRail.appendChild(allBtn);

    const tgaList = state.ceremonies.filter((c) => (c.source || "tga") === "tga");
    const spikeList = state.ceremonies.filter((c) => c.source === "spike");

    if (tgaList.length) {
      const hdr = document.createElement("div");
      hdr.className = "ceremony-divider";
      hdr.textContent = "The Game Awards";
      els.ceremonyRail.appendChild(hdr);
      appendListWithRangeBox(tgaList);
    }

    if (spikeList.length) {
      const hdr = document.createElement("div");
      hdr.className = "ceremony-divider";
      hdr.textContent = "Spike VGA / VGX";
      els.ceremonyRail.appendChild(hdr);
      appendListWithRangeBox(spikeList);
    }
  } else {
    const allOptBtn = document.createElement("button");
    allOptBtn.type = "button";
    allOptBtn.className = `pill${state.selectedCeremonyId === ALL_DECADE_ID ? " active" : ""}`;
    allOptBtn.textContent = state.sliderFiltering
      ? CUSTOM_OPT
      : state.selectedDecade === ALL_DECADES
        ? ALL_DECADES
        : `All ${state.selectedDecade}`;
    allOptBtn.addEventListener("click", () => {
      if (state.sliderFiltering) return;
      syncYearRangeToDecade(state.selectedDecade);
      selectCeremony(ALL_DECADE_ID);
    });
    els.ceremonyRail.appendChild(allOptBtn);

    appendListWithRangeBox(state.ceremonies);
  }

  requestAnimationFrame(() => {
    const target =
      els.ceremonyRail.querySelector(".ceremony-range-box") ||
      els.ceremonyRail.querySelector(".pill.active");
    if (target) {
      target.scrollIntoView({ block: "nearest", behavior: "smooth" });
    }
  });
}

function getVisibleGroups() {
  return state.currentResults.filter((g) => g.entries.some((e) => e.winner));
}

function renderCategoryRail() {
  const visibleNames = getVisibleGroups().map((g) => g.category);
  const hasSearch = state.searchQuery.trim().length > 0;
  const allowAllCategories = state.selectedDecade !== ALL_DECADES || hasSearch;
  const categories = allowAllCategories ? [ALL_CATEGORIES, ...visibleNames] : visibleNames;
  els.categoryRail.innerHTML = "";

  for (const cat of categories) {
    const btn = document.createElement("button");
    btn.type = "button";
    btn.className = `pill${cat === state.selectedCategory ? " active" : ""}`;
    btn.textContent = cat;
    btn.addEventListener("click", () => {
      state.selectedCategory = cat;
      state.expandedId = null;
      if (cat === ALL_CATEGORIES) {
        enableWinnersOnly();
      }
      renderFiltersSummary();
      renderCeremonyRail();
      renderCategoryRail();
      renderStage();
    });
    els.categoryRail.appendChild(btn);
  }
  requestAnimationFrame(() => centerActiveInWheel(els.categoryRail));
}

function renderStage() {
  if (state.loadingResults) {
    els.resultCount.textContent = "";
    renderLoadingSkeletons(5);
    return;
  }

  const query = state.searchQuery.trim().toLowerCase();
  if (!query && !state.selectedCategory) {
    els.resultCount.textContent = "0 entries";
    els.personBanner.hidden = true;
    els.personBanner.textContent = "";
    els.searchSwitchBtn.hidden = true;
    els.stage.innerHTML = `<div class="status-box">Select a year/decade and a category above to view results.</div>`;
    return;
  }
  const franchiseMoviesSet =
    state.searchMode === "franchise" ? franchiseToMovies.get(state.searchQuery) : null;

  const groups = getVisibleGroups()
    .filter((g) => state.selectedCategory === ALL_CATEGORIES || g.category === state.selectedCategory)
    .map((g) => {
      const filtered = g.entries.filter((item) => {
        if (state.winnersOnly && !item.winner) return false;
        if (!query) return true;
        if (state.searchMode === "movie") {
          return (
            (item.workTitle && item.workTitle.toLowerCase() === query) ||
            item.title.toLowerCase() === query
          );
        }
        if (state.searchMode === "franchise" && franchiseMoviesSet) {
          return Boolean(item.workTitle && franchiseMoviesSet.has(item.workTitle));
        }
        return (
          item.title.toLowerCase().includes(query) ||
          item.subtitle.toLowerCase().includes(query) ||
          (item.searchText || "").toLowerCase().includes(query) ||
          (item.ceremonyLabel || "").toLowerCase().includes(query)
        );
      });
      return { category: g.category, entries: filtered };
    })
    .filter((g) => g.entries.length > 0);

  const totalCount = groups.reduce((sum, g) => sum + g.entries.length, 0);
  els.stage.innerHTML = "";

  // Detect if this search is for a person
  let detectedPerson = state.activePersonSearch;
  if (!detectedPerson && query) {
    for (const g of groups) {
      if (!isPersonCategory(g.category)) continue;
      for (const item of g.entries) {
        const match = asArray(item.people).find((p) => p.toLowerCase().includes(query));
        if (match) {
          detectedPerson = match;
          break;
        }
      }
      if (detectedPerson) break;
    }
  }

  // Fallback: if no direct Oscar nomination match, check TMDB filmCredits for a person match
  if (!detectedPerson && query) {
    for (const credits of filmCreditsMap.values()) {
      const match = credits.find((c) => c.nameLower.includes(query));
      if (match) {
        detectedPerson = match.name;
        break;
      }
    }
  }

  const isPersonSearch = Boolean(
    query && detectedPerson && state.searchMode !== "movie" && state.searchMode !== "franchise"
  );

  // Build Credited Films (Oscar-nominated films they worked on via TMDB, not personally nominated)
  const creditedFilms = [];
  if (isPersonSearch) {
    const personQuery = (state.activePersonSearch || query).toLowerCase();
    const directFilmKeys = new Set();
    for (const g of groups) {
      for (const item of g.entries) {
        if (item.workTitle) {
          directFilmKeys.add(`${item.ceremonyId || item.ceremonyLabel}|${item.workTitle}`);
        }
      }
    }

    const bestCreditByFilm = new Map();
    for (const g of getVisibleGroups()) {
      if (state.selectedCategory !== ALL_CATEGORIES && g.category !== state.selectedCategory) {
        continue;
      }
      for (const item of g.entries) {
        if (!item.workTitle) continue;
        if (state.winnersOnly && !item.winner) continue;
        const filmKey = `${item.ceremonyId || item.ceremonyLabel}|${item.workTitle}`;
        if (directFilmKeys.has(filmKey)) continue;

        const credits = filmCreditsMap.get(item.workTitle);
        const match = credits && credits.find((c) => c.nameLower.includes(personQuery));
        if (!match) continue;

        const existing = bestCreditByFilm.get(filmKey);
        if (!existing || (!existing.item.winner && item.winner)) {
          bestCreditByFilm.set(filmKey, { item, category: g.category, creditRole: match.role });
        }
      }
    }
    creditedFilms.push(...bestCreditByFilm.values());
  }

  const combinedCount = totalCount + creditedFilms.length;
  els.resultCount.textContent = `${combinedCount} ${combinedCount === 1 ? "entry" : "entries"}`;

  if (isPersonSearch) {
    els.personBanner.textContent = detectedPerson;
    els.personBanner.hidden = false;
    els.personBannerWrap.hidden = false;
    renderCrossExplorerPills(detectedPerson);
    const pPhoto = personPhotosMap.get(detectedPerson) || "";
    const isLogoBanner = companyLogosSet.has(detectedPerson);
    if (pPhoto) {
      els.bannerThumb.src = getMediaUrl(pPhoto, "w185", isLogoBanner);
      els.bannerThumb.alt = `${detectedPerson} ${isLogoBanner ? "logo" : "photo"}`;
      els.bannerThumb.dataset.posterPath = pPhoto;
      els.bannerThumb.dataset.posterTitle = detectedPerson;
      els.bannerThumb.dataset.posterLogo = isLogoBanner ? "1" : "0";
      els.bannerThumb.classList.add("person");
      els.bannerThumb.classList.toggle("logo", isLogoBanner);
      els.bannerThumb.hidden = false;
      els.bannerThumb.onerror = () => {
        els.bannerThumb.hidden = true;
      };
    } else {
      els.bannerThumb.hidden = true;
      els.bannerThumb.removeAttribute("src");
    }
  } else if (query) {
    renderCrossExplorerPills("");
    const bannerTitle =
      state.searchMode === "franchise"
        ? `${state.searchQuery} (Franchise)`
        : state.searchQuery.trim();
    els.personBanner.textContent = bannerTitle;
    els.personBanner.hidden = false;
    els.personBannerWrap.hidden = false;
    const mPoster =
      state.searchMode !== "franchise"
        ? filmPostersMap.get(state.searchQuery.trim()) ||
          (() => {
            for (const g of groups) {
              for (const entry of g.entries) {
                if (entry.workTitle && filmPostersMap.has(entry.workTitle)) {
                  return filmPostersMap.get(entry.workTitle);
                }
              }
            }
            return "";
          })()
        : "";
    if (mPoster) {
      els.bannerThumb.src = getMediaUrl(mPoster, "w92");
      els.bannerThumb.alt = `${state.searchQuery.trim()} poster`;
      els.bannerThumb.dataset.posterPath = mPoster;
      els.bannerThumb.dataset.posterTitle = state.searchQuery.trim();
      els.bannerThumb.dataset.posterLogo = "0";
      els.bannerThumb.classList.remove("person", "logo");
      els.bannerThumb.hidden = false;
      els.bannerThumb.onerror = () => {
        els.bannerThumb.hidden = true;
      };
    } else {
      els.bannerThumb.hidden = true;
      els.bannerThumb.removeAttribute("src");
    }
  } else {
    renderCrossExplorerPills("");
    els.personBanner.hidden = true;
    els.personBanner.textContent = "";
    els.personBannerWrap.hidden = true;
    els.bannerThumb.hidden = true;
    els.bannerThumb.removeAttribute("src");
  }

  updateSearchSwitchButton(query);

  if (!groups.length && !creditedFilms.length) {
    els.stage.innerHTML = `<div class="status-box">No matching nominees or winners found.</div>`;
    return;
  }

function createCardElement(item, categoryName, { isPersonSearch = false, delayIndex = 0, isNested = false, creditRole = "" } = {}) {
  const card = document.createElement("div");
  card.setAttribute("role", "button");
  card.setAttribute("tabindex", "0");
  const expandKey = `${item.id}|${categoryName}|${isNested ? "n" : "t"}`;
  const isExpanded = state.expandedId === expandKey;
  card.className = `nominee-card${item.winner ? " winner" : ""}${isNested ? " nested-nominee-card" : ""}${isExpanded ? " expanded" : ""}`;
  if (!isNested) {
    card.style.animationDelay = `${Math.min(delayIndex, 12) * 32}ms`;
  }

  const winsCount = item.relatedCategories
    ? item.relatedCategories.filter((rc) => rc.winner).length
    : 0;
  const nomsCount = item.relatedCategories ? item.relatedCategories.length : 0;

  const isPersonCard = !isPersonSearch && isPersonCategory(categoryName);
  const isStudioCard = !isPersonSearch && isStudioCategory(categoryName);
  const primaryPerson = isPersonCard ? splitPeopleNames(item.people)[0] || item.title || "" : "";
  const fullPageTarget = isPersonCard ? primaryPerson : item.workTitle || "";
  const fullPageNoun = isStudioCard
    ? "studio"
    : isPersonCard
      ? "person"
      : isGameMode()
        ? "game"
        : isEmmyMode()
          ? "show"
          : "movie";
  const fullPageLinkHtml = fullPageTarget
    ? `<button type="button" class="view-full-link" data-action="${isPersonCard ? "full-person" : "full-movie"}" data-target="${escapeHtml(fullPageTarget)}">View ${fullPageNoun}'s full page</button>`
    : "";

  const renderPersonChip = (person) => {
    const pPhoto = personPhotosMap.get(person) || "";
    const isLogo = pPhoto && companyLogosSet.has(person);
    const avatarHtml = pPhoto
      ? `<img class="person-chip-avatar${isLogo ? " logo" : ""}" src="${escapeHtml(getMediaUrl(pPhoto, "w92", isLogo))}" alt="" loading="lazy" decoding="async" onerror="this.remove()" />`
      : "";
    return `<button type="button" class="person-chip${pPhoto ? " has-avatar" : ""}" data-action="person" data-person="${escapeHtml(person)}">${avatarHtml}<span>${escapeHtml(person)}</span></button>`;
  };

  const categoriesHtml =
    item.relatedCategories && item.relatedCategories.length
      ? `
        <div class="detail-group">
          <div class="detail-label-row">
            <span class="detail-label">Winner: ${winsCount} &nbsp;•&nbsp; Nominated: ${nomsCount}</span>
            ${fullPageLinkHtml}
          </div>
          <div class="related-cat-list">
            ${item.relatedCategories
              .map((rc) => {
                const catPeople = showChipsForCategory(rc.category)
                  ? splitPeopleNames(rc.people)
                  : [];
                return `
                  <div
                    class="related-cat-box${rc.winner ? " winner" : ""}"
                    role="button"
                    tabindex="0"
                    data-action="category"
                    data-ceremony-id="${escapeHtml(item.ceremonyId || "")}"
                    data-category="${escapeHtml(rc.category)}"
                    data-winner="${rc.winner ? "1" : "0"}"
                  >
                    <span class="related-cat-btn">${rc.winner ? "★ " : ""}${escapeHtml(rc.category)}</span>
                    ${
                      catPeople.length
                        ? `<div class="related-people-chips">
                            ${catPeople
                              .map((person) => renderPersonChip(person))
                              .join("")}
                          </div>`
                        : ""
                    }
                  </div>
                `;
              })
              .join("")}
          </div>
        </div>
      `
      : showChipsForCategory(categoryName) && splitPeopleNames(item.people).length
        ? `
          <div class="detail-group">
            <div class="related-people-chips">
              ${splitPeopleNames(item.people)
                .map((person) => renderPersonChip(person))
                .join("")}
            </div>
          </div>
        `
        : "";

  const songTitle = isSongCategory(categoryName) && item.notes?.length ? item.notes[0] : "";
  const characterName =
    !songTitle && isActingCategory(categoryName) && item.notes?.length ? item.notes[0] : "";
  const remainingNotes = songTitle || characterName ? item.notes.slice(1) : item.notes || [];

  const notesHtml =
    remainingNotes.length
      ? `<div class="detail-group">${remainingNotes.map((n) => `<div>${escapeHtml(n)}</div>`).join("")}</div>`
      : "";

  const creativePeople =
    !isPersonCategory(categoryName) && showChipsForCategory(categoryName)
      ? splitPeopleNames(item.people).join(", ")
      : "";

  const cardTitle = isPersonSearch ? item.workTitle || item.title : item.title;
  let cardSub = "";
  if (creditRole) {
    cardSub = creditRole;
  } else if (isPersonSearch) {
    cardSub = songTitle || (characterName ? `as ${characterName}` : "");
  } else if (songTitle && creativePeople) {
    cardSub = `${songTitle} • ${creativePeople}`;
  } else if (songTitle) {
    cardSub = songTitle;
  } else if (creativePeople) {
    cardSub = creativePeople;
  } else if (characterName && item.subtitle) {
    cardSub = `${item.subtitle} • as ${characterName}`;
  } else {
    cardSub = item.subtitle || characterName;
  }

  const badgeHtml = `<span class="badge${item.winner ? " winner" : ""}">${item.winner ? "Winner" : "Nominee"}</span>`;
  const personPhotoPath = isPersonCard && primaryPerson ? personPhotosMap.get(primaryPerson) || "" : "";
  const moviePosterPath = item.workTitle ? filmPostersMap.get(item.workTitle) || "" : "";
  const thumbPath = personPhotoPath || moviePosterPath;
  const thumbIsPerson = Boolean(personPhotoPath);
  const thumbSize = thumbIsPerson ? "w185" : "w92";
  const thumbTitle = thumbIsPerson ? primaryPerson : item.workTitle;
  const thumbIsLogo = thumbIsPerson && (companyLogosSet.has(primaryPerson) || isStudioCard);
  const phCls = `card-poster-placeholder${isNested ? " nested" : ""}${thumbIsPerson ? " person" : ""}${thumbIsLogo ? " logo" : ""}`;
  const posterHtml = thumbPath
    ? `<img class="card-poster${isNested ? " nested" : ""}${thumbIsPerson ? " person" : ""}${thumbIsLogo ? " logo" : ""}" src="${escapeHtml(getMediaUrl(thumbPath, thumbSize, thumbIsLogo))}" alt="${escapeHtml(thumbTitle)} ${thumbIsLogo ? "logo" : thumbIsPerson ? "photo" : "poster"}" data-action="poster" data-poster-path="${escapeHtml(thumbPath)}" data-poster-title="${escapeHtml(thumbTitle)}" data-poster-logo="${thumbIsLogo ? "1" : "0"}" loading="lazy" decoding="async" onerror="var s=document.createElement('span');s.className='${phCls}';s.setAttribute('aria-hidden','true');this.replaceWith(s);" />`
    : `<span class="${phCls}" aria-hidden="true"></span>`;

  card.innerHTML = `
    ${
      isNested
        ? ""
        : `<div class="card-eyebrow">
            <button
              type="button"
              class="card-year"
              data-action="category"
              data-ceremony-id="${escapeHtml(item.ceremonyId || "")}"
              data-category="${escapeHtml(categoryName)}"
              data-winner="${item.winner ? "1" : "0"}"
            >${escapeHtml(item.ceremonyLabel || "")}</button>
            ${badgeHtml}
          </div>`
    }
    <div class="card-top">
      <div class="card-top-main">
        ${posterHtml}
        <div>
          <h3 class="card-title">${escapeHtml(cardTitle)}</h3>
          ${cardSub ? `<p class="card-sub">${escapeHtml(cardSub)}</p>` : ""}
        </div>
      </div>
      ${isNested ? badgeHtml : ""}
    </div>
    <div class="card-details">
      <div class="card-details-inner">
        <div class="card-details-content">
          ${categoriesHtml}
          ${notesHtml}
        </div>
      </div>
    </div>
  `;

  const toggleCard = () => {
    const willExpand = state.expandedId !== expandKey;
    for (const openCard of els.stage.querySelectorAll(".nominee-card.expanded")) {
      openCard.classList.remove("expanded");
    }
    state.expandedId = willExpand ? expandKey : null;
    if (willExpand) {
      card.classList.add("expanded");
    }
  };

  card.addEventListener("click", (e) => {
    const chip = e.target.closest("[data-action]");
    if (chip) {
      e.stopPropagation();
      if (chip.dataset.action === "poster") {
        openPosterLightbox(
          chip,
          chip.dataset.posterPath || "",
          chip.dataset.posterTitle || "",
          chip.dataset.posterLogo === "1"
        );
        return;
      }
      if (chip.dataset.action === "full-person") {
        pushNavHistory();
        const pName = chip.dataset.target || "";
        applySearch(pName, { switchToAll: true, personName: pName, searchMode: "person" });
        window.scrollTo({ top: 0, behavior: "smooth" });
        return;
      }
      if (chip.dataset.action === "full-movie") {
        pushNavHistory();
        const mTitle = chip.dataset.target || "";
        applySearch(mTitle, { switchToAll: true, searchMode: "movie" });
        window.scrollTo({ top: 0, behavior: "smooth" });
        return;
      }
      if (chip.dataset.action === "person") {
        pushNavHistory();
        const pName = chip.dataset.person || "";
        applySearch(pName, { switchToAll: true, personName: pName });
        window.scrollTo({ top: 0, behavior: "smooth" });
      } else if (chip.dataset.action === "category") {
        pushNavHistory();
        const targetCat = chip.dataset.category || ALL_CATEGORIES;
        const targetCeremonyId = chip.dataset.ceremonyId || "";
        state.searchQuery = "";
        state.activePersonSearch = "";
        els.searchInput.value = "";
        updateSearchClearButton();
        setWinnersOnly(false);
        state.selectedCategory = targetCat;
        state.expandedId = null;
        state.renderLimit = 120;
        if (targetCeremonyId && targetCeremonyId !== state.selectedCeremonyId) {
          selectCeremony(targetCeremonyId);
        } else {
          renderFiltersSummary();
          renderCategoryRail();
          renderStage();
        }
        window.scrollTo({ top: 0, behavior: "smooth" });
      }
      return;
    }
    if (isNested) {
      e.stopPropagation();
    }
    toggleCard();
  });

  card.addEventListener("keydown", (e) => {
    if (e.target === card && (e.key === "Enter" || e.key === " ")) {
      e.preventDefault();
      if (isNested) e.stopPropagation();
      toggleCard();
    }
  });

  return card;
}

function getCategoryDescription(categoryName) {
  const bucket = isGameMode()
    ? categoryDescriptions.gameawards
    : isEmmyMode()
      ? categoryDescriptions.emmys
      : categoryDescriptions.oscars;
  return (bucket && bucket[categoryName]) || "";
}

function createCategoryHeadingEl(categoryName) {
  const wrap = document.createElement("div");
  wrap.className = "category-heading-wrap";
  const heading = document.createElement("h2");
  heading.className = "category-heading";
  const label = document.createElement("span");
  label.textContent = categoryName;
  heading.appendChild(label);

  const desc = getCategoryDescription(categoryName);
  if (desc) {
    const infoBtn = document.createElement("button");
    infoBtn.type = "button";
    infoBtn.className = "cat-info-btn";
    infoBtn.setAttribute("aria-label", `About ${categoryName}`);
    infoBtn.setAttribute("aria-expanded", "false");
    infoBtn.textContent = "i";

    const descBox = document.createElement("div");
    descBox.className = "cat-desc-box";
    descBox.hidden = true;
    descBox.textContent = desc;

    infoBtn.addEventListener("click", (e) => {
      e.stopPropagation();
      const willOpen = descBox.hidden;
      descBox.hidden = !willOpen;
      infoBtn.setAttribute("aria-expanded", String(willOpen));
    });

    heading.appendChild(infoBtn);
    wrap.appendChild(heading);
    wrap.appendChild(descBox);
  } else {
    wrap.appendChild(heading);
  }
  return wrap;
}

  const nestNomineesInWinners = !query && !state.winnersOnly;
  let cardIndex = 0;
  const hasOuterSections = isPersonSearch && groups.length > 0 && creditedFilms.length > 0;
  let personalContainer = els.stage;

  if (hasOuterSections) {
    const personalSection = document.createElement("section");
    personalSection.className = "results-section has-banner";
    const personalBanner = document.createElement("div");
    personalBanner.className = "section-banner personal";
    const personalCount = groups.reduce((s, g) => s + g.entries.length, 0);
    personalBanner.innerHTML = `<span>★ Personal Nominations</span><span class="section-banner-count">${personalCount}</span>`;
    personalSection.appendChild(personalBanner);
    els.stage.appendChild(personalSection);
    personalContainer = personalSection;
  }

  if (state.selectedCategory !== ALL_CATEGORIES && state.selectedCategory && !query) {
    const singleDesc = getCategoryDescription(state.selectedCategory);
    if (singleDesc) {
      personalContainer.appendChild(createCategoryHeadingEl(state.selectedCategory));
    }
  }

  for (const group of groups) {
    if (cardIndex >= state.renderLimit) break;

    const catBlock = document.createElement("div");
    catBlock.className = "category-block";
    if (state.selectedCategory === ALL_CATEGORIES) {
      catBlock.appendChild(createCategoryHeadingEl(group.category));
    }

    if (nestNomineesInWinners) {
      const winners = group.entries.filter((e) => e.winner);
      const nomineesByCeremony = new Map();
      for (const item of group.entries) {
        if (item.winner) continue;
        const key = item.ceremonyId || item.ceremonyLabel || "";
        if (!nomineesByCeremony.has(key)) nomineesByCeremony.set(key, []);
        nomineesByCeremony.get(key).push(item);
      }

      const attachedCeremonies = new Set();
      for (const winnerItem of winners) {
        if (cardIndex >= state.renderLimit) break;
        const card = createCardElement(winnerItem, group.category, {
          isPersonSearch: false,
          delayIndex: cardIndex,
        });
        cardIndex += 1;

        const key = winnerItem.ceremonyId || winnerItem.ceremonyLabel || "";
        const yearNominees = nomineesByCeremony.get(key);
        if (yearNominees && yearNominees.length && !attachedCeremonies.has(key)) {
          attachedCeremonies.add(key);
          const nomSection = document.createElement("div");
          nomSection.className = "nominees-section";
          nomSection.innerHTML = `<div class="nominees-section-header">Nominees (${yearNominees.length})</div>`;
          const nomList = document.createElement("div");
          nomList.className = "nominees-section-list";
          for (const nom of yearNominees) {
            nomList.appendChild(
              createCardElement(nom, group.category, {
                isPersonSearch: false,
                isNested: true,
              })
            );
          }
          nomSection.appendChild(nomList);
          card.appendChild(nomSection);
        }

        catBlock.appendChild(card);
      }
      personalContainer.appendChild(catBlock);
      continue;
    }

    for (const item of group.entries) {
      if (cardIndex >= state.renderLimit) break;
      const card = createCardElement(item, group.category, {
        isPersonSearch,
        delayIndex: cardIndex,
      });
      cardIndex += 1;
      catBlock.appendChild(card);
    }
    personalContainer.appendChild(catBlock);
  }

  if (isPersonSearch && creditedFilms.length > 0 && cardIndex < state.renderLimit) {
    const creditSection = document.createElement("section");
    creditSection.className = "results-section has-banner";
    const creditBanner = document.createElement("div");
    creditBanner.className = "section-banner credited";
    const creditedLabel = isGameMode()
      ? "◆ Credited Games"
      : isEmmyMode()
        ? "✦ Credited Shows"
        : "◆ Credited Films";
    creditBanner.innerHTML = `<span>${creditedLabel}</span><span class="section-banner-count">${creditedFilms.length}</span>`;
    creditSection.appendChild(creditBanner);

    for (const cf of creditedFilms) {
      if (cardIndex >= state.renderLimit) break;
      const card = createCardElement(cf.item, cf.category, {
        isPersonSearch: true,
        creditRole: cf.creditRole || "Credited",
        delayIndex: cardIndex,
      });
      cardIndex += 1;
      creditSection.appendChild(card);
    }
    els.stage.appendChild(creditSection);
  }

  syncStickyOffsets();
  syncUrlHash();

  const topLevelCount = nestNomineesInWinners
    ? groups.reduce((sum, g) => sum + g.entries.filter((e) => e.winner).length, 0)
    : combinedCount;

  if (topLevelCount > state.renderLimit) {
    const moreBtn = document.createElement("button");
    moreBtn.type = "button";
    moreBtn.className = "show-more-btn";
    const remaining = topLevelCount - state.renderLimit;
    moreBtn.textContent = `Show ${Math.min(120, remaining)} more (${remaining} remaining)`;
    moreBtn.addEventListener("click", () => {
      state.renderLimit += 120;
      renderStage();
    });
    els.stage.appendChild(moreBtn);
  }
}

function updateBackButton() {
  els.backBtn.hidden = navHistory.length === 0;
}

function pushNavHistory() {
  navHistory.push({
    show: state.show,
    selectedDecade: state.selectedDecade,
    selectedCeremonyId: state.selectedCeremonyId,
    selectedCategory: state.selectedCategory,
    yearMin: state.yearMin,
    yearMax: state.yearMax,
    sliderFiltering: state.sliderFiltering,
    filtersCollapsed: state.filtersCollapsed,
    winnersOnly: state.winnersOnly,
    searchQuery: state.searchQuery,
    searchMode: state.searchMode,
    activePersonSearch: state.activePersonSearch,
    expandedId: state.expandedId,
    renderLimit: state.renderLimit,
    scrollY: window.scrollY,
  });
  updateBackButton();
  try {
    window.history.pushState({ popExplorer: true, kind: "nav" }, "");
  } catch {
    // Ignore history errors in restricted contexts
  }
}

async function goBack() {
  const prev = navHistory.pop();
  updateBackButton();
  if (!prev) return;

  if (prev.show && prev.show !== state.show) {
    state.show = prev.show;
    resultsCache.clear();
    updateBrandSwitchUI();
    applyActiveDatasetCeremonies();
  }

  const ceremonyChanged =
    prev.show !== state.show ||
    prev.selectedCeremonyId !== state.selectedCeremonyId ||
    prev.selectedDecade !== state.selectedDecade ||
    prev.yearMin !== state.yearMin ||
    prev.yearMax !== state.yearMax ||
    !state.currentResults.length;

  state.selectedDecade = prev.selectedDecade;
  state.selectedCeremonyId = prev.selectedCeremonyId;
  state.selectedCategory = prev.selectedCategory;
  state.yearMin = prev.yearMin ?? state.minBound;
  state.yearMax = prev.yearMax ?? state.maxBound;
  state.sliderFiltering = Boolean(prev.sliderFiltering);
  setWinnersOnly(prev.winnersOnly);
  state.searchQuery = prev.searchQuery;
  state.searchMode = prev.searchMode || "";
  state.activePersonSearch = prev.activePersonSearch;
  state.expandedId = prev.expandedId;
  state.renderLimit = prev.renderLimit;

  els.searchInput.value = prev.searchQuery;
  updateSearchClearButton();
  hideSearchDropdown();
  setFiltersCollapsed(Boolean(prev.filtersCollapsed));

  if (ceremonyChanged) {
    if (prev.selectedCeremonyId === ALL_DECADE_ID) {
      const targetCeremonies = getCeremoniesForSelection();
      const resultsList = await Promise.all(targetCeremonies.map((c) => getCeremonyResults(c)));
      state.currentResults = mergeDecadeResults(targetCeremonies, resultsList);
    } else {
      const ceremony = state.ceremonies.find((c) => c.id === prev.selectedCeremonyId);
      if (ceremony) {
        state.currentResults = await getCeremonyResults(ceremony);
      }
    }
  }

  render();
  requestAnimationFrame(() => {
    window.scrollTo({ top: prev.scrollY || 0, behavior: "smooth" });
  });
}

function updateSearchClearButton() {
  const hasText = els.searchInput.value.trim().length > 0 || state.searchQuery.trim().length > 0;
  els.searchClearBtn.hidden = !hasText;
}

function applySearch(query, { switchToAll = false, personName = "", searchMode = "" } = {}) {
  state.searchQuery = query;
  state.searchMode = searchMode;
  state.activePersonSearch = personName;
  state.renderLimit = 120;
  els.searchInput.value = query;
  updateSearchClearButton();

  if (switchToAll && query.trim().length > 0) {
    setWinnersOnly(false);
    state.yearMin = state.minBound;
    state.yearMax = state.maxBound;
    state.selectedDecade = ALL_DECADES;
    state.selectedCategory = ALL_CATEGORIES;
    state.expandedId = null;
    setFiltersCollapsed(true);
    if (state.selectedCeremonyId !== ALL_DECADE_ID) {
      selectCeremony(ALL_DECADE_ID);
      return;
    }
  } else {
    if (query.trim().length > 0) {
      setFiltersCollapsed(true);
    }
    if (state.selectedDecade === ALL_DECADES) {
      ensureValidCategory();
    }
  }

  renderFiltersSummary();
  renderCategoryRail();
  renderStage();
}

function renderFiltersSummary() {
  if (isTierZooMode()) return;
  const ceremonyText = state.sliderFiltering
    ? `${state.yearMin} – ${state.yearMax}`
    : state.selectedCeremonyId === ALL_DECADE_ID
      ? state.selectedDecade === ALL_DECADES
        ? "All Decades"
        : `All ${state.selectedDecade}`
      : state.ceremonies.find((c) => c.id === state.selectedCeremonyId)?.label || state.selectedDecade;
  const catText = state.selectedCategory || "No Category";
  const summary = `${ceremonyText} • ${catText}`;
  if (isTierZooMode() || isSchaffrillasMode()) return;
  els.filtersSummary.textContent = summary;
  updateClearSelectionsButtons();
}

function updateClearSelectionsButtons() {
  const hasSearch = state.searchQuery.trim().length > 0;
  const fullRange =
    state.yearMin === state.minBound &&
    state.yearMax === state.maxBound &&
    state.selectedDecade === ALL_DECADES;
  const isCleared = hasSearch
    ? fullRange && state.selectedCategory === ALL_CATEGORIES
    : fullRange && state.selectedCategory === null;

  for (const clearBtn of document.querySelectorAll("[data-clear-selections]")) {
    clearBtn.hidden = isCleared;
  }
}

function setFiltersCollapsed(collapsed) {
  state.filtersCollapsed = collapsed;
  const isOpen = !collapsed;
  els.filtersPanel.classList.toggle("open", isOpen);
  els.filtersPanel.setAttribute("aria-hidden", String(collapsed));
  els.dockBackdrop.hidden = collapsed;
  els.filtersToggle.setAttribute("aria-expanded", String(isOpen));
  els.filtersToggle.classList.toggle("is-open", isOpen);
  renderFiltersSummary();
}

els.drawerCloseBtn.addEventListener("click", () => setFiltersCollapsed(true));

els.dockBackdrop.addEventListener("click", (e) => {
  e.preventDefault();
  e.stopPropagation();
  setFiltersCollapsed(true);
});

function toggleFiltersPanel() {
  setFiltersCollapsed(!state.filtersCollapsed);
}

function render() {
  renderYearRange();
  renderFiltersSummary();
  renderDecadeRail();
  renderCeremonyRail();
  renderCategoryRail();
  renderStage();
}

function handleYearRangeInput(source) {
  let minVal = Number(els.yearMinInput.value);
  let maxVal = Number(els.yearMaxInput.value);
  if (minVal > maxVal) {
    if (source === "min") {
      minVal = maxVal;
      els.yearMinInput.value = String(minVal);
    } else {
      maxVal = minVal;
      els.yearMaxInput.value = String(maxVal);
    }
  }
  state.yearMin = minVal;
  state.yearMax = maxVal;

  // Check if slider matches full range, a single ceremony, or an exact decade
  if (minVal === state.minBound && maxVal === state.maxBound) {
    state.sliderFiltering = false;
    state.selectedDecade = ALL_DECADES;
    renderYearRange();
    selectCeremony(ALL_DECADE_ID);
    return;
  }

  if (minVal === maxVal) {
    const exactCer = state.ceremonies.find((c) => c.year === minVal);
    if (exactCer) {
      state.sliderFiltering = false;
      state.selectedDecade = getDecade(exactCer.year);
      renderYearRange();
      selectCeremony(exactCer.id);
      return;
    }
  }

  if (!isGameMode()) {
    const allDecades = [...new Set(state.ceremonies.map((c) => getDecade(c.year)))];
    for (const dec of allDecades) {
      const decYears = state.ceremonies.filter((c) => getDecade(c.year) === dec).map((c) => c.year);
      if (decYears.length && minVal === Math.min(...decYears) && maxVal === Math.max(...decYears)) {
        state.sliderFiltering = false;
        state.selectedDecade = dec;
        renderYearRange();
        selectCeremony(ALL_DECADE_ID);
        return;
      }
    }
  }

  state.sliderFiltering = true;
  state.selectedDecade = CUSTOM_OPT;
  renderYearRange();
  selectCeremony(ALL_DECADE_ID);
}

function clearSelections() {
  if (isTierZooMode()) {
    tierZoo.clearFilters();
    return;
  }
  if (isSchaffrillasMode()) {
    schaffrillas.clearFilters();
    return;
  }
  if (isTierListMode()) {
    tierList.clearFilters();
    return;
  }
  state.sliderFiltering = false;
  state.yearMin = state.minBound;
  state.yearMax = state.maxBound;
  state.selectedDecade = ALL_DECADES;
  state.expandedId = null;
  state.renderLimit = 120;

  if (state.searchQuery.trim().length > 0) {
    state.selectedCategory = ALL_CATEGORIES;
  } else {
    state.selectedCategory = null;
  }

  selectCeremony(ALL_DECADE_ID);
}

for (const clearBtn of document.querySelectorAll("[data-clear-selections]")) {
  clearBtn.addEventListener("click", (e) => {
    e.stopPropagation();
    clearSelections();
  });
}

els.filtersToggle.addEventListener("click", toggleFiltersPanel);

els.yearMinInput.addEventListener("input", () => handleYearRangeInput("min"));
els.yearMaxInput.addEventListener("input", () => handleYearRangeInput("max"));

els.rangeSliderWrap.addEventListener("pointerdown", (e) => {
  if (e.target === els.yearMinInput || e.target === els.yearMaxInput) return;
  const rect = els.rangeSliderWrap.getBoundingClientRect();
  if (!rect.width) return;
  const ratio = Math.max(0, Math.min(1, (e.clientX - rect.left) / rect.width));
  const tappedYear = Math.round(state.minBound + ratio * (state.maxBound - state.minBound));

  if (tappedYear <= state.yearMin) {
    els.yearMinInput.value = String(tappedYear);
    handleYearRangeInput("min");
  } else if (tappedYear >= state.yearMax) {
    els.yearMaxInput.value = String(tappedYear);
    handleYearRangeInput("max");
  } else {
    const distMin = Math.abs(tappedYear - state.yearMin);
    const distMax = Math.abs(state.yearMax - tappedYear);
    if (distMin <= distMax) {
      els.yearMinInput.value = String(tappedYear);
      handleYearRangeInput("min");
    } else {
      els.yearMaxInput.value = String(tappedYear);
      handleYearRangeInput("max");
    }
  }
});

function buildSearchIndex() {
  const peopleSet = new Set();
  const networkSet = new Set();
  const movieSet = new Set();
  franchiseToMovies = new Map();
  movieToFranchise = new Map();

  for (const c of state.ceremonies) {
    for (const g of c.results || []) {
      for (const e of g.entries || []) {
        if (e.network) networkSet.add(String(e.network).trim());
        if (e.workTitle) {
          movieSet.add(e.workTitle);
          const st = e.searchText || "";
          const searchBefore = Math.max(0, st.length - e.workTitle.length - 12);
          const idx = st.lastIndexOf(e.workTitle, searchBefore);
          const tail = idx >= 0 ? st.slice(idx + e.workTitle.length).trim() : "";
          if (/\s+Collection$/i.test(tail)) {
            const franchiseName = tail.replace(/\s+Collection$/i, "").trim();
            if (franchiseName) {
              if (!franchiseToMovies.has(franchiseName)) {
                franchiseToMovies.set(franchiseName, new Set());
              }
              franchiseToMovies.get(franchiseName).add(e.workTitle);
              if (!movieToFranchise.has(e.workTitle)) {
                movieToFranchise.set(e.workTitle, franchiseName);
              }
            }
          }
        }
        for (const p of splitPeopleNames(e.people)) {
          peopleSet.add(p);
        }
      }
    }
  }
  for (const credits of filmCreditsMap.values()) {
    for (const cr of credits) {
      if (cr.name) peopleSet.add(cr.name);
    }
  }
  searchIndexNetworks = [...networkSet].sort((a, b) => a.localeCompare(b));
  searchIndexPeople = [...peopleSet]
    .filter((n) => !isEmmyMode() || !networkSet.has(n))
    .sort((a, b) => a.localeCompare(b));
  searchIndexMovies = [...movieSet].sort((a, b) => a.localeCompare(b));
  searchIndexFranchises = [...franchiseToMovies.keys()].sort((a, b) => a.localeCompare(b));
}

function updateSearchSwitchButton(query) {
  if (!query) {
    els.searchSwitchBtn.hidden = true;
    els.searchSwitchBtn.textContent = "";
    return;
  }

  if (state.searchMode === "movie") {
    const matchedFranchise =
      movieToFranchise.get(state.searchQuery) ||
      searchIndexFranchises.find((f) => f.toLowerCase() === query);
    if (matchedFranchise) {
      els.searchSwitchBtn.textContent = `View "${matchedFranchise} (Franchise)" instead`;
      els.searchSwitchBtn.dataset.switchMode = "franchise";
      els.searchSwitchBtn.dataset.switchVal = matchedFranchise;
      els.searchSwitchBtn.hidden = false;
      return;
    }
  } else if (state.searchMode === "franchise") {
    const exactMovie = searchIndexMovies.find((m) => m.toLowerCase() === query);
    if (exactMovie) {
      els.searchSwitchBtn.textContent = `View "${exactMovie} (Movie)" instead`;
      els.searchSwitchBtn.dataset.switchMode = "movie";
      els.searchSwitchBtn.dataset.switchVal = exactMovie;
      els.searchSwitchBtn.hidden = false;
      return;
    }
  }

  els.searchSwitchBtn.hidden = true;
  els.searchSwitchBtn.textContent = "";
}

els.searchSwitchBtn.addEventListener("click", () => {
  const mode = els.searchSwitchBtn.dataset.switchMode;
  const val = els.searchSwitchBtn.dataset.switchVal || "";
  if (!mode || !val) return;
  pushNavHistory();
  applySearch(val, { switchToAll: true, searchMode: mode });
});

function hideSearchDropdown() {
  els.searchDropdown.hidden = true;
  els.searchDropdown.innerHTML = "";
}

function findTopMatches(list, q, limit = 6) {
  const starts = [];
  const contains = [];
  for (const item of list) {
    const low = item.toLowerCase();
    if (low.startsWith(q)) starts.push(item);
    else if (low.includes(q)) contains.push(item);
    if (starts.length >= limit) break;
  }
  return starts.concat(contains).slice(0, limit);
}

function renderSearchDropdown(raw) {
  const q = raw.trim().toLowerCase();
  if (q.length < 3) {
    hideSearchDropdown();
    return;
  }

  const peopleMatches = findTopMatches(searchIndexPeople, q, 6);
  const movieMatches = findTopMatches(searchIndexMovies, q, 6);
  const franchiseMatches = findTopMatches(searchIndexFranchises, q, 5);

  if (!peopleMatches.length && !movieMatches.length && !franchiseMatches.length) {
    hideSearchDropdown();
    return;
  }

  let html = "";
  if (isEmmyMode()) {
    const netMatches = findTopMatches(searchIndexNetworks, q, 5);
    if (movieMatches.length) {
      html += `<div class="dropdown-heading">Shows</div>`;
      html += movieMatches
        .map(
          (title) =>
            `<button type="button" class="dropdown-item" data-dd-type="movie" data-dd-val="${escapeHtml(title)}">${escapeHtml(title)}</button>`
        )
        .join("");
    }
    if (peopleMatches.length) {
      html += `<div class="dropdown-heading">People</div>`;
      html += peopleMatches
        .map(
          (name) =>
            `<button type="button" class="dropdown-item" data-dd-type="person" data-dd-val="${escapeHtml(name)}">${escapeHtml(name)}</button>`
        )
        .join("");
    }
    if (netMatches.length) {
      html += `<div class="dropdown-heading">Networks</div>`;
      html += netMatches
        .map(
          (name) =>
            `<button type="button" class="dropdown-item" data-dd-type="person" data-dd-val="${escapeHtml(name)}">${escapeHtml(name)}</button>`
        )
        .join("");
    }
  } else if (isTierZooMode()) {
    els.aboutTitle.textContent = "About TierZoo Explorer";
    els.aboutBody.innerHTML = `
      <p>
        Browse animal "builds" from the <strong>Tier Zoo Wiki</strong> as an RPG-style database—ranked from <strong>S+</strong> down to <strong>F</strong> with stats, classes, and habitats.
      </p>
      <h3>Features</h3>
      <ul>
        <li><strong>Color-coded Tier list:</strong> Results stay grouped under sticky <em>S+</em> through <em>F</em> tier banners as you scroll.</li>
        <li><strong>Filter by Tier, Class, or Server:</strong> Swap between habitats like <em>Ocean</em>, <em>Africa</em>, or <em>Rainforest</em>, or flip <strong>S-Tier Only</strong> right above the cards.</li>
        <li><strong>RPG Stat Bars:</strong> Tap any card to see <strong>INT, PWR, DEF, MBL, HP,</strong> and <strong>STL</strong> bars, taxonomy details, and a direct link to the wiki page.</li>
        <li><strong>Light &amp; Dark themes:</strong> Switch anytime from the menu, and share direct links to any filtered view.</li>
      </ul>
      <h3>Credits &amp; Sources</h3>
      <ul>
        <li><strong>Build data, stats &amp; images:</strong> <a href="https://tier-zoo.fandom.com/wiki/Tier_Zoo_Wiki" target="_blank" rel="noopener">Tier Zoo Fandom Wiki</a> (inspired by <a href="https://www.youtube.com/@TierZoo" target="_blank" rel="noopener">TierZoo</a> on YouTube).</li>
        <li><strong>Built with AI:</strong> Vibe-coded by <strong>ctrexler</strong> using <strong>Google Antigravity</strong>.</li>
      </ul>
    `;
  } else if (isGameMode()) {
    if (movieMatches.length) {
      html += `<div class="dropdown-heading">Games</div>`;
      html += movieMatches
        .map(
          (title) =>
            `<button type="button" class="dropdown-item" data-dd-type="movie" data-dd-val="${escapeHtml(title)}">${escapeHtml(title)}</button>`
        )
        .join("");
    }
    if (peopleMatches.length) {
      html += `<div class="dropdown-heading">Studios &amp; People</div>`;
      html += peopleMatches
        .map(
          (name) =>
            `<button type="button" class="dropdown-item" data-dd-type="person" data-dd-val="${escapeHtml(name)}">${escapeHtml(name)}</button>`
        )
        .join("");
    }
    if (franchiseMatches.length) {
      html += `<div class="dropdown-heading">Franchises</div>`;
      html += franchiseMatches
        .map(
          (name) =>
            `<button type="button" class="dropdown-item" data-dd-type="franchise" data-dd-val="${escapeHtml(name)}">${escapeHtml(name)} (Franchise)</button>`
        )
        .join("");
    }
  } else {
    if (peopleMatches.length) {
      html += `<div class="dropdown-heading">People</div>`;
      html += peopleMatches
        .map(
          (name) =>
            `<button type="button" class="dropdown-item" data-dd-type="person" data-dd-val="${escapeHtml(name)}">${escapeHtml(name)}</button>`
        )
        .join("");
    }
    if (movieMatches.length) {
      html += `<div class="dropdown-heading">Movies</div>`;
      html += movieMatches
        .map(
          (title) =>
            `<button type="button" class="dropdown-item" data-dd-type="movie" data-dd-val="${escapeHtml(title)}">${escapeHtml(title)}</button>`
        )
        .join("");
    }
    if (franchiseMatches.length) {
      html += `<div class="dropdown-heading">Franchises</div>`;
      html += franchiseMatches
        .map(
          (name) =>
            `<button type="button" class="dropdown-item" data-dd-type="franchise" data-dd-val="${escapeHtml(name)}">${escapeHtml(name)} (Franchise)</button>`
        )
        .join("");
    }
  }

  els.searchDropdown.innerHTML = html;
  els.searchDropdown.hidden = false;
}

els.searchDropdown.addEventListener("click", (e) => {
  const btn = e.target.closest("[data-dd-type]");
  if (!btn) return;
  const val = btn.dataset.ddVal || "";
  const type = btn.dataset.ddType;
  hideSearchDropdown();
  if (type === "person") {
    applySearch(val, { switchToAll: true, personName: val, searchMode: "person" });
  } else if (type === "franchise") {
    applySearch(val, { switchToAll: true, searchMode: "franchise" });
  } else {
    applySearch(val, { switchToAll: true, searchMode: "movie" });
  }
});

document.addEventListener("click", (e) => {
  if (!e.target.closest(".search-wrap")) {
    hideSearchDropdown();
  }
});

els.searchInput.addEventListener("input", () => {
  updateSearchClearButton();
  renderSearchDropdown(els.searchInput.value);
});

els.searchForm.addEventListener("submit", (e) => {
  e.preventDefault();
  hideSearchDropdown();
  const q = els.searchInput.value;
  applySearch(q, { switchToAll: q.trim().length > 0 });
});

els.searchClearBtn.addEventListener("click", () => {
  hideSearchDropdown();
  applySearch("");
});

let inTriviaMode = false;
const trivia = createTriviaController({
  container: els.triviaView,
  getCeremonies: () => state.ceremonies,
  getFilmCreditsMap: () => filmCreditsMap,
});

function applyTheme(theme) {
  const isLight = theme === "light";
  document.documentElement.setAttribute("data-theme", isLight ? "light" : "dark");
  const metaTheme = document.querySelector('meta[name="theme-color"]');
  if (metaTheme) {
    if (isGameMode()) {
      metaTheme.setAttribute("content", isLight ? "#eff4fb" : "#060913");
    } else if (isEmmyMode()) {
      metaTheme.setAttribute("content", isLight ? "#f1f8f5" : "#060e0b");
    } else if (isTierZooMode()) {
      metaTheme.setAttribute("content", isLight ? "#fbf6ec" : "#0f0d0a");
    } else {
      metaTheme.setAttribute("content", isLight ? "#f6f3ea" : "#0b0b10");
    }
  }
  if (els.menuThemeBtn) {
    els.menuThemeBtn.textContent = isLight ? "☾ Dark Theme" : "☀ Light Theme";
  }
  try {
    localStorage.setItem(THEME_KEY, isLight ? "light" : "dark");
  } catch {
    // Ignore storage errors
  }
}

applyTheme(localStorage.getItem(THEME_KEY) || "dark");

function closeHeaderMenu() {
  els.headerMenuDropdown.hidden = true;
  els.headerMenuBtn.setAttribute("aria-expanded", "false");
}

els.headerMenuBtn.addEventListener("click", (e) => {
  e.stopPropagation();
  const willOpen = els.headerMenuDropdown.hidden;
  els.headerMenuDropdown.hidden = !willOpen;
  els.headerMenuBtn.setAttribute("aria-expanded", String(willOpen));
});

document.addEventListener("click", (e) => {
  if (!e.target.closest(".header-menu-wrap")) {
    closeHeaderMenu();
  }
});

function setTriviaMode(enabled) {
  inTriviaMode = enabled;
  els.explorerControls.hidden = enabled;
  els.stage.hidden = enabled;
  els.filtersPanel.hidden = enabled;
  els.filtersToggle.hidden = enabled;
  if (enabled) els.dockBackdrop.hidden = true;
  els.triviaView.hidden = !enabled;
  els.menuTriviaBtn.textContent = enabled ? "← Back to Explorer" : "★ Oscar Trivia";
  if (enabled) {
    trivia.open();
    window.scrollTo({ top: 0, behavior: "smooth" });
  }
}

els.menuTriviaBtn.addEventListener("click", () => {
  closeHeaderMenu();
  setTriviaMode(!inTriviaMode);
});

els.menuThemeBtn.addEventListener("click", () => {
  const current = document.documentElement.getAttribute("data-theme") === "light" ? "light" : "dark";
  applyTheme(current === "light" ? "dark" : "light");
  closeHeaderMenu();
});

function renderAboutContent() {
  if (!els.aboutTitle || !els.aboutBody) return;
  if (isHomeMode()) {
    els.aboutTitle.textContent = "About PopExplorer";
    els.aboutBody.innerHTML = `
      <p>
        <strong>PopExplorer</strong> brings together the histories of the <strong>Oscars</strong>, <strong>The Game Awards</strong>, and the <strong>Primetime Emmys</strong> in one fast, mobile-friendly app.
      </p>
      <h3>Collections</h3>
      <ul>
        <li><strong>Oscar Explorer:</strong> 98 Academy Awards ceremonies (1929–2026), posters, headshots, credits, and Oscar Trivia.</li>
        <li><strong>Game Awards Explorer:</strong> The Game Awards (2014–2026) and Spike VGA/VGX (2003–2013), box art, studio &amp; esports logos, and performer headshots.</li>
        <li><strong>Emmy Explorer:</strong> 78 Primetime Emmy ceremonies (1949–2026), TV posters, actor headshots, credits, and network search.</li>
      </ul>
      <h3>Credits &amp; Sources</h3>
      <ul>
        <li><strong>Oscars data:</strong> <a href="https://awarddb.com" target="_blank" rel="noopener">AwardDB</a></li>
        <li><strong>Game Awards &amp; Emmys results:</strong> <a href="https://en.wikipedia.org/" target="_blank" rel="noopener">Wikipedia</a></li>
        <li><strong>Posters, headshots &amp; credits:</strong> <a href="https://www.themoviedb.org/" target="_blank" rel="noopener">TMDB</a>, <a href="https://www.igdb.com/" target="_blank" rel="noopener">IGDB</a>, and <a href="https://commons.wikimedia.org/" target="_blank" rel="noopener">Wikimedia Commons</a></li>
        <li><strong>Built with AI:</strong> Vibe-coded by <strong>ctrexler</strong> using <strong>Google Antigravity</strong>.</li>
      </ul>
    `;
  } else if (isEmmyMode()) {
    els.aboutTitle.textContent = "About Emmy Explorer";
    els.aboutBody.innerHTML = `
      <p>
        Explore nearly eight decades of <strong>Primetime Emmy Awards history (1949–2026)</strong> in a fast, mobile-friendly app.
      </p>
      <h3>Features</h3>
      <ul>
        <li><strong>78 Primetime ceremonies:</strong> Browse by decade, ceremony, category, or custom year range, with a quick <strong>Winners Only</strong> toggle right above the results.</li>
        <li><strong>Search with autocomplete:</strong> Look up TV shows, actors, creators, directors, writers, and networks (like HBO, FX, Apple TV+, Netflix, and NBC).</li>
        <li><strong>Show &amp; person pages:</strong> Jump straight to any full page, where <em>Personal Nominations</em> are separated from <em>Credited Shows</em>.</li>
        <li><strong>Posters, headshots &amp; zoom:</strong> TV series posters, actor headshots, and tap-to-zoom images over a blurred backdrop.</li>
        <li><strong>Interactive cards &amp; category guides:</strong> Expand cards for win/nomination counts, retrace your steps with <strong>Back</strong>, and tap the <strong>i</strong> icon next to a category to see what it honors.</li>
        <li><strong>Light &amp; Dark themes:</strong> Switch anytime from the menu, and install Pop Explorer to your home screen for offline use.</li>
      </ul>
      <h3>Credits &amp; Sources</h3>
      <ul>
        <li><strong>Awards results:</strong> <a href="https://en.wikipedia.org/wiki/Primetime_Emmy_Awards" target="_blank" rel="noopener">Wikipedia</a></li>
        <li><strong>TV posters, headshots &amp; credits:</strong> <a href="https://www.themoviedb.org/" target="_blank" rel="noopener">The Movie Database (TMDB)</a></li>
        <li><strong>Built with AI:</strong> Vibe-coded by <strong>ctrexler</strong> using <strong>Google Antigravity</strong>.</li>
      </ul>
    `;
  } else if (isTierZooMode()) {
    els.aboutTitle.textContent = "About TierZoo Explorer";
    els.aboutBody.innerHTML = `
      <p>
        Browse animal "builds" from the <strong>Tier Zoo Wiki</strong> as an RPG-style database—ranked from <strong>S+</strong> down to <strong>F</strong> with stats, classes, and habitats.
      </p>
      <h3>Features</h3>
      <ul>
        <li><strong>Color-coded Tier list:</strong> Results stay grouped under sticky <em>S+</em> through <em>F</em> tier banners as you scroll.</li>
        <li><strong>Filter by Tier, Class, or Server:</strong> Swap between habitats like <em>Ocean</em>, <em>Africa</em>, or <em>Rainforest</em>, or flip <strong>S-Tier Only</strong> right above the cards.</li>
        <li><strong>RPG Stat Bars:</strong> Tap any card to see <strong>INT, PWR, DEF, MBL, HP,</strong> and <strong>STL</strong> bars, taxonomy details, and a direct link to the wiki page.</li>
        <li><strong>Light &amp; Dark themes:</strong> Switch anytime from the menu, and share direct links to any filtered view.</li>
      </ul>
      <h3>Credits &amp; Sources</h3>
      <ul>
        <li><strong>Build data, stats &amp; images:</strong> <a href="https://tier-zoo.fandom.com/wiki/Tier_Zoo_Wiki" target="_blank" rel="noopener">Tier Zoo Fandom Wiki</a> (inspired by <a href="https://www.youtube.com/@TierZoo" target="_blank" rel="noopener">TierZoo</a> on YouTube).</li>
        <li><strong>Built with AI:</strong> Vibe-coded by <strong>ctrexler</strong> using <strong>Google Antigravity</strong>.</li>
      </ul>
    `;
  } else if (isGameMode()) {
    els.aboutTitle.textContent = "About Game Awards Explorer";
    els.aboutBody.innerHTML = `
      <p>
        Explore two decades of gaming awards—from <strong>The Game Awards (2014–2026)</strong> back through the <strong>Spike Video Game Awards / VGX (2003–2013)</strong>—all in a fast, mobile-friendly app.
      </p>
      <h3>Features</h3>
      <ul>
        <li><strong>Full history in one place:</strong> Switch between any ceremony or view them all at once, with a quick <strong>Winners Only</strong> toggle and a custom year slider.</li>
        <li><strong>Search with autocomplete:</strong> Look up games, franchises, studios, publishers, performers, and creators.</li>
        <li><strong>Game, studio &amp; person pages:</strong> Jump straight to any full page, where <em>Personal Nominations</em> are clearly separated from <em>Credited Games</em>.</li>
        <li><strong>Art, logos &amp; headshots:</strong> Features game cover art, developer/publisher and esports team logos, and performer headshots you can tap to zoom.</li>
        <li><strong>Interactive cards &amp; category guides:</strong> Expand cards to see win/nomination counts and jump across categories, use the <strong>Back</strong> button anytime, and tap the <strong>i</strong> icon next to a category for a quick explanation.</li>
        <li><strong>Light &amp; Dark themes:</strong> Switch anytime from the menu, and install the app right to your home screen for offline use.</li>
      </ul>
      <h3>Credits &amp; Sources</h3>
      <ul>
        <li><strong>Awards results:</strong> <a href="https://en.wikipedia.org/wiki/The_Game_Awards" target="_blank" rel="noopener">Wikipedia</a></li>
        <li><strong>Box art, studio logos, credits &amp; franchises:</strong> <a href="https://www.igdb.com/" target="_blank" rel="noopener">IGDB</a></li>
        <li><strong>Performer headshots:</strong> <a href="https://www.themoviedb.org/" target="_blank" rel="noopener">The Movie Database (TMDB)</a></li>
        <li><strong>Esports team logos &amp; creator photos:</strong> <a href="https://commons.wikimedia.org/" target="_blank" rel="noopener">Wikipedia / Wikimedia Commons</a></li>
        <li><strong>Built with AI:</strong> Vibe-coded by <strong>ctrexler</strong> using <strong>Google Antigravity</strong>.</li>
      </ul>
    `;
  } else {
    els.aboutTitle.textContent = "About Oscar Explorer";
    els.aboutBody.innerHTML = `
      <p>
        Explore nearly a century of <strong>Academy Awards history (1929–2026)</strong> in a fast, mobile-friendly app—plus jump into <strong>Oscar Trivia</strong> whenever you want to test what you know.
      </p>
      <h3>Features</h3>
      <ul>
        <li><strong>98 competitive ceremonies:</strong> Browse by decade, year, category, or custom year range, with a quick <strong>Winners Only</strong> toggle right above the results.</li>
        <li><strong>Search with autocomplete:</strong> Find movies, franchises, actors, directors, composers, and more—and switch easily between a single film and its full franchise.</li>
        <li><strong>Person &amp; movie pages:</strong> View full histories with <em>Personal Nominations</em> clearly separated from <em>Credited Films</em>.</li>
        <li><strong>Posters, headshots &amp; zoom:</strong> See movie posters, headshots on person cards and chips, and tap any image to zoom in over a blurred backdrop.</li>
        <li><strong>Interactive cards &amp; category guides:</strong> Expand cards for win/nomination counts, jump to related categories with <strong>Back</strong> history, and tap the <strong>i</strong> icon next to a category to see what it honors.</li>
        <li><strong>Oscar Trivia:</strong> Multiple game modes, era and category filters, Sudden Death, and saved streaks right from the menu.</li>
        <li><strong>Light &amp; Dark themes:</strong> Switch anytime from the menu, and install the app to your home screen for offline use.</li>
      </ul>
      <h3>Credits &amp; Sources</h3>
      <ul>
        <li><strong>Oscars data:</strong> <a href="https://awarddb.com" target="_blank" rel="noopener">AwardDB</a></li>
        <li><strong>Posters, headshots, credits &amp; franchises:</strong> <a href="https://www.themoviedb.org/" target="_blank" rel="noopener">The Movie Database (TMDB)</a></li>
        <li><strong>Built with AI:</strong> Vibe-coded by <strong>ctrexler</strong> using <strong>Google Antigravity</strong>.</li>
      </ul>
    `;
  }
}

els.menuAboutBtn.addEventListener("click", () => {
  closeHeaderMenu();
  renderAboutContent();
  els.aboutDialog.showModal();
});

els.aboutCloseBtn.addEventListener("click", () => {
  els.aboutDialog.close();
});

els.aboutDialog.addEventListener("click", (e) => {
  if (e.target === els.aboutDialog) {
    els.aboutDialog.close();
  }
});

function resetToDefault({ keepHistory = false } = {}) {
  if (isTierZooMode()) {
    tierZoo.reset();
    window.scrollTo({ top: 0, behavior: "smooth" });
    return Promise.resolve();
  }
  if (isSchaffrillasMode()) {
    schaffrillas.reset();
    window.scrollTo({ top: 0, behavior: "smooth" });
    return Promise.resolve();
  }
  if (inTriviaMode) {
    setTriviaMode(false);
  }
  const latest = state.ceremonies[0];
  if (!latest) return Promise.resolve();

  if (!keepHistory) {
    navHistory.length = 0;
    updateBackButton();
  }
  if (els.searchInput) {
    if (isGameMode()) {
      els.searchInput.placeholder = "Search game, studio, or person…";
    } else if (isEmmyMode()) {
      els.searchInput.placeholder = "Search show, person, or network…";
    } else {
      els.searchInput.placeholder = "Search film or person…";
    }
  }

  state.searchQuery = "";
  state.searchMode = "";
  state.activePersonSearch = "";
  els.searchInput.value = "";
  updateSearchClearButton();

  setWinnersOnly(false);

  state.selectedCategory = ALL_CATEGORIES;
  state.expandedId = null;
  state.renderLimit = 120;
  state.sliderFiltering = false;
  state.yearMin = state.minBound;
  state.yearMax = state.maxBound;
  state.selectedDecade = getDecade(latest.year);

  const p = selectCeremony(latest.id);
  window.scrollTo({ top: 0, behavior: "smooth" });
  return p;
}

els.brandResetBtn.addEventListener("click", resetToDefault);
els.backBtn.addEventListener("click", () => {
  if (isSchaffrillasMode() && schaffrillas.hasBackHistory()) {
    schaffrillas.goBack();
    return;
  }
  if (isTierZooMode() && tierZoo.hasBackHistory()) {
    tierZoo.goBack();
    return;
  }
  if (navHistory.length > 0) {
    window.history.back();
  } else {
    goBack();
  }
});

if (els.shareBtn) {
  let shareTimer = null;
  els.shareBtn.addEventListener("click", async () => {
    if (isTierListMode()) {
      tierList.triggerShareImage();
      return;
    }
    syncUrlHash();
    const url = window.location.href;
    const title = els.brandTitle ? els.brandTitle.textContent : "PopExplorer";
    if (navigator.share && /android|iphone|ipad|ipod/i.test(navigator.userAgent)) {
      try {
        await navigator.share({ title, url });
        return;
      } catch {
        // Fall through to clipboard copy if dismissed or unsupported
      }
    }
    try {
      await navigator.clipboard.writeText(url);
    } catch {
      const ta = document.createElement("textarea");
      ta.value = url;
      ta.style.position = "fixed";
      ta.style.opacity = "0";
      document.body.appendChild(ta);
      ta.select();
      document.execCommand("copy");
      ta.remove();
    }
    els.shareBtn.classList.add("copied");
    els.shareBtn.textContent = "✓ Copied";
    window.clearTimeout(shareTimer);
    shareTimer = window.setTimeout(() => {
      els.shareBtn.classList.remove("copied");
      els.shareBtn.textContent = "↗ Share";
    }, 1600);
  });
}

let activePosterRect = null;

function openPosterLightbox(thumbEl, posterPath, title, isLogo = false) {
  if (!posterPath || !els.posterLightbox || !els.posterLightboxImg) return;
  const lb = els.posterLightbox;
  const img = els.posterLightboxImg;
  const caption = els.posterLightboxCaption;

  activePosterRect = thumbEl.getBoundingClientRect();
  img.src = getMediaUrl(posterPath, "w500", isLogo);
  img.onerror = () => {
    img.onerror = null;
    img.src = getMediaUrl(posterPath, "w92", isLogo);
  };
  img.style.background = isLogo ? "#ffffff" : "";
  img.style.padding = isLogo ? "16px" : "";
  img.alt = title ? `${title} ${isLogo ? "logo" : "poster"}` : "Movie poster";
  caption.textContent = title || "";

  lb.hidden = false;
  lb.classList.remove("open");

  const finalRect = img.getBoundingClientRect();
  const dx = activePosterRect.left + activePosterRect.width / 2 - (finalRect.left + finalRect.width / 2);
  const dy = activePosterRect.top + activePosterRect.height / 2 - (finalRect.top + finalRect.height / 2);
  const scale = finalRect.width > 0 ? Math.max(0.15, activePosterRect.width / finalRect.width) : 0.25;

  img.style.transition = "none";
  img.style.transform = `translate(${dx}px, ${dy}px) scale(${scale})`;

  // Force reflow so the start transform commits before animating to center
  void img.offsetWidth;

  img.style.transition = "";
  lb.classList.add("open");
  img.style.transform = "translate(0, 0) scale(1)";
}

function closePosterLightbox() {
  const lb = els.posterLightbox;
  const img = els.posterLightboxImg;
  if (!lb || lb.hidden) return;

  lb.classList.remove("open");
  if (activePosterRect) {
    const finalRect = img.getBoundingClientRect();
    const dx = activePosterRect.left + activePosterRect.width / 2 - (finalRect.left + finalRect.width / 2);
    const dy = activePosterRect.top + activePosterRect.height / 2 - (finalRect.top + finalRect.height / 2);
    const scale = finalRect.width > 0 ? Math.max(0.15, activePosterRect.width / finalRect.width) : 0.25;
    img.style.transform = `translate(${dx}px, ${dy}px) scale(${scale})`;
  } else {
    img.style.transform = "scale(0.85)";
  }

  window.setTimeout(() => {
    lb.hidden = true;
    img.style.transform = "";
    activePosterRect = null;
  }, 260);
}

if (els.bannerThumb) {
  els.bannerThumb.addEventListener("click", (e) => {
    e.stopPropagation();
    const p = els.bannerThumb.dataset.posterPath || "";
    const t = els.bannerThumb.dataset.posterTitle || "";
    const isLogo = els.bannerThumb.dataset.posterLogo === "1";
    if (p) openPosterLightbox(els.bannerThumb, p, t, isLogo);
  });
}

if (els.posterLightbox) {
  els.posterLightbox.addEventListener("click", closePosterLightbox);
}

document.addEventListener("keydown", (e) => {
  if (e.key === "Escape" && els.posterLightbox && !els.posterLightbox.hidden) {
    closePosterLightbox();
  }
});

els.winnersToggle.addEventListener("change", () => {
  if (isTierZooMode()) {
    tierZoo.setSTierOnly(els.winnersToggle.checked);
    return;
  }
  setWinnersOnly(els.winnersToggle.checked);
  renderStage();
});

if ("serviceWorker" in navigator) {
  window.addEventListener("load", () => {
    navigator.serviceWorker.register("./sw.js").catch(() => {});
  });
}

function closeBrandSwitchMenu() {
  if (!els.brandSwitchDropdown || !els.brandSwitchBtn) return;
  els.brandSwitchDropdown.hidden = true;
  els.brandSwitchBtn.setAttribute("aria-expanded", "false");
}

function updateBrandSwitchUI() {
  const game = isGameMode();
  const emmy = isEmmyMode();
  const tz = isTierZooMode();
  const sf = isSchaffrillasMode();
  const tl = isTierListMode();
  const home = isHomeMode();
  document.documentElement.setAttribute("data-show", state.show);
  if (els.brandIcon) {
    if (home) {
      els.brandIcon.innerHTML = `<span class="pop-logo-stack" aria-hidden="true"><span class="pop-logo-row"><span class="pop-tile pop-tile-oscars">★</span></span><span class="pop-logo-row"><span class="pop-tile pop-tile-tga">◆</span><span class="pop-tile pop-tile-emmys">✦</span></span></span>`;
    } else if (tz) {
      els.brandIcon.innerHTML = `<img src="./tierzoo-logo.jpg" class="tz-logo-img" alt="TierZoo" />`;
    } else if (sf) {
      els.brandIcon.innerHTML = `<img src="./schaffrillas-logo.jpg" class="tz-logo-img sf-logo-img" alt="Schaffrillas" />`;
    } else if (tl) {
      els.brandIcon.textContent = "▦";
    } else {
      els.brandIcon.textContent = game ? "◆" : emmy ? "✦" : "★";
    }
  }
  if (els.brandTitle) {
    els.brandTitle.textContent = home
      ? "PopExplorer"
      : tz
        ? "TierZoo Explorer"
        : sf
          ? "Schaffrillas Explorer"
          : tl
            ? "Movie Tier List"
            : game
              ? "Game Awards Explorer"
              : emmy
                ? "Emmy Explorer"
                : "Oscar Explorer";
  }
  if (els.menuTriviaBtn) els.menuTriviaBtn.hidden = home || game || emmy || tz || sf || tl;
  if (els.explorerControls) els.explorerControls.hidden = home || inTriviaMode;
  if (els.stage) els.stage.hidden = home || inTriviaMode;
  if (els.filtersToggle) els.filtersToggle.hidden = home || inTriviaMode;
  if (els.landingView) els.landingView.hidden = !home;
  if (els.awardsDrawerBody) els.awardsDrawerBody.hidden = tz || sf || tl;
  if (els.tzDrawerBody) els.tzDrawerBody.hidden = !tz;
  if (els.sfDrawerBody) els.sfDrawerBody.hidden = !sf;
  if (els.tlDrawerBody) els.tlDrawerBody.hidden = !tl;
  if (els.winnersToggle) {
    const winnersWrap = els.winnersToggle.closest("label");
    if (winnersWrap) winnersWrap.hidden = sf || tl;
  }
  if (els.winnersToggleLabel) {
    els.winnersToggleLabel.textContent = tz ? "TierZoo Builds Only" : "Winners Only";
  }
  if (els.filtersToggle) {
    els.filtersToggle.textContent = tz
      ? "Filter Tier or Server"
      : sf
        ? "Lists / Search"
        : tl
          ? "Add / Search Movies"
          : "Change Time or Category";
  }
  if (els.searchInput) {
    if (game) els.searchInput.placeholder = "Search game, studio, or person…";
    else if (emmy) els.searchInput.placeholder = "Search show, person, or network…";
    else els.searchInput.placeholder = "Search film or person…";
  }
  document.querySelectorAll("[data-show-opt]").forEach((btn) => {
    btn.classList.toggle("active", btn.dataset.showOpt === state.show);
  });
  applyTheme(localStorage.getItem(THEME_KEY) || "dark");
}

function applyActiveDatasetCeremonies() {
  let list = [];
  if (isGameMode() && gameAwardsDataset) {
    list = gameAwardsDataset.ceremonies;
    filmPostersMap = gameAwardsDataset.postersMap;
    filmCreditsMap = gameAwardsDataset.creditsMap;
    personPhotosMap = gameAwardsDataset.photosMap;
    companyLogosSet = gameAwardsDataset.logosSet;
  } else if (isEmmyMode() && emmysDataset) {
    list = emmysDataset.ceremonies;
    filmPostersMap = emmysDataset.postersMap;
    filmCreditsMap = emmysDataset.creditsMap;
    personPhotosMap = emmysDataset.photosMap;
    companyLogosSet = new Set();
  } else if (oscarsDataset) {
    list = oscarsDataset.ceremonies;
    filmPostersMap = oscarsDataset.postersMap;
    filmCreditsMap = oscarsDataset.creditsMap;
    personPhotosMap = oscarsDataset.photosMap;
    companyLogosSet = new Set();
  }
  state.ceremonies = list;
  const years = list.map((c) => c.year).filter(Boolean);
  if (years.length) {
    state.minBound = Math.min(...years);
    state.maxBound = Math.max(...years);
    state.yearMin = state.minBound;
    state.yearMax = state.maxBound;
    els.yearMinInput.min = String(state.minBound);
    els.yearMinInput.max = String(state.maxBound);
    els.yearMaxInput.min = String(state.minBound);
    els.yearMaxInput.max = String(state.maxBound);
  }
  buildSearchIndex();
  renderYearRange();
}

function showRangeBubble(source) {
  if (!els.rangeBubble) return;
  const val = source === "min" ? Number(els.yearMinInput.value) : Number(els.yearMaxInput.value);
  const span = Math.max(1, state.maxBound - state.minBound);
  const pct = ((val - state.minBound) / span) * 100;
  els.rangeBubble.textContent = String(val);
  els.rangeBubble.style.left = `calc(${pct}% + ${11 - pct * 0.22}px)`;
  els.rangeBubble.hidden = false;
}

function hideRangeBubble() {
  if (els.rangeBubble) els.rangeBubble.hidden = true;
}

els.yearMinInput.addEventListener("input", () => showRangeBubble("min"));
els.yearMaxInput.addEventListener("input", () => showRangeBubble("max"));
els.yearMinInput.addEventListener("pointerdown", () => showRangeBubble("min"));
els.yearMaxInput.addEventListener("pointerdown", () => showRangeBubble("max"));
["pointerup", "pointercancel", "touchend", "mouseup", "blur"].forEach((ev) => {
  els.yearMinInput.addEventListener(ev, hideRangeBubble);
  els.yearMaxInput.addEventListener(ev, hideRangeBubble);
});

document.querySelectorAll(".year-step-btn").forEach((btn) => {
  btn.addEventListener("click", () => {
    const target = btn.dataset.stepTarget;
    const delta = Number(btn.dataset.step || 0);
    if (target === "min") {
      const next = Math.min(state.yearMax, Math.max(state.minBound, state.yearMin + delta));
      if (next === state.yearMin) return;
      els.yearMinInput.value = String(next);
      handleYearRangeInput("min");
    } else if (target === "max") {
      const next = Math.max(state.yearMin, Math.min(state.maxBound, state.yearMax + delta));
      if (next === state.yearMax) return;
      els.yearMaxInput.value = String(next);
      handleYearRangeInput("max");
    }
  });
});

async function ensureGameAwardsLoaded() {
  if (gameAwardsDataset) return;
  renderLoadingSkeletons(5);
  const res = await fetch("./game-awards-data.json?v=20261219w");
  if (!res.ok) throw new Error(`HTTP ${res.status}`);
  const payload = await res.json();
  const postersMap = new Map();
  if (payload.gameCovers && typeof payload.gameCovers === "object") {
    for (const [game, id] of Object.entries(payload.gameCovers)) {
      if (id) postersMap.set(game, String(id));
    }
  }
  const photosMap = new Map();
  const logosSet = new Set();
  if (payload.personPhotos && typeof payload.personPhotos === "object") {
    for (const [person, pp] of Object.entries(payload.personPhotos)) {
      if (pp) photosMap.set(person, String(pp));
    }
  }
  if (payload.companyLogos && typeof payload.companyLogos === "object") {
    for (const [company, logoId] of Object.entries(payload.companyLogos)) {
      if (logoId) {
        photosMap.set(company, String(logoId));
        logosSet.add(company);
      }
    }
  }
  const creditsMap = new Map();
  if (payload.gameCredits && typeof payload.gameCredits === "object") {
    for (const [game, entries] of Object.entries(payload.gameCredits)) {
      const parsed = asArray(entries).map((raw) => {
        const [name, role = ""] = String(raw).split("\t");
        return { name, nameLower: name.toLowerCase(), role };
      });
      creditsMap.set(game, parsed);
    }
  }
  const ceremonies = (payload.ceremonies || []).map((c) => ({
    ...c,
    results: attachRelatedCategories(
      asArray(c.results).map((g) => ({
        ...g,
        entries: asArray(g.entries).map((e) => ({
          ...e,
          people: asArray(e.people),
          notes: asArray(e.notes),
          relatedCategories: [],
        })),
      }))
    ),
  }));
  gameAwardsDataset = { ceremonies, postersMap, creditsMap, photosMap, logosSet };
}

async function ensureEmmysLoaded() {
  if (emmysDataset) return;
  renderLoadingSkeletons(5);
  const res = await fetch("./emmys-data.json?v=20261219w");
  if (!res.ok) throw new Error(`HTTP ${res.status}`);
  const payload = await res.json();
  const postersMap = new Map();
  if (payload.showPosters && typeof payload.showPosters === "object") {
    for (const [show, pp] of Object.entries(payload.showPosters)) {
      if (pp) postersMap.set(show, String(pp));
    }
  }
  const photosMap = new Map();
  if (payload.personPhotos && typeof payload.personPhotos === "object") {
    for (const [person, pp] of Object.entries(payload.personPhotos)) {
      if (pp) photosMap.set(person, String(pp));
    }
  }
  const creditsMap = new Map();
  if (payload.showCredits && typeof payload.showCredits === "object") {
    for (const [show, entries] of Object.entries(payload.showCredits)) {
      const parsed = asArray(entries).map((raw) => {
        const [name, role = ""] = String(raw).split("\t");
        return { name, nameLower: name.toLowerCase(), role };
      });
      creditsMap.set(show, parsed);
    }
  }
  const ceremonies = (payload.ceremonies || []).map((c) => ({
    ...c,
    results: attachRelatedCategories(
      asArray(c.results).map((g) => ({
        ...g,
        entries: asArray(g.entries).map((e) => ({
          ...e,
          people: asArray(e.people),
          notes: asArray(e.notes),
          relatedCategories: [],
        })),
      }))
    ),
  }));
  emmysDataset = { ceremonies, postersMap, creditsMap, photosMap };
}

let _tzInst = null;
let _tzPromise = null;
async function ensureTierZooController() {
  if (_tzInst) return _tzInst;
  if (!_tzPromise) {
    _tzPromise = import("./tierzoo.js?v=20261221j").then((mod) => {
      _tzInst = mod.createTierZooController({
        stage: els.stage,
        controls: els.explorerControls,
        drawerBody: els.tzDrawerBody,
        summaryEl: els.filtersSummary,
        resultCountEl: els.resultCount,
        sTierToggle: els.winnersToggle,
        backBtn: els.backBtn,
        onOpenLightbox: (thumbEl, url, title) => openPosterLightbox(thumbEl, url, title, false),
        onSyncSticky: () => syncStickyOffsets(),
        onHashChange: () => syncUrlHash(),
      });
      return _tzInst;
    });
  }
  return _tzPromise;
}

const tierZoo = {
  async ensureLoaded() {
    const inst = await ensureTierZooController();
    return inst.ensureLoaded();
  },
  mountDrawer: () => _tzInst?.mountDrawer(),
  renderAll: () => _tzInst?.renderAll(),
  reset: () => _tzInst?.reset(),
  clearFilters: () => _tzInst?.clearFilters(),
  setSTierOnly: (v) => _tzInst?.setSTierOnly(v),
  goBack: () => (_tzInst ? _tzInst.goBack() : false),
  hasBackHistory: () => (_tzInst ? _tzInst.hasBackHistory() : false),
  getHashParams: () => (_tzInst ? _tzInst.getHashParams() : new URLSearchParams()),
  applyHashParams: (p) => _tzInst?.applyHashParams(p),
  getBuildCount: () => (_tzInst ? _tzInst.getBuildCount() : 0),
};

let _sfInst = null;
let _sfPromise = null;
async function ensureSchaffrillasController() {
  if (_sfInst) return _sfInst;
  if (!_sfPromise) {
    _sfPromise = import("./schaffrillas.js?v=20261224a").then((mod) => {
      _sfInst = mod.createSchaffrillasController({
        stage: els.stage,
        controls: els.explorerControls,
        drawerBody: els.sfDrawerBody,
        summaryEl: els.filtersSummary,
        resultCountEl: els.resultCount,
        backBtn: els.backBtn,
        onOpenLightbox: (thumbEl, url, title) => openPosterLightbox(thumbEl, url, title, false),
        onSyncSticky: () => syncStickyOffsets(),
        onHashChange: () => syncUrlHash(),
      });
      return _sfInst;
    });
  }
  return _sfPromise;
}

const schaffrillas = {
  async ensureLoaded() {
    const inst = await ensureSchaffrillasController();
    return inst.ensureLoaded();
  },
  mountDrawer: () => _sfInst?.mountDrawer(),
  renderAll: () => _sfInst?.renderAll(),
  reset: () => _sfInst?.reset(),
  clearFilters: () => _sfInst?.clearFilters(),
  goBack: () => (_sfInst ? _sfInst.goBack() : false),
  hasBackHistory: () => (_sfInst ? _sfInst.hasBackHistory() : false),
  getHashParams: () => (_sfInst ? _sfInst.getHashParams() : new URLSearchParams()),
  applyHashParams: (p) => _sfInst?.applyHashParams(p),
};

let _tlInst = null;
let _tlPromise = null;
async function ensureTierListController() {
  if (_tlInst) return _tlInst;
  if (!_tlPromise) {
    _tlPromise = import("./tierlist.js?v=20261229b").then((mod) => {
      _tlInst = mod.createTierListController({
        stage: els.stage,
        controls: els.explorerControls,
        drawerBody: els.tlDrawerBody,
        summaryEl: els.filtersSummary,
        resultCountEl: els.resultCount,
        backBtn: els.backBtn,
        getOscarsData: () => oscarsDataset,
        onOpenDrawer: () => setFiltersCollapsed(false),
        onCloseDrawer: () => setFiltersCollapsed(true),
        onSyncSticky: () => syncStickyOffsets(),
        onHashChange: () => syncUrlHash(),
      });
      return _tlInst;
    });
  }
  return _tlPromise;
}

const tierList = {
  async ensureLoaded() {
    const inst = await ensureTierListController();
    return inst.ensureLoaded();
  },
  mountDrawer: () => _tlInst?.mountDrawer(),
  renderAll: () => _tlInst?.renderAll(),
  reset: () => _tlInst?.reset(),
  clearFilters: () => _tlInst?.clearFilters(),
  goBack: () => (_tlInst ? _tlInst.goBack() : false),
  hasBackHistory: () => (_tlInst ? _tlInst.hasBackHistory() : false),
  getHashParams: () => (_tlInst ? _tlInst.getHashParams() : new URLSearchParams()),
  applyHashParams: (p) => _tlInst?.applyHashParams(p),
  triggerShareImage: () => _tlInst?.triggerShareImage(),
};

async function switchShow(showName, { fromPopstate = false, keepHistory = false } = {}) {
  closeBrandSwitchMenu();
  if (inTriviaMode) setTriviaMode(false);
  if (state.show === showName) return;

  if (showName === "home") {
    state.show = "home";
    setFiltersCollapsed(true);
    updateBrandSwitchUI();
    window.scrollTo({ top: 0, behavior: "smooth" });
    return;
  }

  if (showName === "tierlist") {
    if (els.landingView) els.landingView.hidden = true;
    if (els.stage) els.stage.hidden = false;
    els.personBannerWrap.hidden = true;
    els.personBanner.hidden = true;
    els.searchSwitchBtn.hidden = true;
    renderCrossExplorerPills("");
    try {
      await tierList.ensureLoaded();
    } catch (err) {
      els.stage.innerHTML = `<div class="status-box"><strong>Could not load Movie Tier List:</strong> ${escapeHtml(err.message)}</div>`;
      return;
    }
    state.show = "tierlist";
    updateBrandSwitchUI();
    tierList.mountDrawer();
    tierList.renderAll();
    if (!fromPopstate && !keepHistory) {
      try {
        window.history.pushState({ popExplorer: true, kind: "show", show: "tierlist" }, "");
      } catch {}
      syncUrlHash();
    }
    window.scrollTo({ top: 0, behavior: "smooth" });
    return;
  }

  if (showName === "schaffrillas") {
    if (els.landingView) els.landingView.hidden = true;
    if (els.stage) els.stage.hidden = false;
    els.personBannerWrap.hidden = true;
    els.personBanner.hidden = true;
    els.searchSwitchBtn.hidden = true;
    renderCrossExplorerPills("");
    try {
      await schaffrillas.ensureLoaded();
    } catch (err) {
      els.stage.innerHTML = `<div class="status-box"><strong>Could not load Schaffrillas rankings:</strong> ${escapeHtml(err.message)}</div>`;
      return;
    }
    state.show = "schaffrillas";
    updateBrandSwitchUI();
    schaffrillas.mountDrawer();
    schaffrillas.reset();
    if (!fromPopstate && !keepHistory) {
      try {
        window.history.pushState({ popExplorer: true, kind: "show", show: "schaffrillas" }, "");
      } catch {}
      syncUrlHash();
    }
    window.scrollTo({ top: 0, behavior: "smooth" });
    return;
  }

  if (showName === "tierzoo") {
    if (els.landingView) els.landingView.hidden = true;
    if (els.stage) els.stage.hidden = false;
    els.personBannerWrap.hidden = true;
    els.personBanner.hidden = true;
    els.searchSwitchBtn.hidden = true;
    renderCrossExplorerPills("");
    try {
      await tierZoo.ensureLoaded();
    } catch (err) {
      els.stage.innerHTML = `<div class="status-box"><strong>Could not load TierZoo data:</strong> ${escapeHtml(err.message)}</div>`;
      return;
    }
    state.show = "tierzoo";
    updateBrandSwitchUI();
    tierZoo.mountDrawer();
    tierZoo.reset();
    if (!fromPopstate && !keepHistory) {
      try {
        window.history.pushState({ popExplorer: true, kind: "show", show: "tierzoo" }, "");
      } catch {}
    }
    window.scrollTo({ top: 0, behavior: "smooth" });
    return;
  }

  if (showName === "gameawards") {
    if (els.landingView) els.landingView.hidden = true;
    if (els.stage) els.stage.hidden = false;
    try {
      await ensureGameAwardsLoaded();
    } catch (err) {
      els.stage.innerHTML = `<div class="status-box"><strong>Could not load Game Awards archive:</strong> ${escapeHtml(err.message)}</div>`;
      return;
    }
  } else if (showName === "emmys") {
    if (els.landingView) els.landingView.hidden = true;
    if (els.stage) els.stage.hidden = false;
    try {
      await ensureEmmysLoaded();
    } catch (err) {
      els.stage.innerHTML = `<div class="status-box"><strong>Could not load Emmys archive:</strong> ${escapeHtml(err.message)}</div>`;
      return;
    }
  } else if (!oscarsDataset) {
    if (els.landingView) els.landingView.hidden = true;
    if (els.stage) els.stage.hidden = false;
    await loadAllCeremonies();
  }

  state.show = showName;
  resultsCache.clear();
  if (!keepHistory) {
    navHistory.length = 0;
    updateBackButton();
  }
  state.currentResults = [];
  state.expandedId = null;
  updateBrandSwitchUI();
  applyActiveDatasetCeremonies();
  if (!fromPopstate && !keepHistory) {
    try {
      window.history.pushState({ popExplorer: true, kind: "show", show: showName }, "");
    } catch {
      // Ignore history errors
    }
  }
  await resetToDefault({ keepHistory });
}

if (els.landingView) {
  els.landingView.addEventListener("click", (e) => {
    const card = e.target.closest("[data-show-opt]");
    if (!card) return;
    switchShow(card.dataset.showOpt);
  });
}

if (els.brandSwitchBtn && els.brandSwitchDropdown) {
  els.brandSwitchBtn.addEventListener("click", (e) => {
    e.stopPropagation();
    const willOpen = els.brandSwitchDropdown.hidden;
    els.brandSwitchDropdown.hidden = !willOpen;
    els.brandSwitchBtn.setAttribute("aria-expanded", String(willOpen));
  });
  els.brandSwitchDropdown.addEventListener("click", (e) => {
    const btn = e.target.closest("[data-show-opt]");
    if (!btn) return;
    switchShow(btn.dataset.showOpt);
  });
  document.addEventListener("click", (e) => {
    if (!e.target.closest(".brand-switch-wrap")) closeBrandSwitchMenu();
  });
}

const stickyTopEl = document.querySelector(".sticky-top");

function syncStickyOffsets() {
  if (stickyTopEl) {
    const topH = Math.floor(stickyTopEl.getBoundingClientRect().height);
    if (topH > 0) {
      document.documentElement.style.setProperty("--sticky-top-h", `${topH}px`);
    }
  }
  const firstBanner = els.stage.querySelector(".section-banner");
  if (firstBanner) {
    const bh = Math.floor(firstBanner.getBoundingClientRect().height);
    if (bh > 0) {
      document.documentElement.style.setProperty("--section-banner-h", `${bh}px`);
    }
  }
}

if (stickyTopEl && "ResizeObserver" in window) {
  new ResizeObserver(() => syncStickyOffsets()).observe(stickyTopEl);
}
window.addEventListener("resize", syncStickyOffsets);
syncStickyOffsets();

updateBrandSwitchUI();

let deferredInstallPrompt = null;

function isAppInstalled() {
  return (
    window.matchMedia("(display-mode: standalone)").matches ||
    window.navigator.standalone === true
  );
}

function isIosSafari() {
  return (
    /iphone|ipad|ipod/i.test(window.navigator.userAgent) &&
    !/crios|fxios|edgios/i.test(window.navigator.userAgent)
  );
}

function updateInstallMenuVisibility() {
  if (!els.menuInstallBtn) return;
  if (isAppInstalled()) {
    els.menuInstallBtn.hidden = true;
    return;
  }
  els.menuInstallBtn.hidden = !(deferredInstallPrompt || isIosSafari());
}

window.addEventListener("beforeinstallprompt", (e) => {
  e.preventDefault();
  deferredInstallPrompt = e;
  updateInstallMenuVisibility();
});

window.addEventListener("appinstalled", () => {
  deferredInstallPrompt = null;
  updateInstallMenuVisibility();
});

if (els.menuInstallBtn) {
  els.menuInstallBtn.addEventListener("click", async () => {
    closeHeaderMenu();
    if (deferredInstallPrompt) {
      deferredInstallPrompt.prompt();
      try {
        await deferredInstallPrompt.userChoice;
      } catch {
        // Ignore dismissed prompt
      }
      deferredInstallPrompt = null;
      updateInstallMenuVisibility();
    } else if (isIosSafari()) {
      window.alert('To install PopExplorer on your iPhone/iPad:\n\n1. Tap the Share button at the bottom of Safari.\n2. Tap "Add to Home Screen".');
    }
  });
}

window.addEventListener("popstate", () => {
  if (els.posterLightbox && !els.posterLightbox.hidden) {
    closePosterLightbox();
    return;
  }
  if (els.aboutDialog && els.aboutDialog.open) {
    els.aboutDialog.close();
    return;
  }
  if (!state.filtersCollapsed) {
    setFiltersCollapsed(true);
    return;
  }
  if (inTriviaMode) {
    setTriviaMode(false);
    return;
  }
  if (isTierZooMode() && tierZoo.hasBackHistory()) {
    tierZoo.goBack();
    return;
  }
  if (isSchaffrillasMode() && schaffrillas.hasBackHistory()) {
    schaffrillas.goBack();
    return;
  }
  if (navHistory.length > 0) {
    goBack();
    return;
  }
  if (!isHomeMode()) {
    switchShow("home", { fromPopstate: true });
  }
});

let suppressHashSync = false;

function syncUrlHash() {
  if (suppressHashSync) return;
  if (isHomeMode()) {
    if (window.location.hash) {
      try {
        window.history.replaceState(window.history.state, "", window.location.pathname + window.location.search);
      } catch {}
    }
    return;
  }
  if (isTierZooMode()) {
    const qs = tierZoo.getHashParams().toString();
    const nextHash = `#tierzoo${qs ? `?${qs}` : ""}`;
    if (window.location.hash !== nextHash) {
      try {
        window.history.replaceState(window.history.state, "", nextHash);
      } catch {}
    }
    return;
  }
  if (isSchaffrillasMode()) {
    const qs = schaffrillas.getHashParams().toString();
    const nextHash = `#schaffrillas${qs ? `?${qs}` : ""}`;
    if (window.location.hash !== nextHash) {
      try {
        window.history.replaceState(window.history.state, "", nextHash);
      } catch {}
    }
    return;
  }
  if (isTierListMode()) {
    const nextHash = "#tierlist";
    if (window.location.hash !== nextHash) {
      try {
        window.history.replaceState(window.history.state, "", nextHash);
      } catch {}
    }
    return;
  }
  const params = new URLSearchParams();
  if (state.searchQuery.trim()) {
    params.set("q", state.searchQuery.trim());
    if (state.searchMode) params.set("mode", state.searchMode);
  } else {
    if (state.selectedCeremonyId === ALL_DECADE_ID) {
      params.set("min", String(state.yearMin));
      params.set("max", String(state.yearMax));
    } else if (state.selectedCeremonyId) {
      params.set("c", state.selectedCeremonyId);
    }
  }
  if (state.selectedCategory && state.selectedCategory !== ALL_CATEGORIES) {
    params.set("cat", state.selectedCategory);
  }
  if (state.winnersOnly) {
    params.set("w", "1");
  }
  const qs = params.toString();
  const nextHash = `#${state.show}${qs ? `?${qs}` : ""}`;
  if (window.location.hash !== nextHash) {
    try {
      window.history.replaceState(window.history.state, "", nextHash);
    } catch {}
  }
}

async function restoreFromUrlHash() {
  const raw = window.location.hash.replace(/^#/, "").trim();
  if (!raw) return;
  const [showPart, queryPart = ""] = raw.split("?");
  if (!["oscars", "emmys", "gameawards", "tierzoo", "schaffrillas", "tierlist"].includes(showPart)) return;

  suppressHashSync = true;
  try {
    await switchShow(showPart, { fromPopstate: true });
    const params = new URLSearchParams(queryPart);
    if (showPart === "tierzoo") {
      tierZoo.applyHashParams(params);
      tierZoo.renderAll();
      return;
    }
    if (showPart === "schaffrillas") {
      schaffrillas.applyHashParams(params);
      schaffrillas.renderAll();
      return;
    }
    if (showPart === "tierlist") {
      tierList.renderAll();
      return;
    }
    const q = params.get("q") || "";
    const mode = params.get("mode") || "";
    const cId = params.get("c") || "";
    const minY = params.get("min");
    const maxY = params.get("max");
    const cat = params.get("cat") || ALL_CATEGORIES;
    const winOnly = params.get("w") === "1";

    if (q) {
      state.searchQuery = q;
      state.searchMode = mode;
      state.activePersonSearch = mode === "person" ? q : "";
      els.searchInput.value = q;
      updateSearchClearButton();
      state.selectedCategory = cat;
      setWinnersOnly(winOnly);
      state.selectedDecade = ALL_DECADES;
      state.sliderFiltering = false;
      state.yearMin = state.minBound;
      state.yearMax = state.maxBound;
      await selectCeremony(ALL_DECADE_ID);
    } else if (minY && maxY) {
      const a = Math.max(state.minBound, Math.min(state.maxBound, Number(minY)));
      const b = Math.max(a, Math.min(state.maxBound, Number(maxY)));
      state.yearMin = a;
      state.yearMax = b;
      state.sliderFiltering = !(a === state.minBound && b === state.maxBound);
      state.selectedDecade = state.sliderFiltering ? CUSTOM_OPT : ALL_DECADES;
      state.selectedCategory = cat;
      setWinnersOnly(winOnly);
      renderYearRange();
      await selectCeremony(ALL_DECADE_ID);
    } else if (cId && state.ceremonies.some((c) => c.id === cId)) {
      state.selectedCategory = cat;
      setWinnersOnly(winOnly);
      await selectCeremony(cId);
    } else if (cat !== ALL_CATEGORIES || winOnly) {
      state.selectedCategory = cat;
      setWinnersOnly(winOnly);
      renderFiltersSummary();
      renderCategoryRail();
      renderStage();
    }
  } finally {
    suppressHashSync = false;
    syncUrlHash();
  }
}

updateInstallMenuVisibility();

function renderCrossExplorerPills(entityName) {
  if (!els.crossPills) return;
  const key = String(entityName || "").trim().toLowerCase();
  const entry = key ? crossIndex[key] : null;
  if (!entry) {
    els.crossPills.innerHTML = "";
    els.crossPills.hidden = true;
    return;
  }

  const meta = [
    { id: "oscars", icon: "★", label: "Oscars" },
    { id: "emmys", icon: "✦", label: "Emmys" },
    { id: "gameawards", icon: "◆", label: "Game Awards" },
  ];

  const pills = meta
    .filter((m) => m.id !== state.show && Array.isArray(entry[m.id]) && entry[m.id][1] > 0)
    .map((m) => {
      const [w, n] = entry[m.id];
      return `<button type="button" class="cross-pill cross-pill-${m.id}" data-cross-show="${m.id}" data-cross-name="${escapeHtml(entry.name || entityName)}" aria-label="View ${escapeHtml(entry.name || entityName)} in ${m.label}: ${w} wins, ${n} nominations"><span aria-hidden="true">${m.icon}</span><span>W ${w} / N ${n}</span></button>`;
    });

  if (!pills.length) {
    els.crossPills.innerHTML = "";
    els.crossPills.hidden = true;
    return;
  }

  els.crossPills.innerHTML = pills.join("");
  els.crossPills.hidden = false;
}

if (els.crossPills) {
  els.crossPills.addEventListener("click", async (e) => {
    const btn = e.target.closest("[data-cross-show]");
    if (!btn) return;
    const targetShow = btn.dataset.crossShow;
    const targetName = btn.dataset.crossName || "";
    if (!targetShow || !targetName) return;
    pushNavHistory();
    await switchShow(targetShow, { keepHistory: true });
    applySearch(targetName, { switchToAll: true, personName: targetName, searchMode: "person" });
    window.scrollTo({ top: 0, behavior: "smooth" });
  });
}

fetch("./cross-index.json?v=20261219w")
  .then((r) => (r.ok ? r.json() : null))
  .then((d) => {
    if (d && typeof d === "object") {
      crossIndex = d;
      if (!isHomeMode() && state.searchQuery && state.activePersonSearch) {
        renderCrossExplorerPills(state.activePersonSearch);
      }
    }
  })
  .catch(() => {});

fetch("./category-descriptions.json?v=20261219w")
  .then((r) => (r.ok ? r.json() : null))
  .then((d) => {
    if (d && typeof d === "object") {
      categoryDescriptions = {
        oscars: d.oscars || {},
        gameawards: d.gameawards || {},
        emmys: d.emmys || {},
      };
      if (!isHomeMode()) renderStage();
    }
  })
  .catch(() => {});

loadAllCeremonies().then(() => restoreFromUrlHash());
