const CATEGORIES = ["All", "Movies", "Directors & Actors", "TV & Animation", "Gaming", "Misc"];
const RANK_FILTERS = [
  { id: "1", label: "1st Place", title: "1st Place Rankings", cls: "sf-rank-1" },
  { id: "2", label: "2nd Place", title: "2nd Place Rankings", cls: "sf-rank-2" },
  { id: "3", label: "3rd Place", title: "3rd Place Rankings", cls: "sf-rank-3" },
  { id: "last", label: "Last Place", title: "Last Place Rankings", cls: "sf-rank-last" },
];
const TMDB_BASE = "https://image.tmdb.org/t/p/w185";

function esc(str) {
  return String(str ?? "")
    .replace(/&/g, "&amp;")
    .replace(/</g, "&lt;")
    .replace(/>/g, "&gt;")
    .replace(/"/g, "&quot;")
    .replace(/'/g, "&#39;");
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
  return `${TMDB_BASE}${path}`;
}

function extractYear(airDate) {
  const m = String(airDate || "").match(/\b(19|20)\d{2}\b/);
  return m ? m[0] : "";
}

export function createSchaffrillasController({
  stage,
  controls,
  drawerBody,
  summaryEl,
  resultCountEl,
  backBtn,
  onOpenLightbox,
  onSyncSticky,
  onHashChange,
}) {
  let loaded = false;
  let loadPromise = null;
  let videos = [];
  let availableYears = [];
  let videoById = new Map();
  let crossIndex = new Map(); // normTitle -> [{ videoId, videoTitle, sectionName, rank, isLast }]

  const sfState = {
    year: "All",
    category: "All",
    rankFilter: "", // "" | "1" | "2" | "3" | "last"
    search: "",
    selectedVideoId: "",
    selectedSectionIdx: 0,
    order: "asc", // "asc" (#1 -> Last) or "desc" (Last -> #1)
  };
  let expandedKey = null;
  const history = [];

  function pushHistory() {
    history.push({
      year: sfState.year,
      category: sfState.category,
      rankFilter: sfState.rankFilter,
      search: sfState.search,
      selectedVideoId: sfState.selectedVideoId,
      selectedSectionIdx: sfState.selectedSectionIdx,
      order: sfState.order,
    });
    if (history.length > 30) history.shift();
    updateBackBtn();
  }

  function updateBackBtn() {
    if (!backBtn) return;
    backBtn.hidden = history.length === 0 && !sfState.selectedVideoId;
  }

  function buildCrossIndex() {
    crossIndex.clear();
    for (const v of videos) {
      for (const sec of v.sections || []) {
        for (const it of sec.items || []) {
          const nk = normKey(it.title);
          if (!nk || nk.length < 3) continue;
          if (!crossIndex.has(nk)) crossIndex.set(nk, []);
          crossIndex.get(nk).push({
            videoId: v.id,
            videoTitle: v.title,
            sectionName: sec.name,
            rank: it.rank,
            isLast: Boolean(it.isLast),
          });
        }
      }
    }
  }

  async function ensureLoaded() {
    if (loaded) return;
    if (loadPromise) return loadPromise;
    stage.innerHTML = `<div class="status-box">Loading Schaffrillas rankings…</div>`;
    loadPromise = fetch("./schaffrillas-data.json?v=20261222j")
      .then((res) => {
        if (!res.ok) throw new Error(`HTTP ${res.status}`);
        return res.json();
      })
      .then((payload) => {
        videos = Array.isArray(payload.videos) ? payload.videos : [];
        const yrSet = new Set();
        for (const v of videos) {
          v.year = extractYear(v.airDate);
          if (v.year) yrSet.add(v.year);
        }
        availableYears = Array.from(yrSet).sort((a, b) => Number(b) - Number(a));
        videoById = new Map(videos.map((v) => [v.id, v]));
        buildCrossIndex();
        loaded = true;
      })
      .catch((err) => {
        loadPromise = null;
        throw err;
      });
    return loadPromise;
  }

  function mountDrawer() {
    if (!drawerBody) return;
    drawerBody.innerHTML = `
      <div class="drawer-columns">
        <div class="wheel-col">
          <div class="wheel-col-label"><span>Years</span></div>
          <div id="sf-year-rail" class="drawer-list" role="tablist" aria-label="Years"></div>
        </div>
        <div class="wheel-col">
          <div class="wheel-col-label"><span>Category</span></div>
          <div id="sf-cat-rail" class="drawer-list" role="tablist" aria-label="Categories"></div>
        </div>
        <div class="wheel-col wheel-col-wide">
          <div class="wheel-col-label"><span>Videos</span></div>
          <div id="sf-video-rail" class="drawer-list" role="tablist" aria-label="Videos"></div>
        </div>
      </div>
      <div class="drawer-extras">
        <div class="sf-drawer-group sf-placement-group">
          <div class="sf-placement-header">
            <span class="sf-drawer-label">Placement</span>
            <button id="sf-rank-clear" class="sf-rank-clear-btn" type="button" ${sfState.rankFilter ? "" : "hidden"}>Clear</button>
          </div>
          <div id="sf-rank-pills" class="sf-rank-pills" role="group" aria-label="Filter by ranking placement"></div>
        </div>
        <div class="search-wrap">
          <form id="sf-search-form" class="toolbar">
            <label class="search-box">
              <span class="search-icon" aria-hidden="true">⌕</span>
              <input id="sf-search-input" type="search" placeholder="Search videos or ranked items…" value="${esc(sfState.search)}" autocomplete="off" />
              <button id="sf-search-clear" class="search-clear-btn" type="button" ${sfState.search ? "" : "hidden"}>Clear Search</button>
            </label>
            <button class="search-submit-btn" type="submit">Search</button>
          </form>
        </div>
      </div>
    `;

    const form = drawerBody.querySelector("#sf-search-form");
    const input = drawerBody.querySelector("#sf-search-input");
    const clearBtn = drawerBody.querySelector("#sf-search-clear");

    if (form) {
      form.addEventListener("submit", (e) => {
        e.preventDefault();
        if (input) sfState.search = input.value;
        updateDrawerRails();
        renderAll();
        if (onHashChange) onHashChange();
        document.getElementById("dock-backdrop")?.click();
      });
    }
    if (input) {
      input.addEventListener("input", () => {
        sfState.search = input.value;
        if (clearBtn) clearBtn.hidden = !sfState.search;
        updateDrawerRails();
        renderAll();
        if (onHashChange) onHashChange();
      });
    }
    if (clearBtn) {
      clearBtn.addEventListener("click", () => {
        sfState.search = "";
        if (input) input.value = "";
        clearBtn.hidden = true;
        updateDrawerRails();
        renderAll();
        if (onHashChange) onHashChange();
      });
    }

    drawerBody.querySelector("#sf-year-rail")?.addEventListener("click", (e) => {
      const btn = e.target.closest("[data-sf-year]");
      if (!btn) return;
      sfState.year = btn.dataset.sfYear;
      if (sfState.selectedVideoId) {
        pushHistory();
        sfState.selectedVideoId = "";
        sfState.selectedSectionIdx = 0;
        expandedKey = null;
      }
      updateDrawerRails();
      renderAll();
      if (onHashChange) onHashChange();
    });

    drawerBody.querySelector("#sf-cat-rail")?.addEventListener("click", (e) => {
      const btn = e.target.closest("[data-sf-cat]");
      if (!btn) return;
      sfState.category = btn.dataset.sfCat;
      if (sfState.selectedVideoId) {
        pushHistory();
        sfState.selectedVideoId = "";
        sfState.selectedSectionIdx = 0;
        expandedKey = null;
      }
      updateDrawerRails();
      renderAll();
      if (onHashChange) onHashChange();
    });

    drawerBody.querySelector("#sf-rank-pills")?.addEventListener("click", (e) => {
      const btn = e.target.closest("[data-sf-rank]");
      if (!btn) return;
      const next = btn.dataset.sfRank;
      const prevRank = sfState.rankFilter;
      sfState.rankFilter = prevRank === next ? "" : next;
      if (sfState.selectedVideoId) {
        pushHistory();
        sfState.selectedVideoId = "";
        sfState.selectedSectionIdx = 0;
      }
      expandedKey = null;
      updateDrawerRails();
      renderAll();
      if (onHashChange) onHashChange();
    });

    drawerBody.querySelector("#sf-rank-clear")?.addEventListener("click", () => {
      if (!sfState.rankFilter) return;
      sfState.rankFilter = "";
      expandedKey = null;
      updateDrawerRails();
      renderAll();
      if (onHashChange) onHashChange();
    });

    drawerBody.querySelector("#sf-video-rail")?.addEventListener("click", (e) => {
      const btn = e.target.closest("[data-sf-vid]");
      if (!btn) return;
      selectVideo(btn.dataset.sfVid, 0);
      document.getElementById("dock-backdrop")?.click();
    });

    updateDrawerRails();
  }

  function updateDrawerRails() {
    if (!drawerBody) return;
    const yearRail = drawerBody.querySelector("#sf-year-rail");
    const catRail = drawerBody.querySelector("#sf-cat-rail");
    const videoRail = drawerBody.querySelector("#sf-video-rail");
    const rankPills = drawerBody.querySelector("#sf-rank-pills");
    const rankClear = drawerBody.querySelector("#sf-rank-clear");

    if (yearRail) {
      const yrOpts = ["All", ...availableYears];
      yearRail.innerHTML = yrOpts
        .map(
          (yr) =>
            `<button type="button" class="pill${sfState.year === yr ? " active" : ""}" data-sf-year="${esc(yr)}">${yr === "All" ? "All Years" : esc(yr)}</button>`
        )
        .join("");
    }

    if (catRail) {
      catRail.innerHTML = CATEGORIES.map(
        (cat) =>
          `<button type="button" class="pill${sfState.category === cat ? " active" : ""}" data-sf-cat="${esc(cat)}">${esc(cat)}</button>`
      ).join("");
    }

    if (rankPills) {
      rankPills.innerHTML = RANK_FILTERS.map(
        (rf) =>
          `<button type="button" class="sf-rank-filter-pill ${rf.cls}${sfState.rankFilter === rf.id ? " active" : ""}" data-sf-rank="${esc(rf.id)}" aria-pressed="${sfState.rankFilter === rf.id}">${esc(rf.label)}</button>`
      ).join("");
    }
    if (rankClear) {
      rankClear.hidden = !sfState.rankFilter;
    }

    if (videoRail) {
      const filtered = getFilteredVideos();
      videoRail.innerHTML = filtered.length
        ? filtered
            .map(
              (v) =>
                `<button type="button" class="pill${sfState.selectedVideoId === v.id ? " active" : ""}" data-sf-vid="${esc(v.id)}">${esc(v.title)}</button>`
            )
            .join("")
        : `<span class="sf-drawer-empty">No matching videos</span>`;
    }
  }

  function updateDrawerList() {
    updateDrawerRails();
  }

  function getFilteredVideos() {
    const q = sfState.search.trim().toLowerCase();
    return videos.filter((v) => {
      if (sfState.year !== "All" && v.year !== sfState.year) return false;
      if (sfState.category !== "All" && v.category !== sfState.category) return false;
      if (!q) return true;
      if (v.title.toLowerCase().includes(q) || v.category.toLowerCase().includes(q)) return true;
      return (v.sections || []).some((s) =>
        (s.items || []).some((it) => it.title.toLowerCase().includes(q))
      );
    });
  }

  function getCrossItemMatches(q) {
    const ql = q.trim().toLowerCase();
    if (!ql || ql.length < 2) return [];
    const hits = [];
    for (const v of videos) {
      if (sfState.year !== "All" && v.year !== sfState.year) continue;
      if (sfState.category !== "All" && v.category !== sfState.category) continue;
      for (let si = 0; si < (v.sections || []).length; si++) {
        const sec = v.sections[si];
        for (const it of sec.items || []) {
          if (it.title.toLowerCase().includes(ql)) {
            hits.push({
              video: v,
              sectionIdx: si,
              sectionName: sec.name,
              item: it,
            });
          }
        }
      }
    }
    return hits.slice(0, 80);
  }

  function matchesRankFilter(item) {
    if (sfState.rankFilter === "1") return item.rank === 1;
    if (sfState.rankFilter === "2") return item.rank === 2;
    if (sfState.rankFilter === "3") return item.rank === 3;
    if (sfState.rankFilter === "last") return Boolean(item.isLast);
    return false;
  }

  function getRankFilterItems() {
    if (!sfState.rankFilter) return [];
    const q = sfState.search.trim().toLowerCase();
    const hits = [];
    for (const v of videos) {
      if (sfState.year !== "All" && v.year !== sfState.year) continue;
      if (sfState.category !== "All" && v.category !== sfState.category) continue;
      const vidMatches = !q || v.title.toLowerCase().includes(q) || v.category.toLowerCase().includes(q);
      for (let si = 0; si < (v.sections || []).length; si++) {
        const sec = v.sections[si];
        for (const it of sec.items || []) {
          if (!matchesRankFilter(it)) continue;
          if (!vidMatches && !it.title.toLowerCase().includes(q)) continue;
          hits.push({
            video: v,
            sectionIdx: si,
            sectionName: sec.name,
            item: it,
          });
        }
      }
    }
    return hits;
  }

  function selectVideo(id, sectionIdx = 0) {
    if (!videoById.has(id)) return;
    if (sfState.selectedVideoId !== id || sfState.selectedSectionIdx !== sectionIdx) {
      pushHistory();
    }
    sfState.selectedVideoId = id;
    sfState.selectedSectionIdx = sectionIdx;
    expandedKey = null;
    updateDrawerList();
    renderAll();
    updateBackBtn();
    if (onHashChange) onHashChange();
    window.scrollTo({ top: 0, behavior: "smooth" });
  }

  function rankClass(rank, isLast) {
    if (rank === 1) return "sf-rank-1";
    if (rank === 2) return "sf-rank-2";
    if (rank === 3) return "sf-rank-3";
    if (isLast) return "sf-rank-last";
    return "";
  }

  function renderSummary() {
    if (!summaryEl) return;
    if (sfState.selectedVideoId && videoById.has(sfState.selectedVideoId)) {
      const v = videoById.get(sfState.selectedVideoId);
      summaryEl.textContent = v.title;
      if (resultCountEl) {
        resultCountEl.textContent = `${v.itemCount} ranked items • ${v.category}`;
      }
      return;
    }
    const q = sfState.search.trim();
    if (sfState.rankFilter) {
      const rfMeta = RANK_FILTERS.find((r) => r.id === sfState.rankFilter);
      const hits = getRankFilterItems();
      const parts = [];
      if (sfState.year !== "All") parts.push(sfState.year);
      if (sfState.category !== "All") parts.push(sfState.category);
      parts.push(rfMeta ? rfMeta.title : "Rankings");
      summaryEl.textContent = q ? `${parts.join(" • ")} • “${q}”` : parts.join(" • ");
      if (resultCountEl) {
        const videoCount = new Set(hits.map((h) => h.video.id)).size;
        resultCountEl.textContent = `${hits.length} items across ${videoCount} videos`;
      }
      return;
    }
    const filtered = getFilteredVideos();
    const yrLabel = sfState.year === "All" ? "" : sfState.year;
    const catLabel = sfState.category === "All" ? "All Ranking Videos" : sfState.category;
    summaryEl.textContent = q
      ? `Search: “${q}”`
      : yrLabel
        ? `${yrLabel} • ${catLabel}`
        : catLabel;
    if (resultCountEl) {
      const totalItems = filtered.reduce((acc, v) => acc + v.itemCount, 0);
      resultCountEl.textContent = `${filtered.length} videos • ${totalItems.toLocaleString()} items`;
    }
  }

  function renderCategoryBar() {
    return `<div class="sf-cat-bar" role="tablist" aria-label="Filter ranking categories">
      ${CATEGORIES.map(
        (cat) =>
          `<button type="button" role="tab" aria-selected="${sfState.category === cat}" class="sf-cat-pill${sfState.category === cat ? " active" : ""}" data-sf-cat="${esc(cat)}">${esc(cat)}</button>`
      ).join("")}
    </div>`;
  }

  function renderDirectory() {
    const q = sfState.search.trim();
    const filteredVideos = getFilteredVideos();
    const itemHits = q ? getCrossItemMatches(q) : [];

    let hitsHtml = "";
    if (q && itemHits.length) {
      hitsHtml = `
        <div class="section-banner sf-section-banner">
          <span>Matching Items</span>
          <span class="section-count">${itemHits.length}${itemHits.length === 80 ? "+" : ""}</span>
        </div>
        <div class="sf-hit-list">
          ${itemHits
            .map(({ video, sectionIdx, sectionName, item }) => {
              const rCls = rankClass(item.rank, item.isLast);
              const imgHtml = item.poster
                ? `<img class="card-poster sf-thumb" src="${esc(posterUrl(item.poster))}" alt="${esc(item.title)}" loading="lazy" decoding="async" data-action="poster" data-poster-path="${esc(item.poster)}" data-poster-title="${esc(item.title)}" />`
                : `<span class="sf-rank-badge ${rCls}">#${item.rank}</span>`;
              return `<button type="button" class="nominee-card sf-card sf-hit-card" data-sf-vid="${esc(video.id)}" data-sf-sec="${sectionIdx}">
                <div class="sf-hit-main">
                  ${imgHtml}
                  <div class="sf-hit-body">
                    <div class="sf-hit-top">
                      <span class="sf-rank-pill ${rCls}">#${item.rank}${item.isLast ? " · LAST" : ""}</span>
                      ${item.rating ? `<span class="sf-rating-pill">${esc(item.rating)}</span>` : ""}
                    </div>
                    <h3 class="card-title">${esc(item.title)}</h3>
                    <p class="card-sub">${esc(video.title)}${sectionName && sectionName !== "Ranking" ? ` › ${esc(sectionName)}` : ""}</p>
                  </div>
                </div>
              </button>`;
            })
            .join("")}
        </div>
      `;
    }

    const cardsHtml = filteredVideos.length
      ? filteredVideos
          .map((v) => {
            const firstSec = (v.sections || [])[0];
            const previewTop = firstSec?.items?.[0]?.title || "";
            const metaParts = [v.airDate, v.runtime, `${v.itemCount} items`].filter(Boolean);
            return `<button type="button" class="nominee-card sf-video-card" data-sf-vid="${esc(v.id)}">
              <div class="card-eyebrow">
                <span class="card-year sf-cat-tag">${esc(v.category)}</span>
                <span class="badge sf-count-badge">${v.itemCount} ranked</span>
              </div>
              <h3 class="card-title sf-video-title">${esc(v.title)}</h3>
              <p class="card-sub">${esc(metaParts.join(" • "))}</p>
              ${previewTop ? `<p class="sf-video-peek">#1: ${esc(previewTop)}</p>` : ""}
            </button>`;
          })
          .join("")
      : `<div class="status-box">No ranking videos match your current filter.</div>`;

    stage.innerHTML = `
      ${renderCategoryBar()}
      ${hitsHtml}
      <div class="section-banner sf-section-banner">
        <span>${sfState.category === "All" ? "All Ranking Videos" : esc(sfState.category)}</span>
        <span class="section-count">${filteredVideos.length}</span>
      </div>
      <div class="sf-video-grid">${cardsHtml}</div>
    `;
  }

  function renderRankFilterView() {
    const rfMeta = RANK_FILTERS.find((r) => r.id === sfState.rankFilter);
    const hits = getRankFilterItems();
    const bannerTitle = rfMeta ? rfMeta.title : "Filtered Rankings";

    const listHtml = hits.length
      ? hits
          .map(({ video, sectionIdx, sectionName, item }) => {
            const nk = normKey(item.title);
            const rCls = rankClass(item.rank, item.isLast);
            const key = `rf:${video.id}:${sectionIdx}:${item.rank}`;
            const isExpanded = expandedKey === key;

            const others = (crossIndex.get(nk) || []).filter((ref) => ref.videoId !== video.id);
            const crossHtml = others.length
              ? `<div class="sf-detail-section">
                  <div class="sf-detail-label">Also Ranked In</div>
                  <div class="sf-cross-links">
                    ${others
                      .slice(0, 6)
                      .map(
                        (ref) =>
                          `<button type="button" class="person-chip sf-cross-chip" data-sf-jump="${esc(ref.videoId)}" title="Ranked #${ref.rank} in ${esc(ref.videoTitle)}">#${ref.rank} in ${esc(ref.videoTitle.replace(/^Every\s+/i, "").replace(/\s+Ranked$/i, ""))}</button>`
                      )
                      .join("")}
                    ${others.length > 6 ? `<span class="sf-cross-more">+${others.length - 6} more</span>` : ""}
                  </div>
                </div>`
              : "";

            const imgHtml = item.poster
              ? `<img class="card-poster sf-thumb" src="${esc(posterUrl(item.poster))}" alt="${esc(item.title)}" referrerpolicy="no-referrer" loading="lazy" decoding="async" onerror="this.remove();" data-action="poster" data-poster-path="${esc(item.poster)}" data-poster-title="${esc(item.title)}" />`
              : "";

            const rationaleText = item.summary
              ? `“${item.summary}”`
              : item.postVideo
                ? "Added after the original video release (no script segment)."
                : "No script excerpt available for this entry.";

            const pointsHtml =
              Array.isArray(item.points) && item.points.length
                ? `<div class="sf-detail-section">
                    <div class="sf-detail-label">Main Points</div>
                    <ul class="sf-points-list">
                      ${item.points.map((pt) => `<li>${esc(pt)}</li>`).join("")}
                    </ul>
                  </div>`
                : "";

            const secSuffix =
              sectionName && sectionName !== "Ranking" && sectionName !== "Ranking (from script)"
                ? ` › ${sectionName}`
                : "";
            const sourceMeta = [video.title + secSuffix, video.year].filter(Boolean).join(" • ");

            return `<div role="button" tabindex="0" aria-expanded="${isExpanded}" class="nominee-card sf-card sf-item-card${item.rank === 1 ? " sf-top-pick" : ""}${item.isLast ? " sf-last-pick" : ""}${item.postVideo ? " sf-post-video" : ""}${isExpanded ? " expanded" : ""}" data-sf-expand="${esc(key)}">
              <div class="sf-item-row">
                <div class="sf-rank-col">
                  <span class="sf-rank-badge ${rCls}">#${item.rank}</span>
                  ${item.isLast ? `<span class="sf-last-tag">LAST</span>` : ""}
                </div>
                ${imgHtml}
                <div class="sf-item-body">
                  <div class="sf-item-title-row">
                    <h3 class="card-title sf-item-title">${esc(item.title)}</h3>
                    <div class="sf-item-pills">
                      ${item.rating ? `<span class="sf-rating-pill">${esc(item.rating)}</span>` : ""}
                      ${item.postVideo ? `<span class="sf-post-pill" title="Added after the original video release">Post-video</span>` : ""}
                    </div>
                  </div>
                  <p class="card-sub sf-rf-source">${esc(sourceMeta)}</p>
                </div>
              </div>
              <div class="card-details">
                <div class="card-details-inner">
                  <div class="card-details-content sf-details-content">
                    <div class="sf-rationale">${esc(rationaleText)}</div>
                    ${pointsHtml}
                    ${item.note ? `<div class="sf-item-note-detail">${esc(item.note)}</div>` : ""}
                    ${crossHtml}
                    <div class="sf-detail-section">
                      <button type="button" class="view-full-link sf-ext-link sf-jump-list-btn" data-sf-jump="${esc(video.id)}" data-sf-jump-sec="${sectionIdx}">View full ranking →</button>
                    </div>
                  </div>
                </div>
              </div>
            </div>`;
          })
          .join("")
      : `<div class="status-box">No ${esc(bannerTitle.toLowerCase())} match your current filter.</div>`;

    stage.innerHTML = `
      ${renderCategoryBar()}
      <div class="section-banner sf-section-banner">
        <span>${esc(bannerTitle)}</span>
        <span class="section-count">${hits.length}</span>
      </div>
      <div class="sf-item-list">${listHtml}</div>
    `;
  }

  function renderVideoDetail() {
    const v = videoById.get(sfState.selectedVideoId);
    if (!v) {
      sfState.selectedVideoId = "";
      renderDirectory();
      return;
    }
    const sections = v.sections || [];
    const secIdx = Math.min(sfState.selectedSectionIdx, Math.max(0, sections.length - 1));
    const sec = sections[secIdx];
    const rawItems = sec?.items || [];
    const items = sfState.order === "desc" ? [...rawItems].reverse() : rawItems;

    const tabsHtml =
      sections.length > 1
        ? `<div class="sf-sec-tabs">
            ${sections
              .map(
                (s, i) =>
                  `<button type="button" class="sf-sec-tab${i === secIdx ? " active" : ""}" data-sf-sec-tab="${i}">${esc(s.name)} <span class="sf-tab-count">${s.items.length}</span></button>`
              )
              .join("")}
          </div>`
        : "";

    const metaParts = [v.category, v.airDate, v.runtime, `${rawItems.length} entries`].filter(Boolean);

    const listHtml = items
      .map((it) => {
        const nk = normKey(it.title);
        const rCls = rankClass(it.rank, it.isLast);
        const key = `${v.id}:${secIdx}:${it.rank}`;
        const isExpanded = expandedKey === key;

        const others = (crossIndex.get(nk) || []).filter((ref) => ref.videoId !== v.id);
        const crossHtml = others.length
          ? `<div class="sf-detail-section">
              <div class="sf-detail-label">Also Ranked In</div>
              <div class="sf-cross-links">
                ${others
                  .slice(0, 6)
                  .map(
                    (ref) =>
                      `<button type="button" class="person-chip sf-cross-chip" data-sf-jump="${esc(ref.videoId)}" title="Ranked #${ref.rank} in ${esc(ref.videoTitle)}">#${ref.rank} in ${esc(ref.videoTitle.replace(/^Every\s+/i, "").replace(/\s+Ranked$/i, ""))}</button>`
                  )
                  .join("")}
                ${others.length > 6 ? `<span class="sf-cross-more">+${others.length - 6} more</span>` : ""}
              </div>
            </div>`
          : "";

        const imgHtml = it.poster
          ? `<img class="card-poster sf-thumb" src="${esc(posterUrl(it.poster))}" alt="${esc(it.title)}" referrerpolicy="no-referrer" loading="lazy" decoding="async" onerror="this.remove();" data-action="poster" data-poster-path="${esc(it.poster)}" data-poster-title="${esc(it.title)}" />`
          : "";

        const rationaleText = it.summary
          ? `“${it.summary}”`
          : it.postVideo
            ? "Added after the original video release (no script segment)."
            : "No script excerpt available for this entry.";

        const pointsHtml =
          Array.isArray(it.points) && it.points.length
            ? `<div class="sf-detail-section">
                <div class="sf-detail-label">Main Points</div>
                <ul class="sf-points-list">
                  ${it.points.map((pt) => `<li>${esc(pt)}</li>`).join("")}
                </ul>
              </div>`
            : "";

        const hasDetails = Boolean(it.summary || (it.points && it.points.length) || it.note || it.postVideo || others.length);

        return `<div role="button" tabindex="0" aria-expanded="${isExpanded}" class="nominee-card sf-card sf-item-card${it.rank === 1 ? " sf-top-pick" : ""}${it.isLast ? " sf-last-pick" : ""}${it.postVideo ? " sf-post-video" : ""}${isExpanded ? " expanded" : ""}" data-sf-expand="${esc(key)}">
          <div class="sf-item-row">
            <div class="sf-rank-col">
              <span class="sf-rank-badge ${rCls}">#${it.rank}</span>
              ${it.isLast ? `<span class="sf-last-tag">LAST</span>` : ""}
            </div>
            ${imgHtml}
            <div class="sf-item-body">
              <div class="sf-item-title-row">
                <h3 class="card-title sf-item-title">${esc(it.title)}</h3>
                <div class="sf-item-pills">
                  ${it.rating ? `<span class="sf-rating-pill">${esc(it.rating)}</span>` : ""}
                  ${it.postVideo ? `<span class="sf-post-pill" title="Added after the original video release">Post-video</span>` : ""}
                </div>
              </div>
            </div>
          </div>
          ${
            hasDetails
              ? `<div class="card-details">
                  <div class="card-details-inner">
                    <div class="card-details-content sf-details-content">
                      <div class="sf-rationale">${esc(rationaleText)}</div>
                      ${pointsHtml}
                      ${it.note ? `<div class="sf-item-note-detail">${esc(it.note)}</div>` : ""}
                      ${crossHtml}
                    </div>
                  </div>
                </div>`
              : ""
          }
        </div>`;
      })
      .join("");

    stage.innerHTML = `
      <div class="sf-video-hero">
        <div class="sf-hero-top">
          <div>
            <p class="sf-hero-meta">${esc(metaParts.join(" • "))}</p>
            <h2 class="sf-hero-title">${esc(v.title)}</h2>
          </div>
          <div class="sf-hero-actions">
            <button type="button" class="trivia-nav-btn sf-order-btn" id="sf-order-btn">
              ${sfState.order === "asc" ? "↓ #1 → Last" : "↑ Last → #1"}
            </button>
          </div>
        </div>
        <div class="sf-hero-links">
          <a class="view-full-link sf-ext-link" href="${esc(v.youtubeSearchUrl)}" target="_blank" rel="noopener" data-action="external">▶ Find on YouTube ↗</a>
          <a class="view-full-link sf-ext-link" href="${esc(v.wikiUrl)}" target="_blank" rel="noopener" data-action="external">Open Wiki page ↗</a>
        </div>
        ${tabsHtml}
      </div>
      <div class="sf-item-list">${listHtml}</div>
    `;
  }

  function renderAll() {
    if (!loaded) return;
    renderSummary();
    updateBackBtn();
    if (sfState.selectedVideoId) {
      renderVideoDetail();
    } else if (sfState.rankFilter) {
      renderRankFilterView();
    } else {
      renderDirectory();
    }
    if (onSyncSticky) onSyncSticky();
  }

  // Event delegation on stage
  stage.addEventListener("click", (e) => {
    if (!stage.querySelector(".sf-video-grid, .sf-video-hero, .sf-cat-bar")) return;

    const poster = e.target.closest("[data-action='poster']");
    if (poster) {
      e.stopPropagation();
      if (onOpenLightbox) onOpenLightbox(poster, poster.dataset.posterPath, poster.dataset.posterTitle);
      return;
    }

    const ext = e.target.closest("[data-action='external']");
    if (ext) return;

    const catBtn = e.target.closest("[data-sf-cat]");
    if (catBtn) {
      sfState.category = catBtn.dataset.sfCat;
      drawerBody?.querySelectorAll(".sf-cat-pill").forEach((el) => {
        el.classList.toggle("active", el.dataset.sfCat === sfState.category);
      });
      updateDrawerList();
      renderAll();
      if (onHashChange) onHashChange();
      return;
    }

    const orderBtn = e.target.closest("#sf-order-btn");
    if (orderBtn) {
      sfState.order = sfState.order === "asc" ? "desc" : "asc";
      renderAll();
      if (onHashChange) onHashChange();
      return;
    }

    const tabBtn = e.target.closest("[data-sf-sec-tab]");
    if (tabBtn) {
      sfState.selectedSectionIdx = Number(tabBtn.dataset.sfSecTab) || 0;
      expandedKey = null;
      renderAll();
      if (onHashChange) onHashChange();
      return;
    }

    const jumpBtn = e.target.closest("[data-sf-jump]");
    if (jumpBtn) {
      e.stopPropagation();
      selectVideo(jumpBtn.dataset.sfJump, 0);
      return;
    }

    const expandCard = e.target.closest("[data-sf-expand]");
    if (expandCard) {
      const k = expandCard.dataset.sfExpand;
      const wasExpanded = expandedKey === k;
      expandedKey = wasExpanded ? null : k;
      stage.querySelectorAll(".sf-item-card.expanded").forEach((el) => {
        el.classList.remove("expanded");
        el.setAttribute("aria-expanded", "false");
      });
      if (!wasExpanded) {
        expandCard.classList.add("expanded");
        expandCard.setAttribute("aria-expanded", "true");
      }
      return;
    }

    const vidCard = e.target.closest("[data-sf-vid]");
    if (vidCard) {
      const sec = Number(vidCard.dataset.sfSec || 0);
      selectVideo(vidCard.dataset.sfVid, sec);
    }
  });

  stage.addEventListener("keydown", (e) => {
    if (e.key !== "Enter" && e.key !== " ") return;
    const expandCard = e.target.closest("[data-sf-expand]");
    if (expandCard) {
      e.preventDefault();
      expandCard.click();
    }
  });

  function reset() {
    sfState.year = "All";
    sfState.category = "All";
    sfState.rankFilter = "";
    sfState.search = "";
    sfState.selectedVideoId = "";
    sfState.selectedSectionIdx = 0;
    sfState.order = "asc";
    expandedKey = null;
    history.length = 0;
    updateDrawerRails();
    renderAll();
  }

  function clearFilters() {
    sfState.year = "All";
    sfState.category = "All";
    sfState.rankFilter = "";
    sfState.search = "";
    sfState.selectedVideoId = "";
    sfState.selectedSectionIdx = 0;
    expandedKey = null;
    const input = drawerBody?.querySelector("#sf-search-input");
    if (input) input.value = "";
    const clearBtn = drawerBody?.querySelector("#sf-search-clear");
    if (clearBtn) clearBtn.hidden = true;
    updateDrawerRails();
    renderAll();
    if (onHashChange) onHashChange();
  }

  function hasBackHistory() {
    return history.length > 0 || Boolean(sfState.selectedVideoId);
  }

  function goBack() {
    if (history.length > 0) {
      const prev = history.pop();
      Object.assign(sfState, prev);
    } else if (sfState.selectedVideoId) {
      sfState.selectedVideoId = "";
      sfState.selectedSectionIdx = 0;
    } else {
      return false;
    }
    expandedKey = null;
    updateDrawerRails();
    renderAll();
    if (onHashChange) onHashChange();
    window.scrollTo({ top: 0, behavior: "smooth" });
    return true;
  }

  function getHashParams() {
    const p = new URLSearchParams();
    if (sfState.year !== "All") p.set("yr", sfState.year);
    if (sfState.category !== "All") p.set("cat", sfState.category);
    if (sfState.rankFilter) p.set("rf", sfState.rankFilter);
    if (sfState.search) p.set("q", sfState.search);
    if (sfState.selectedVideoId) p.set("v", sfState.selectedVideoId);
    if (sfState.selectedSectionIdx > 0) p.set("s", String(sfState.selectedSectionIdx));
    if (sfState.order !== "asc") p.set("ord", sfState.order);
    return p;
  }

  function applyHashParams(p) {
    const yr = p.get("yr");
    if (yr && availableYears.includes(yr)) sfState.year = yr;
    const cat = p.get("cat");
    if (cat && CATEGORIES.includes(cat)) sfState.category = cat;
    const rf = p.get("rf");
    if (rf && RANK_FILTERS.some((r) => r.id === rf)) sfState.rankFilter = rf;
    const q = p.get("q");
    if (q != null) sfState.search = q;
    const v = p.get("v");
    if (v && videoById.has(v)) sfState.selectedVideoId = v;
    const s = p.get("s");
    if (s != null) sfState.selectedSectionIdx = Math.max(0, Number(s) || 0);
    const ord = p.get("ord");
    if (ord === "asc" || ord === "desc") sfState.order = ord;
  }

  return {
    ensureLoaded,
    mountDrawer,
    renderAll,
    reset,
    clearFilters,
    goBack,
    hasBackHistory,
    getHashParams,
    applyHashParams,
  };
}
