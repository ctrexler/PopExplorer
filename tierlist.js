const STORAGE_KEY = "popexplorer_movie_tierlist_v1";
const TMDB_KEY_STORAGE = "awarddb_api_key";
const TMDB_IMG_BASE = "https://image.tmdb.org/t/p/w185";
const DRAWER_PAGE_SIZE = 120;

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

function posterUrl(path) {
  if (!path) return "";
  if (path.startsWith("http://") || path.startsWith("https://")) return path;
  return `${TMDB_IMG_BASE}${path}`;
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
  let catalog = []; // [{ id, title, year, ceremonyYear, poster, isBestPicture, searchText, source }]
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

  // Persistent drawer filter state (survives closing/reopening drawer)
  const drawerState = {
    query: saved?.drawer?.query || "",
    year: saved?.drawer?.year || "All",
    filter: saved?.drawer?.filter || "all", // "all" | "bp" | "unplaced"
    sourceMode: "local", // "local" | "tmdb"
    limit: DRAWER_PAGE_SIZE,
    targetTierId: "",
    scrollTop: 0,
    tmdbResults: [],
    tmdbPage: 1,
    tmdbTotalPages: 1,
    tmdbLoading: false,
    tmdbError: "",
  };

  let editingTierId = null;
  let pickerDialog = null;
  let pickerMovie = null;
  let suppressClickUntil = 0;
  let toastEl = null;
  let toastTimer = null;
  let tmdbAbort = null;
  let tmdbDebounce = null;

  // Cached drawer DOM refs
  let dTargetBanner = null;
  let dSearchInput = null;
  let dSearchClear = null;
  let dYearSelect = null;
  let dFilterPills = null;
  let dSourceNote = null;
  let dGridWrap = null;
  let dGrid = null;
  let dLoadMoreBtn = null;
  let dTmdbKeyInput = null;
  let dTmdbStatus = null;
  let dTmdbDetails = null;
  let dModeBar = null;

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
    } catch {
      // Ignore storage errors
    }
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
    }, 2600);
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
            year: drawerState.year,
            filter: drawerState.filter,
          },
        })
      );
    } catch {
      // Ignore quota errors
    }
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

  function buildCatalog(oscarsData, sfData) {
    const map = new Map();
    const fp = oscarsData?.filmPosters || {};
    const fc = oscarsData?.filmCredits || {};
    const yrSet = new Set();

    for (const c of oscarsData?.ceremonies || []) {
      const cy = Number(c.year) || 0;
      for (const g of c.results || []) {
        const isBP = /^best picture$/i.test(g.category || "") || /outstanding picture/i.test(g.category || "");
        for (const e of g.entries || []) {
          const title = (e.workTitle || "").trim();
          if (!title) continue;
          const poster = fp[title];
          if (!poster) continue;
          const id = `osc:${normKey(title)}`;
          const releaseYr = cy > 1929 ? cy - 1 : cy;
          if (!map.has(id)) {
            const creditsArr = Array.isArray(fc[title]) ? fc[title] : [];
            const creditNames = creditsArr
              .slice(0, 12)
              .map((line) => String(line).split("\t")[0])
              .join(" ");
            map.set(id, {
              id,
              title,
              year: releaseYr ? String(releaseYr) : "",
              ceremonyYear: cy ? String(cy) : "",
              poster,
              isBestPicture: isBP,
              searchText: `${title} ${creditNames}`.toLowerCase(),
              source: "oscars",
            });
            if (cy) yrSet.add(String(cy));
            if (releaseYr) yrSet.add(String(releaseYr));
          } else if (isBP) {
            map.get(id).isBestPicture = true;
          }
        }
      }
    }

    // Merge any additional unique movies with TMDB poster paths from Schaffrillas data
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
              map.set(id, {
                id: `sf:${normKey(title)}`,
                title,
                year: "",
                ceremonyYear: "",
                poster,
                isBestPicture: false,
                searchText: title.toLowerCase(),
                source: "schaffrillas",
              });
            }
          }
        }
      }
    }

    catalog = Array.from(map.values()).sort((a, b) => {
      const yb = Number(b.year || b.ceremonyYear || 0);
      const ya = Number(a.year || a.ceremonyYear || 0);
      if (yb !== ya) return yb - ya;
      return a.title.localeCompare(b.title);
    });
    availableYears = Array.from(yrSet)
      .filter((y) => Number(y) >= 1927)
      .sort((a, b) => Number(b) - Number(a));
    movieById = new Map(catalog.map((m) => [m.id, m]));
  }

  async function ensureLoaded() {
    if (loaded) return;
    if (loadPromise) return loadPromise;
    stage.innerHTML = `<div class="status-box">Loading movie poster library…</div>`;
    loadPromise = (async () => {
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
      } catch {
        // Optional bonus movie posters
      }
      buildCatalog(oscData, sfData);
      if (getTmdbKey()) {
        drawerState.sourceMode = "tmdb";
      }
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

    // Normalize record
    const clean = {
      id: movie.id || `m:${normKey(movie.title)}`,
      title: movie.title,
      year: movie.year || movie.ceremonyYear || "",
      poster: movie.poster || "",
      source: movie.source || "local",
    };

    // Remember if moving within same tier so index stays exact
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
    if (drawerState.filter === "unplaced" && drawerMounted) renderDrawerGrid(false);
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
    if (drawerState.filter === "unplaced" && drawerMounted) renderDrawerGrid(false);
  }

  function addTier() {
    const usedColors = new Set(tlState.tiers.map((t) => t.color));
    const nextColor = COLOR_PALETTE.find((c) => !usedColors.has(c)) || COLOR_PALETTE[tlState.tiers.length % COLOR_PALETTE.length];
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
    // Focus inline input for immediate renaming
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
      ? `<img class="tl-picker-poster" src="${esc(posterUrl(movie.poster))}" alt="${esc(movie.title)}" referrerpolicy="no-referrer" />`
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

    body.innerHTML = `
      <div class="tl-picker-header">
        ${imgHtml}
        <div class="tl-picker-meta">
          <h3 class="tl-picker-title">${esc(movie.title)}</h3>
          ${movie.year ? `<p class="tl-picker-year">${esc(movie.year)}</p>` : ""}
          <p class="tl-picker-prompt">${placed ? `Currently in <strong>${esc(placed.tier.label)}</strong> — move to:` : "Choose a tier:"}</p>
        </div>
        <button type="button" class="drawer-close-btn" data-tl-pick-close>Close</button>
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

        return `<div class="tl-tier-row" data-tl-row-id="${esc(tier.id)}">
          <div class="tl-tier-label" style="background:${esc(tier.color)};color:${fg}">
            ${labelInner}
          </div>
          <div class="tl-tier-items" data-tl-tier-id="${esc(tier.id)}">
            ${itemsHtml}
            <button type="button" class="tl-add-slot" data-tl-add-to="${esc(tier.id)}" aria-label="Add movie to ${esc(tier.label)} tier" title="Add movie to ${esc(tier.label)}">
              <span aria-hidden="true">+</span>
            </button>
          </div>
          <div class="tl-tier-actions">
            <button type="button" class="tl-row-btn" data-tl-move-up="${esc(tier.id)}" ${idx === 0 ? "disabled" : ""} aria-label="Move tier up" title="Move up">↑</button>
            <button type="button" class="tl-row-btn" data-tl-move-down="${esc(tier.id)}" ${idx === tlState.tiers.length - 1 ? "disabled" : ""} aria-label="Move tier down" title="Move down">↓</button>
            <label class="tl-color-btn" title="Change tier color" style="background:${esc(tier.color)}">
              <input type="color" data-tl-color="${esc(tier.id)}" value="${esc(tier.color)}" aria-label="Tier color for ${esc(tier.label)}" />
            </label>
            <button type="button" class="tl-row-btn tl-row-del" data-tl-del-tier="${esc(tier.id)}" aria-label="Remove ${esc(tier.label)} tier" title="Remove tier">×</button>
          </div>
        </div>`;
      })
      .join("");

    stage.innerHTML = `
      <div class="tl-workspace">
        <div class="tl-topbar">
          <div class="tl-title-wrap">
            <input id="tl-title-input" class="tl-title-input" type="text" value="${esc(tlState.title)}" placeholder="Title your tier list…" maxlength="80" aria-label="Tier list title" />
            <span class="tl-title-hint">Tap any tier label to rename • Drag posters to reorder</span>
          </div>
          <div class="tl-top-actions">
            <button type="button" class="trivia-nav-btn tl-action-btn" data-tl-open-browse>＋ Add Movies</button>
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

  // ---- Drawer (Movie Browser — Persistent DOM & Scroll) ----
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

  function updateDrawerSourceModeUI() {
    if (!dModeBar) return;
    const hasKey = Boolean(getTmdbKey());
    dModeBar.hidden = !hasKey;
    dModeBar.querySelectorAll("[data-tl-source]").forEach((btn) => {
      btn.classList.toggle("active", btn.dataset.tlSource === drawerState.sourceMode);
    });
    if (dTmdbStatus) {
      dTmdbStatus.textContent = hasKey ? "Connected" : "Optional";
      dTmdbStatus.classList.toggle("connected", hasKey);
    }
  }

  function getFilteredLocalMovies() {
    const q = drawerState.query.trim().toLowerCase();
    const yr = drawerState.year;
    const placedMap = drawerState.filter === "unplaced" ? getPlacedMap() : null;

    return catalog.filter((m) => {
      if (yr !== "All") {
        // Match either release year or Oscar ceremony year so "2026" returns the latest 2026 Oscar films too
        if (m.year !== yr && m.ceremonyYear !== yr) return false;
      }
      if (drawerState.filter === "bp" && !m.isBestPicture) return false;
      if (placedMap && placedMap.has(m.id)) return false;
      if (q && !m.searchText.includes(q)) return false;
      return true;
    });
  }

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
    const yr = drawerState.year !== "All" ? drawerState.year : "";
    const isBearer = key.startsWith("eyJ") || key.length > 40;
    const headers = isBearer ? { Authorization: `Bearer ${key}` } : {};

    let url = "";
    if (q) {
      const p = new URLSearchParams({ query: q, include_adult: "false", page: String(page) });
      if (yr) p.set("primary_release_year", yr);
      if (!isBearer) p.set("api_key", key);
      url = `https://api.themoviedb.org/3/search/movie?${p.toString()}`;
    } else {
      const p = new URLSearchParams({
        sort_by: "popularity.desc",
        include_adult: "false",
        page: String(page),
      });
      if (yr) p.set("primary_release_year", yr);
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
          const yrStr = r.release_date ? String(r.release_date).slice(0, 4) : "";
          const m = {
            id: `tmdb:${r.id}`,
            title: r.title || r.original_title || "Untitled",
            year: yrStr,
            ceremonyYear: "",
            poster: r.poster_path,
            isBestPicture: false,
            searchText: (r.title || "").toLowerCase(),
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

  function renderDrawerGrid(resetScroll = false) {
    if (!dGrid || !dSourceNote || !dLoadMoreBtn) return;
    const placedMap = getPlacedMap();

    if (drawerState.sourceMode === "tmdb" && getTmdbKey()) {
      const items = drawerState.filter === "unplaced"
        ? drawerState.tmdbResults.filter((m) => !placedMap.has(m.id))
        : drawerState.tmdbResults;

      if (drawerState.tmdbError) {
        dSourceNote.textContent = `TMDB error: ${drawerState.tmdbError}`;
        dGrid.innerHTML = `<div class="tl-drawer-empty">Check your TMDB key or switch back to PopExplorer Archive.</div>`;
        dLoadMoreBtn.hidden = true;
        return;
      }

      const label = drawerState.query.trim()
        ? `TMDB results for “${drawerState.query.trim()}”${drawerState.year !== "All" ? ` (${drawerState.year})` : ""}`
        : drawerState.year !== "All"
          ? `All ${drawerState.year} movies from TMDB`
          : "Popular movies from TMDB";
      dSourceNote.textContent = `${label} • ${items.length} shown`;

      if (drawerState.tmdbLoading && items.length === 0) {
        dGrid.innerHTML = `<div class="tl-drawer-empty">Loading movies from TMDB…</div>`;
        dLoadMoreBtn.hidden = true;
        return;
      }

      dGrid.innerHTML = items.length ? items.map((m) => drawerPosterHtml(m, placedMap)).join("") : `<div class="tl-drawer-empty">No matching movies found.</div>`;
      dLoadMoreBtn.hidden = drawerState.tmdbPage >= drawerState.tmdbTotalPages;
      dLoadMoreBtn.textContent = drawerState.tmdbLoading ? "Loading…" : "Load more movies";
      if (resetScroll && dGridWrap) dGridWrap.scrollTop = 0;
      return;
    }

    // Local archive (Oscars + Schaffrillas movie posters)
    const filtered = getFilteredLocalMovies();
    const showing = drawerState.year === "All" ? filtered.slice(0, drawerState.limit) : filtered;
    const hasKey = Boolean(getTmdbKey());
    if (drawerState.year === "2026" && !hasKey) {
      dSourceNote.textContent = `${filtered.length} films from the 2026 Oscars archive. Add a free TMDB key above to load all 2026 releases.`;
    } else if (drawerState.year !== "All") {
      dSourceNote.textContent = `${filtered.length} films for ${drawerState.year} (PopExplorer Archive)`;
    } else {
      dSourceNote.textContent = `Showing ${showing.length.toLocaleString()} of ${filtered.length.toLocaleString()} films`;
    }

    dGrid.innerHTML = showing.length
      ? showing.map((m) => drawerPosterHtml(m, placedMap)).join("")
      : `<div class="tl-drawer-empty">No movies match your search.</div>`;

    const hasMore = drawerState.year === "All" && filtered.length > showing.length;
    dLoadMoreBtn.hidden = !hasMore;
    dLoadMoreBtn.textContent = `Show more (${(filtered.length - showing.length).toLocaleString()} remaining)`;
    if (resetScroll && dGridWrap) dGridWrap.scrollTop = 0;
  }

  function drawerPosterHtml(m, placedMap) {
    const placed = placedMap.get(m.id);
    const badgeHtml = placed
      ? `<span class="tl-drawer-badge" style="background:${esc(placed.tier.color)};color:${textColorForBg(placed.tier.color)}">${esc(placed.tier.label)}</span>`
      : "";
    return `<div class="tl-drawer-poster${placed ? " is-placed" : ""}" data-tl-drawer-item="${esc(m.id)}" role="button" tabindex="0" aria-label="${esc(m.title)}${m.year ? ` (${esc(m.year)})` : ""}" title="${esc(m.title)}${m.year ? ` (${esc(m.year)})` : ""}">
      <img src="${esc(posterUrl(m.poster))}" alt="${esc(m.title)}" referrerpolicy="no-referrer" draggable="false" loading="lazy" decoding="async" />
      ${badgeHtml}
      <div class="tl-drawer-poster-cap">${esc(m.title)}</div>
    </div>`;
  }

  function refreshDrawerBadges() {
    if (!dGrid) return;
    const placedMap = getPlacedMap();
    dGrid.querySelectorAll("[data-tl-drawer-item]").forEach((el) => {
      const id = el.dataset.tlDrawerItem;
      const placed = placedMap.get(id);
      el.classList.toggle("is-placed", Boolean(placed));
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

  function mountDrawer() {
    if (!drawerBody) return;
    // Keep the drawer DOM & scroll position intact once mounted!
    if (drawerMounted && drawerBody.querySelector("#tl-drawer-grid")) {
      updateDrawerTargetBanner();
      updateDrawerSourceModeUI();
      refreshDrawerBadges();
      if (dGridWrap && drawerState.scrollTop > 0) {
        requestAnimationFrame(() => {
          dGridWrap.scrollTop = drawerState.scrollTop;
        });
      }
      return;
    }

    const currentYearOpts = ["2026", ...availableYears.filter((y) => y !== "2026")];
    const yearOptionsHtml = [
      `<option value="All"${drawerState.year === "All" ? " selected" : ""}>All Years</option>`,
      ...currentYearOpts.map(
        (y) => `<option value="${esc(y)}"${drawerState.year === y ? " selected" : ""}>${esc(y)}</option>`
      ),
    ].join("");

    drawerBody.innerHTML = `
      <div class="tl-drawer-shell">
        <div id="tl-target-banner" class="tl-target-banner" hidden></div>

        <div class="tl-drawer-controls">
          <div class="search-box tl-search-box">
            <span class="search-icon" aria-hidden="true">⌕</span>
            <input id="tl-search-input" type="search" placeholder="Search movies or directors…" value="${esc(drawerState.query)}" autocomplete="off" />
            <button id="tl-search-clear" class="search-clear-btn" type="button" ${drawerState.query ? "" : "hidden"}>Clear</button>
          </div>

          <div class="tl-filter-row">
            <select id="tl-year-select" class="tl-year-select" aria-label="Filter by year">
              ${yearOptionsHtml}
            </select>
            <div id="tl-filter-pills" class="tl-filter-pills" role="group" aria-label="Movie filters">
              <button type="button" class="tl-filter-pill${drawerState.filter === "all" ? " active" : ""}" data-tl-filter="all">All</button>
              <button type="button" class="tl-filter-pill${drawerState.filter === "bp" ? " active" : ""}" data-tl-filter="bp">Best Picture</button>
              <button type="button" class="tl-filter-pill${drawerState.filter === "unplaced" ? " active" : ""}" data-tl-filter="unplaced">Unplaced</button>
            </div>
          </div>

          <div id="tl-mode-bar" class="tl-mode-bar" hidden>
            <button type="button" class="tl-mode-btn${drawerState.sourceMode === "local" ? " active" : ""}" data-tl-source="local">Archive (${catalog.length.toLocaleString()})</button>
            <button type="button" class="tl-mode-btn${drawerState.sourceMode === "tmdb" ? " active" : ""}" data-tl-source="tmdb">Live TMDB</button>
          </div>

          <details id="tl-tmdb-details" class="tl-tmdb-details">
            <summary>Live TMDB Browse (all releases, e.g. 2026) <span id="tl-tmdb-status" class="tl-tmdb-status">Optional</span></summary>
            <div class="tl-tmdb-body">
              <p class="tl-tmdb-help">Paste a free TMDB API key or Read Access Token to browse every movie released in any year. Saved only in your browser.</p>
              <div class="tl-tmdb-input-row">
                <input id="tl-tmdb-key" type="password" value="${esc(getTmdbKey())}" placeholder="TMDB API key or Bearer token" autocomplete="off" />
                <button type="button" class="tl-tmdb-save-btn" data-tl-save-tmdb>Connect</button>
              </div>
            </div>
          </details>

          <p id="tl-source-note" class="tl-source-note"></p>
        </div>

        <div id="tl-drawer-grid-wrap" class="tl-drawer-grid-wrap">
          <div id="tl-drawer-grid" class="tl-drawer-grid"></div>
          <button type="button" id="tl-load-more" class="tl-load-more-btn" hidden>Show more</button>
        </div>
      </div>
    `;

    dTargetBanner = drawerBody.querySelector("#tl-target-banner");
    dSearchInput = drawerBody.querySelector("#tl-search-input");
    dSearchClear = drawerBody.querySelector("#tl-search-clear");
    dYearSelect = drawerBody.querySelector("#tl-year-select");
    dFilterPills = drawerBody.querySelector("#tl-filter-pills");
    dSourceNote = drawerBody.querySelector("#tl-source-note");
    dGridWrap = drawerBody.querySelector("#tl-drawer-grid-wrap");
    dGrid = drawerBody.querySelector("#tl-drawer-grid");
    dLoadMoreBtn = drawerBody.querySelector("#tl-load-more");
    dTmdbKeyInput = drawerBody.querySelector("#tl-tmdb-key");
    dTmdbStatus = drawerBody.querySelector("#tl-tmdb-status");
    dTmdbDetails = drawerBody.querySelector("#tl-tmdb-details");
    dModeBar = drawerBody.querySelector("#tl-mode-bar");

    dGridWrap?.addEventListener("scroll", () => {
      drawerState.scrollTop = dGridWrap.scrollTop;
    });

    dTargetBanner?.addEventListener("click", (e) => {
      if (e.target.closest("[data-tl-clear-target]")) {
        drawerState.targetTierId = "";
        updateDrawerTargetBanner();
      }
    });

    dSearchInput?.addEventListener("input", () => {
      drawerState.query = dSearchInput.value;
      drawerState.limit = DRAWER_PAGE_SIZE;
      if (dSearchClear) dSearchClear.hidden = !drawerState.query;
      saveState();
      if (drawerState.sourceMode === "tmdb" && getTmdbKey()) {
        clearTimeout(tmdbDebounce);
        tmdbDebounce = setTimeout(() => fetchTmdbMovies({ append: false }), 280);
      } else {
        renderDrawerGrid(true);
      }
    });

    dSearchClear?.addEventListener("click", () => {
      drawerState.query = "";
      drawerState.limit = DRAWER_PAGE_SIZE;
      if (dSearchInput) dSearchInput.value = "";
      dSearchClear.hidden = true;
      saveState();
      if (drawerState.sourceMode === "tmdb" && getTmdbKey()) {
        fetchTmdbMovies({ append: false });
      } else {
        renderDrawerGrid(true);
      }
    });

    dYearSelect?.addEventListener("change", () => {
      drawerState.year = dYearSelect.value;
      drawerState.limit = DRAWER_PAGE_SIZE;
      saveState();
      if (drawerState.sourceMode === "tmdb" && getTmdbKey()) {
        fetchTmdbMovies({ append: false });
      } else {
        renderDrawerGrid(true);
      }
    });

    dFilterPills?.addEventListener("click", (e) => {
      const btn = e.target.closest("[data-tl-filter]");
      if (!btn) return;
      drawerState.filter = btn.dataset.tlFilter;
      drawerState.limit = DRAWER_PAGE_SIZE;
      dFilterPills.querySelectorAll("[data-tl-filter]").forEach((el) => {
        el.classList.toggle("active", el.dataset.tlFilter === drawerState.filter);
      });
      saveState();
      renderDrawerGrid(true);
    });

    dModeBar?.addEventListener("click", (e) => {
      const btn = e.target.closest("[data-tl-source]");
      if (!btn) return;
      drawerState.sourceMode = btn.dataset.tlSource;
      updateDrawerSourceModeUI();
      if (drawerState.sourceMode === "tmdb" && getTmdbKey() && drawerState.tmdbResults.length === 0) {
        fetchTmdbMovies({ append: false });
      } else {
        renderDrawerGrid(true);
      }
    });

    drawerBody.querySelector("[data-tl-save-tmdb]")?.addEventListener("click", () => {
      const key = (dTmdbKeyInput?.value || "").trim();
      setTmdbKey(key);
      if (key) {
        drawerState.sourceMode = "tmdb";
        updateDrawerSourceModeUI();
        if (dTmdbDetails) dTmdbDetails.open = false;
        fetchTmdbMovies({ append: false });
        showToast("Connected to TMDB live movie search");
      } else {
        drawerState.sourceMode = "local";
        drawerState.tmdbResults = [];
        updateDrawerSourceModeUI();
        renderDrawerGrid(true);
        showToast("Cleared TMDB key");
      }
    });

    dLoadMoreBtn?.addEventListener("click", () => {
      if (drawerState.sourceMode === "tmdb" && getTmdbKey()) {
        if (!drawerState.tmdbLoading) fetchTmdbMovies({ append: true });
      } else {
        drawerState.limit += DRAWER_PAGE_SIZE;
        renderDrawerGrid(false);
      }
    });

    // Click poster in drawer -> tier picker popup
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

    // Start drag from drawer poster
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
    updateDrawerSourceModeUI();
    if (drawerState.sourceMode === "tmdb" && getTmdbKey()) {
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
      // Short press-and-hold on touch inside the drawer lets vertical scrolling stay silky-smooth
      holdTimer = setTimeout(() => {
        if (drag && !drag.active) activateDrag();
      }, 220);
    }

    window.addEventListener("pointermove", onPointerMove, { passive: false });
    window.addEventListener("pointerup", onPointerUp);
    window.addEventListener("pointercancel", onPointerCancel);
    window.addEventListener("keydown", onDragKeyDown);
  }

  function activateDrag() {
    if (!drag || drag.active) return;
    clearTimeout(holdTimer);
    drag.active = true;

    // Create floating ghost following pointer
    const ghost = document.createElement("div");
    ghost.className = "tl-drag-ghost";
    ghost.innerHTML = drag.movie.poster
      ? `<img src="${esc(posterUrl(drag.movie.poster))}" alt="" referrerpolicy="no-referrer" />`
      : `<div class="tl-poster-fallback">${esc(drag.movie.title)}</div>`;
    ghost.style.left = `${drag.lastX}px`;
    ghost.style.top = `${drag.lastY}px`;
    document.body.appendChild(ghost);
    drag.ghostEl = ghost;

    // Create live translucent snap preview card that sits in the hovered tier row
    const preview = document.createElement("div");
    preview.className = "tl-poster-card tl-drop-preview";
    preview.innerHTML = drag.movie.poster
      ? `<img src="${esc(posterUrl(drag.movie.poster))}" alt="" referrerpolicy="no-referrer" />`
      : `<div class="tl-poster-fallback">${esc(drag.movie.title)}</div>`;
    drag.previewEl = preview;

    if (drag.fromDrawer) {
      // Temporarily slide drawer out of the way so user sees full board while dragging
      document.body.classList.add("tl-dragging-from-drawer");
    } else if (drag.sourceEl) {
      drag.sourceEl.classList.add("tl-dragging-origin");
    }
    document.body.classList.add("tl-is-dragging");
    updateHoverPreview(drag.lastX, drag.lastY);
  }

  function updateHoverPreview(x, y) {
    if (!drag || !drag.active || !drag.previewEl) return;
    const elsAtPoint = document.elementsFromPoint(x, y);
    let targetRow = null;
    for (const el of elsAtPoint) {
      if (el.classList?.contains("tl-tier-items")) {
        targetRow = el;
        break;
      }
      const parentRow = el.closest?.(".tl-tier-items");
      if (parentRow) {
        targetRow = parentRow;
        break;
      }
    }

    // Clear previous hover highlight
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

    // Gather existing real poster cards in this row (excluding preview & source origin)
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

    // Only move DOM node if position actually changed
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
        // Vertical scroll gesture -> cancel drag so drawer scrolls naturally
        if (Math.abs(dy) > 10 && Math.abs(dy) > Math.abs(dx) * 1.15) {
          cancelDrag();
          return;
        }
        // Horizontal drag left out of drawer -> start drag immediately
        if (dx < -12) {
          activateDrag();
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
      suppressClickUntil = Date.now() + 260;
      const didDrop = Boolean(finished.dropTierId);
      const targetTierId = finished.dropTierId;
      const targetIdx = finished.dropIndex;
      const movie = finished.movie;
      const fromDrawer = finished.fromDrawer;
      const savedScrollTop = finished.savedScrollTop;

      cleanupDragDOM(finished);
      drag = null;

      if (didDrop && targetTierId) {
        // Compute exact index taking into account whether it was in the same tier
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
    cancelDrag();
  }

  function onDragKeyDown(e) {
    if (e.key === "Escape" && drag?.active) {
      e.preventDefault();
      cancelDrag();
    }
  }

  function cleanupDragDOM(d) {
    d?.ghostEl?.remove();
    d?.previewEl?.remove();
    d?.sourceEl?.classList.remove("tl-dragging-origin");
    stage.querySelectorAll(".tl-tier-items.is-drag-over").forEach((el) => {
      el.classList.remove("is-drag-over");
    });
    document.body.classList.remove("tl-dragging-from-drawer", "tl-is-dragging");
    window.removeEventListener("pointermove", onPointerMove);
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
  function loadCorsImage(url, timeoutMs = 6000) {
    return new Promise((resolve) => {
      if (!url) {
        resolve(null);
        return;
      }
      const img = new Image();
      img.crossOrigin = "anonymous";
      const timer = setTimeout(() => resolve(null), timeoutMs);
      img.onload = () => {
        clearTimeout(timer);
        resolve(img);
      };
      img.onerror = () => {
        clearTimeout(timer);
        resolve(null);
      };
      img.src = url;
    });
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

    // Background gradient
    const bgGrad = ctx.createLinearGradient(0, 0, width, height);
    bgGrad.addColorStop(0, "#0c0d14");
    bgGrad.addColorStop(1, "#141624");
    ctx.fillStyle = bgGrad;
    ctx.fillRect(0, 0, width, height);

    // Header title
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

    // Preload all placed posters in parallel
    const allItems = tlState.tiers.flatMap((t) => t.items);
    const imgEntries = await Promise.all(
      allItems.map(async (it) => [it.id, await loadCorsImage(posterUrl(it.poster))])
    );
    const imgMap = new Map(imgEntries);

    // Draw rows
    let curY = headerH;
    for (const { tier, height: rowH } of rowMetrics) {
      // Tier label box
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

      // Tier items lane
      const laneX = padX + labelW + itemGap;
      roundRect(ctx, laneX, curY, laneW, rowH, 12);
      ctx.fillStyle = "rgba(255, 255, 255, 0.04)";
      ctx.fill();
      ctx.strokeStyle = "rgba(255, 255, 255, 0.08)";
      ctx.lineWidth = 1.5;
      ctx.stroke();

      // Posters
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
          // Cover-crop to 2:3 ratio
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

    // Footer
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

  // Inline rename commit/cancel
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

  // Live color picker
  stage.addEventListener("input", (e) => {
    const picker = e.target.closest?.("[data-tl-color]");
    if (!picker) return;
    const tierId = picker.dataset.tlColor;
    const tier = tlState.tiers.find((t) => t.id === tierId);
    if (!tier) return;
    tier.color = picker.value;
    const row = picker.closest(".tl-tier-row");
    const labelBox = row?.querySelector(".tl-tier-label");
    const labelBtn = row?.querySelector(".tl-tier-label-btn, .tl-rename-input");
    const swatch = picker.closest(".tl-color-btn");
    const fg = textColorForBg(tier.color);
    if (labelBox) {
      labelBox.style.background = tier.color;
      labelBox.style.color = fg;
    }
    if (labelBtn) labelBtn.style.color = fg;
    if (swatch) swatch.style.background = tier.color;
    saveState();
    if (drawerMounted) {
      updateDrawerTargetBanner();
      refreshDrawerBadges();
    }
  });

  // Drag placed posters to reorder or move between tiers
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
      refreshDrawerBadges();
    }
    if (onSyncSticky) onSyncSticky();
  }

  function reset() {
    renderAll();
  }

  function clearFilters() {
    drawerState.query = "";
    drawerState.year = "All";
    drawerState.filter = "all";
    drawerState.limit = DRAWER_PAGE_SIZE;
    if (dSearchInput) dSearchInput.value = "";
    if (dSearchClear) dSearchClear.hidden = true;
    if (dYearSelect) dYearSelect.value = "All";
    dFilterPills?.querySelectorAll("[data-tl-filter]").forEach((el) => {
      el.classList.toggle("active", el.dataset.tlFilter === "all");
    });
    saveState();
    renderDrawerGrid(true);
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
