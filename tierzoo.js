const TIER_ORDER = ["S", "A", "B", "C", "D", "F", "Unranked"];
const ALL_TIERS = "All Tiers";
const ALL_GROUPS = "All Classes";
const ALL_SERVERS = "All Servers";
const GROUP_ORDER = ["Mammals", "Birds", "Reptiles", "Amphibians", "Fish", "Arthropods", "Mollusks", "Worms", "Jellyfish", "Cryptids", "Other"];
const NO_SUBSERVERS = new Set(["Australia / Oceania", "Polar"]);
const SERVER_GROUPS = ["North America", "South America", "Africa", "Asia", "Europe", "Australia / Oceania", "Polar"];
const BIOME_GROUPS = ["Ocean", "Freshwater", "Island", "Rainforest / Jungle", "Savanna / Plains", "Urban / City", "Forest / Woodland", "Mountains / Alpine", "Desert / Arid"];
const SERVER_SET = new Set(SERVER_GROUPS);
const BIOME_SET = new Set(BIOME_GROUPS);

const TIER_COLORS = {
  "S+": "tier-sp",
  S: "tier-s",
  A: "tier-a",
  B: "tier-b",
  C: "tier-c",
  D: "tier-d",
  F: "tier-f",
  Unranked: "tier-u",
};

const STAT_META = [
  { key: "INT", icon: "./icons/tz-int.png", label: "Intelligence", cls: "stat-int" },
  { key: "PWR", icon: "./icons/tz-pwr.png", label: "Power", cls: "stat-pwr" },
  { key: "DEF", icon: "./icons/tz-def.png", label: "Defense", cls: "stat-def" },
  { key: "MBL", icon: "./icons/tz-mbl.png", label: "Mobility", cls: "stat-mbl" },
  { key: "HP",  icon: "./icons/tz-hp.png", label: "Health", cls: "stat-hp" },
  { key: "STL", icon: "./icons/tz-stl.png", label: "Stealth", cls: "stat-stl" },
];

function statIconImg(m, cls = "tz-stat-icon") {
  return `<img class="${cls}" src="${m.icon}" alt="" aria-hidden="true" />`;
}

function esc(str) {
  return String(str ?? "")
    .replaceAll("&", "&amp;")
    .replaceAll("<", "&lt;")
    .replaceAll(">", "&gt;")
    .replaceAll('"', "&quot;");
}

function tierClass(tier) {
  return TIER_COLORS[tier] || "tier-u";
}

function tierLabel(tier) {
  return tier === "Unranked" ? "Unranked" : `${tier} Tier`;
}

function splitMetaPeriods(raw) {
  if (!raw) return [];
  const seen = new Set();
  const out = [];
  for (const part of String(raw).split(/\s*[-–—/,]\s*/)) {
    const t = part.trim().replace(/\s+/g, " ");
    if (!t || t === "?" || t.toLowerCase() === "varies") continue;
    const norm = t.toLowerCase() === "present"
      ? "Present"
      : t.replace(/\b[a-z]/g, (ch) => ch.toUpperCase());
    const key = norm.toLowerCase();
    if (!seen.has(key)) {
      seen.add(key);
      out.push(norm);
    }
  }
  return out;
}

export function createTierZooController({
  stage,
  controls,
  drawerBody,
  summaryEl,
  resultCountEl,
  sTierToggle,
  backBtn,
  onOpenLightbox,
  onSyncSticky,
  onHashChange,
}) {
  let builds = [];
  let loaded = false;
  let expandedId = null;
  let renderLimit = 120;
  let navStack = [];

  const tzState = {
    tier: ALL_TIERS,
    group: ALL_GROUPS,
    subGroup: "",
    server: ALL_SERVERS,
    subServer: "",
    order: "",
    family: "",
    meta: "",
    sTierOnly: true,
    query: "",
    sortStat: "",
    sortDir: "desc",
  };

  let tierRail = null;
  let groupRail = null;
  let serverRail = null;
  let sortPillsEl = null;
  let clearSortBtn = null;
  let searchInput = null;
  let searchClear = null;
  let searchDropdown = null;
  let mounted = false;

  async function ensureLoaded() {
    if (loaded) return;
    stage.innerHTML = Array.from({ length: 5 })
      .map(
        () => `
        <div class="skeleton-card" aria-hidden="true">
          <div class="skeleton-row" style="justify-content:space-between;">
            <div class="skeleton-bar" style="width:90px;height:20px;"></div>
            <div class="skeleton-bar" style="width:68px;height:18px;border-radius:999px;"></div>
          </div>
          <div class="skeleton-row">
            <div class="skeleton-poster" style="width:56px;height:56px;border-radius:10px;"></div>
            <div class="skeleton-lines">
              <div class="skeleton-bar" style="width:62%;height:16px;"></div>
              <div class="skeleton-bar" style="width:42%;"></div>
            </div>
          </div>
        </div>`
      )
      .join("");
    const res = await fetch("./tierzoo-data.json?v=20261221j");
    if (!res.ok) throw new Error(`HTTP ${res.status}`);
    const payload = await res.json();
    builds = Array.isArray(payload.builds) ? payload.builds : [];
    loaded = true;
  }

  function pushStack() {
    navStack.push({ ...tzState, scrollY: window.scrollY });
    if (backBtn) backBtn.hidden = false;
    try {
      window.history.pushState({ popExplorer: true, kind: "tz-nav" }, "");
    } catch {}
  }

  function goBack() {
    const prev = navStack.pop();
    if (backBtn) backBtn.hidden = navStack.length === 0;
    if (!prev) return false;
    tzState.tier = prev.tier;
    tzState.group = prev.group;
    tzState.subGroup = prev.subGroup || "";
    tzState.server = prev.server;
    tzState.subServer = prev.subServer || "";
    tzState.order = prev.order || "";
    tzState.family = prev.family || "";
    tzState.meta = prev.meta || "";
    tzState.sTierOnly = prev.sTierOnly;
    tzState.query = prev.query;
    tzState.sortStat = prev.sortStat || "";
    tzState.sortDir = prev.sortDir || "desc";
    if (searchInput) searchInput.value = tzState.query;
    if (searchClear) searchClear.hidden = !tzState.query;
    if (sTierToggle) sTierToggle.checked = tzState.sTierOnly;
    syncSortControls();
    expandedId = null;
    renderAll();
    window.scrollTo({ top: prev.scrollY || 0, behavior: "auto" });
    return true;
  }

  function getFiltered() {
    const q = tzState.query.trim().toLowerCase();
    return builds.filter((b) => {
      if (tzState.sTierOnly && !(Array.isArray(b.videos) && b.videos.length > 0)) return false;
      if (tzState.tier !== ALL_TIERS && b.tier !== tzState.tier) return false;
      if (tzState.group !== ALL_GROUPS && b.group !== tzState.group) return false;
      if (tzState.subGroup && (b.subGroup || "") !== tzState.subGroup) return false;
      if (tzState.server !== ALL_SERVERS && !(b.servers || []).includes(tzState.server)) return false;
      if (tzState.subServer && !(b.subServers || []).includes(`${tzState.server}|${tzState.subServer}`)) return false;
      if (tzState.order && (b.order || "").toLowerCase() !== tzState.order.toLowerCase()) return false;
      if (tzState.family && (b.family || "").toLowerCase() !== tzState.family.toLowerCase()) return false;
      if (tzState.meta && !splitMetaPeriods(b.timePeriod).some((p) => p.toLowerCase() === tzState.meta.toLowerCase())) return false;
      if (q) {
        const hay = `${b.name} ${b.group} ${b.subGroup || ""} ${(b.servers || []).join(" ")} ${b.order || ""} ${b.family || ""} ${b.timePeriod || ""} ${b.summary || ""}`.toLowerCase();
        if (!hay.includes(q)) return false;
      }
      return true;
    });
  }

  function mountDrawer() {
    if (mounted) return;
    mounted = true;
    drawerBody.innerHTML = `
      <div class="drawer-columns">
        <div class="wheel-col">
          <div class="wheel-col-label"><span>Tier</span></div>
          <div id="tz-tier-rail" class="drawer-list" role="tablist" aria-label="Tiers"></div>
        </div>
        <div class="wheel-col">
          <div class="wheel-col-label"><span>Class</span></div>
          <div id="tz-group-rail" class="drawer-list" role="tablist" aria-label="Classes"></div>
        </div>
        <div class="wheel-col wheel-col-wide">
          <div class="wheel-col-label"><span>Server</span></div>
          <div id="tz-server-rail" class="drawer-list" role="tablist" aria-label="Servers"></div>
        </div>
      </div>
      <div class="drawer-extras">
        <div class="tz-sort-section">
          <div class="rail-header tz-sort-header">
            <span class="rail-title">Sort (tap active to flip ↑/↓)</span>
            <button id="tz-clear-sort" class="search-clear-btn" type="button" hidden>Clear Sort</button>
          </div>
          <div id="tz-sort-pills" class="tz-sort-pills" role="group" aria-label="Sort builds by stat"></div>
        </div>
        <div class="search-wrap">
          <form id="tz-search-form" class="toolbar">
            <label class="search-box">
              <span class="search-icon" aria-hidden="true">⌕</span>
              <input id="tz-search-input" type="search" placeholder="Search build, class, order, family, meta, or biome…" autocomplete="off" />
              <button id="tz-search-clear" class="search-clear-btn" type="button" hidden>Clear Search</button>
            </label>
            <button class="search-submit-btn" type="submit">Search</button>
          </form>
          <div id="tz-search-dropdown" class="search-dropdown" hidden></div>
        </div>
      </div>
    `;
    tierRail = drawerBody.querySelector("#tz-tier-rail");
    groupRail = drawerBody.querySelector("#tz-group-rail");
    serverRail = drawerBody.querySelector("#tz-server-rail");
    sortPillsEl = drawerBody.querySelector("#tz-sort-pills");
    clearSortBtn = drawerBody.querySelector("#tz-clear-sort");
    searchInput = drawerBody.querySelector("#tz-search-input");

    if (clearSortBtn) {
      clearSortBtn.addEventListener("click", () => {
        tzState.sortStat = "";
        syncSortControls();
        renderLimit = 120;
        expandedId = null;
        renderAll();
      });
    }
    searchClear = drawerBody.querySelector("#tz-search-clear");
    searchDropdown = drawerBody.querySelector("#tz-search-dropdown");

    const hideDropdown = () => {
      if (searchDropdown) {
        searchDropdown.hidden = true;
        searchDropdown.innerHTML = "";
      }
    };

    const renderDropdown = (raw) => {
      const q = raw.trim().toLowerCase();
      if (q.length < 2 || !searchDropdown) {
        hideDropdown();
        return;
      }
      const matchBuilds = builds
        .filter((b) => b.name.toLowerCase().includes(q))
        .slice(0, 6);
      const classes = [];
      const seenCls = new Set();
      for (const b of builds) {
        if (b.group && b.group.toLowerCase().includes(q) && !seenCls.has(b.group)) {
          seenCls.add(b.group);
          classes.push({ label: b.group, group: b.group, subGroup: "" });
        }
        if (b.subGroup && b.subGroup.toLowerCase().includes(q) && !seenCls.has(`${b.group}|${b.subGroup}`)) {
          seenCls.add(`${b.group}|${b.subGroup}`);
          classes.push({ label: `${b.group} › ${b.subGroup}`, group: b.group, subGroup: b.subGroup });
        }
      }
      classes.splice(6);
      const servers = [...new Set(builds.flatMap((b) => b.servers || []))]
        .filter((s) => s !== "Worldwide" && s.toLowerCase().includes(q))
        .slice(0, 4);
      const isUsefulTax = (v) => v && v !== "?" && v.toLowerCase() !== "varies";
      const orders = [...new Set(builds.map((b) => b.order).filter(isUsefulTax))]
        .filter((o) => o.toLowerCase().includes(q))
        .slice(0, 4);
      const families = [...new Set(builds.map((b) => b.family).filter(isUsefulTax))]
        .filter((f) => f.toLowerCase().includes(q))
        .slice(0, 4);
      const metas = [...new Set(builds.flatMap((b) => splitMetaPeriods(b.timePeriod)))]
        .filter((m) => m.toLowerCase().includes(q))
        .slice(0, 6);

      if (!matchBuilds.length && !classes.length && !servers.length && !orders.length && !families.length && !metas.length) {
        hideDropdown();
        return;
      }
      let html = "";
      if (matchBuilds.length) {
        html += `<div class="dropdown-heading">Builds</div>`;
        html += matchBuilds
          .map((b) => `<button type="button" class="dropdown-item" data-tz-dd="build" data-tz-val="${esc(b.name)}">${esc(b.name)} <span style="opacity:.6;font-size:.78rem;">(${esc(b.tier)})</span></button>`)
          .join("");
      }
      if (classes.length) {
        html += `<div class="dropdown-heading">Classes</div>`;
        html += classes
          .map((g) => `<button type="button" class="dropdown-item" data-tz-dd="group" data-tz-val="${esc(g.group)}" data-tz-sub="${esc(g.subGroup)}">${esc(g.label)}</button>`)
          .join("");
      }
      if (servers.length) {
        html += `<div class="dropdown-heading">Servers &amp; Biomes</div>`;
        html += servers
          .map((s) => `<button type="button" class="dropdown-item" data-tz-dd="server" data-tz-val="${esc(s)}">${esc(s)}</button>`)
          .join("");
      }
      if (orders.length) {
        html += `<div class="dropdown-heading">Orders</div>`;
        html += orders
          .map((o) => `<button type="button" class="dropdown-item" data-tz-dd="order" data-tz-val="${esc(o)}">${esc(o)}</button>`)
          .join("");
      }
      if (families.length) {
        html += `<div class="dropdown-heading">Families</div>`;
        html += families
          .map((f) => `<button type="button" class="dropdown-item" data-tz-dd="family" data-tz-val="${esc(f)}">${esc(f)}</button>`)
          .join("");
      }
      if (metas.length) {
        html += `<div class="dropdown-heading">Metas</div>`;
        html += metas
          .map((m) => `<button type="button" class="dropdown-item" data-tz-dd="meta" data-tz-val="${esc(m)}">${esc(m)}</button>`)
          .join("");
      }
      searchDropdown.innerHTML = html;
      searchDropdown.hidden = false;
    };

    searchDropdown.addEventListener("click", (e) => {
      const btn = e.target.closest("[data-tz-dd]");
      if (!btn) return;
      const type = btn.dataset.tzDd;
      const val = btn.dataset.tzVal || "";
      hideDropdown();
      pushStack();
      tzState.order = "";
      tzState.family = "";
      tzState.meta = "";
      if (type === "group") {
        tzState.group = val;
        tzState.subGroup = btn.dataset.tzSub || "";
        tzState.query = "";
        searchInput.value = "";
      } else if (type === "server") {
        tzState.server = val;
        tzState.subServer = "";
        tzState.query = "";
        searchInput.value = "";
      } else if (type === "order") {
        tzState.tier = ALL_TIERS;
        tzState.group = ALL_GROUPS;
        tzState.subGroup = "";
        tzState.server = ALL_SERVERS;
        tzState.subServer = "";
        tzState.order = val;
        tzState.query = "";
        searchInput.value = "";
      } else if (type === "family") {
        tzState.tier = ALL_TIERS;
        tzState.group = ALL_GROUPS;
        tzState.subGroup = "";
        tzState.server = ALL_SERVERS;
        tzState.subServer = "";
        tzState.family = val;
        tzState.query = "";
        searchInput.value = "";
      } else if (type === "meta") {
        tzState.tier = ALL_TIERS;
        tzState.group = ALL_GROUPS;
        tzState.subGroup = "";
        tzState.server = ALL_SERVERS;
        tzState.subServer = "";
        tzState.meta = val;
        tzState.query = "";
        searchInput.value = "";
      } else {
        tzState.query = val;
        searchInput.value = val;
      }
      searchClear.hidden = !tzState.query;
      renderLimit = 120;
      expandedId = null;
      renderAll();
    });

    drawerBody.querySelector("#tz-search-form").addEventListener("submit", (e) => {
      e.preventDefault();
      hideDropdown();
      pushStack();
      tzState.query = searchInput.value.trim();
      searchClear.hidden = !tzState.query;
      renderLimit = 120;
      expandedId = null;
      renderAll();
    });
    searchInput.addEventListener("input", () => {
      searchClear.hidden = !searchInput.value.trim();
      renderDropdown(searchInput.value);
    });
    searchClear.addEventListener("click", () => {
      hideDropdown();
      searchInput.value = "";
      searchClear.hidden = true;
      tzState.query = "";
      renderLimit = 120;
      expandedId = null;
      renderAll();
    });
    syncSortControls();
  }

  function renderRails() {
    if (!tierRail || !groupRail || !serverRail) return;

    const availableTiers = TIER_ORDER.filter((t) => builds.some((b) => b.tier === t));
    const expectedKeys = [ALL_TIERS, ...availableTiers];
    const existingBtns = tierRail.querySelectorAll("button[data-tz-tier]");
    if (existingBtns.length === expectedKeys.length && expectedKeys.every((t, idx) => existingBtns[idx].dataset.tzTier === t)) {
      for (const btn of existingBtns) {
        btn.classList.toggle("active", tzState.tier === btn.dataset.tzTier);
      }
    } else {
      tierRail.innerHTML = "";
      for (const t of expectedKeys) {
        const btn = document.createElement("button");
        btn.type = "button";
        btn.dataset.tzTier = t;
        const cls = t === ALL_TIERS ? "" : ` tz-pill-${tierClass(t)}`;
        btn.className = `pill${cls}${tzState.tier === t ? " active" : ""}`;
        btn.textContent = t;
        btn.addEventListener("click", () => {
          tzState.tier = t;
          renderLimit = 120;
          expandedId = null;
          renderAll();
        });
        tierRail.appendChild(btn);
      }
    }

    const subGroupMap = new Map();
    for (const b of builds) {
      if (!b.group) continue;
      if (!subGroupMap.has(b.group)) subGroupMap.set(b.group, new Map());
      if (b.subGroup) {
        const m = subGroupMap.get(b.group);
        m.set(b.subGroup, (m.get(b.subGroup) || 0) + 1);
      }
    }
    const groups = [...subGroupMap.keys()].sort((a, b) => {
      const ia = GROUP_ORDER.indexOf(a);
      const ib = GROUP_ORDER.indexOf(b);
      if (ia !== -1 && ib !== -1) return ia - ib;
      if (ia !== -1) return -1;
      if (ib !== -1) return 1;
      return a.localeCompare(b);
    });
    groupRail.innerHTML = "";
    const allGrpBtn = document.createElement("button");
    allGrpBtn.type = "button";
    allGrpBtn.className = `pill${tzState.group === ALL_GROUPS ? " active" : ""}`;
    allGrpBtn.textContent = ALL_GROUPS;
    allGrpBtn.addEventListener("click", () => {
      tzState.group = ALL_GROUPS;
      tzState.subGroup = "";
      renderLimit = 120;
      expandedId = null;
      renderAll();
    });
    groupRail.appendChild(allGrpBtn);
    for (const g of groups) {
      const isSelected = tzState.group === g;
      const subs = [...subGroupMap.get(g).entries()]
        .sort((a, b) => {
          if (a[0].startsWith("Other ") && !b[0].startsWith("Other ")) return 1;
          if (!a[0].startsWith("Other ") && b[0].startsWith("Other ")) return -1;
          return a[0].localeCompare(b[0]);
        })
        .map(([k]) => k);
      const btn = document.createElement("button");
      btn.type = "button";
      btn.className = `pill${isSelected && !tzState.subGroup ? " active" : ""}`;
      btn.textContent = subs.length ? `${g} ${isSelected ? "▾" : "▸"}` : g;
      btn.addEventListener("click", () => {
        tzState.group = g;
        tzState.subGroup = "";
        renderLimit = 120;
        expandedId = null;
        renderAll();
      });
      groupRail.appendChild(btn);

      if (isSelected && subs.length) {
        const subWrap = document.createElement("div");
        subWrap.className = "tz-subserver-list";
        for (const sub of subs) {
          const sBtn = document.createElement("button");
          sBtn.type = "button";
          sBtn.className = `pill tz-subserver-pill${tzState.subGroup === sub ? " active" : ""}`;
          sBtn.textContent = sub;
          sBtn.addEventListener("click", () => {
            tzState.subGroup = tzState.subGroup === sub ? "" : sub;
            renderLimit = 120;
            expandedId = null;
            renderAll();
          });
          subWrap.appendChild(sBtn);
        }
        groupRail.appendChild(subWrap);
      }
    }

    const srvCounts = new Map();
    const subMap = new Map();
    for (const b of builds) {
      for (const s of b.servers || []) {
        srvCounts.set(s, (srvCounts.get(s) || 0) + 1);
      }
      for (const pair of b.subServers || []) {
        const [parent, sub] = String(pair).split("|");
        if (!parent || !sub) continue;
        if (!subMap.has(parent)) subMap.set(parent, new Map());
        const m = subMap.get(parent);
        m.set(sub, (m.get(sub) || 0) + 1);
      }
    }
    serverRail.innerHTML = "";
    const allSrvBtn = document.createElement("button");
    allSrvBtn.type = "button";
    allSrvBtn.className = `pill${tzState.server === ALL_SERVERS ? " active" : ""}`;
    allSrvBtn.textContent = ALL_SERVERS;
    allSrvBtn.addEventListener("click", () => {
      tzState.server = ALL_SERVERS;
      tzState.subServer = "";
      renderLimit = 120;
      expandedId = null;
      renderAll();
    });
    serverRail.appendChild(allSrvBtn);

    const appendServerSection = (heading, namesList) => {
      const present = namesList.filter((n) => (srvCounts.get(n) || 0) > 0);
      if (!present.length) return;
      const hdr = document.createElement("div");
      hdr.className = "ceremony-divider";
      hdr.textContent = heading;
      serverRail.appendChild(hdr);
      for (const s of present) {
        const btn = document.createElement("button");
        btn.type = "button";
        const isSelected = tzState.server === s;
        const subs = !NO_SUBSERVERS.has(s) && subMap.has(s)
          ? [...subMap.get(s).entries()]
              .filter(([, cnt]) => cnt >= 5)
              .sort((a, b) => b[1] - a[1] || a[0].localeCompare(b[0]))
              .map(([k]) => k)
          : [];
        btn.className = `pill${isSelected && !tzState.subServer ? " active" : ""}`;
        btn.textContent = subs.length ? `${s} ${isSelected ? "▾" : "▸"}` : s;
        btn.addEventListener("click", () => {
          tzState.server = s;
          tzState.subServer = "";
          renderLimit = 120;
          expandedId = null;
          renderAll();
        });
        serverRail.appendChild(btn);

        if (isSelected && subs.length) {
          const subWrap = document.createElement("div");
          subWrap.className = "tz-subserver-list";
          for (const sub of subs) {
            const sBtn = document.createElement("button");
            sBtn.type = "button";
            sBtn.className = `pill tz-subserver-pill${tzState.subServer === sub ? " active" : ""}`;
            sBtn.textContent = sub;
            sBtn.addEventListener("click", () => {
              tzState.subServer = tzState.subServer === sub ? "" : sub;
              renderLimit = 120;
              expandedId = null;
              renderAll();
            });
            subWrap.appendChild(sBtn);
          }
          serverRail.appendChild(subWrap);
        }
      }
    };

    appendServerSection("Servers", SERVER_GROUPS);
    appendServerSection("Biomes", BIOME_GROUPS);
  }

  function syncSortControls() {
    if (clearSortBtn) clearSortBtn.hidden = !tzState.sortStat;
    if (!sortPillsEl) return;
    sortPillsEl.innerHTML = "";

    for (const m of STAT_META) {
      const isActive = tzState.sortStat === m.key;
      const btn = document.createElement("button");
      btn.type = "button";
      btn.className = `tz-sort-pill tz-sort-${m.key.toLowerCase()}${isActive ? " active" : ""}`;
      btn.innerHTML = `${statIconImg(m, "tz-pill-icon")}<span>${
        isActive ? `${m.key} ${tzState.sortDir === "asc" ? "↑" : "↓"}` : m.key
      }</span>`;
      btn.addEventListener("click", () => {
        if (tzState.sortStat === m.key) {
          tzState.sortDir = tzState.sortDir === "asc" ? "desc" : "asc";
        } else {
          tzState.sortStat = m.key;
          tzState.sortDir = "desc";
        }
        syncSortControls();
        renderLimit = 120;
        expandedId = null;
        renderAll();
      });
      sortPillsEl.appendChild(btn);
    }
  }

  function renderSummary() {
    if (!summaryEl) return;
    const parts = [];
    parts.push(tzState.tier);
    if (tzState.group !== ALL_GROUPS) {
      parts.push(tzState.subGroup ? `${tzState.group} › ${tzState.subGroup}` : tzState.group);
    }
    if (tzState.server !== ALL_SERVERS) {
      parts.push(tzState.subServer ? `${tzState.server} › ${tzState.subServer}` : tzState.server);
    }
    if (tzState.order) parts.push(`Order: ${tzState.order}`);
    if (tzState.family) parts.push(`Family: ${tzState.family}`);
    if (tzState.meta) parts.push(`Meta: ${tzState.meta}`);
    if (tzState.sortStat) {
      parts.push(`Sort: ${tzState.sortStat} ${tzState.sortDir === "asc" ? "↑" : "↓"}`);
    }
    if (tzState.query) parts.push(`"${tzState.query}"`);
    summaryEl.textContent = parts.join(" • ");
  }

  function buildCard(b, delayIndex) {
    const isExpanded = expandedId === b.id;
    const isFanBuild = !(Array.isArray(b.videos) && b.videos.length > 0);
    const tCls = tierClass(b.tier);
    const card = document.createElement("div");
    card.setAttribute("role", "button");
    card.setAttribute("tabindex", "0");
    card.className = `nominee-card tz-card ${tCls}${b.tier === "S+" || b.tier === "S" ? " winner" : ""}${isFanBuild ? " tz-fan-build" : ""}${isExpanded ? " expanded" : ""}`;
    if (isFanBuild) {
      card.setAttribute("title", "Fan-added build from the TierZoo Wiki (no official TierZoo video)");
    }
    card.style.animationDelay = `${Math.min(delayIndex, 10) * 28}ms`;

    const imgHtml = b.image
      ? `<img class="card-poster tz-thumb" src="${esc(b.image)}" alt="${esc(b.name)}" referrerpolicy="no-referrer" data-action="poster" data-poster-path="${esc(b.image)}" data-poster-title="${esc(b.name)}" loading="lazy" decoding="async" onerror="var s=document.createElement('span');s.className='card-poster-placeholder tz-thumb';s.setAttribute('aria-hidden','true');this.replaceWith(s);" />`
      : `<span class="card-poster-placeholder tz-thumb" aria-hidden="true"></span>`;

    const cardServers = (b.servers || []).filter((s) => SERVER_SET.has(s));
    const cardBiomes = (b.servers || []).filter((s) => BIOME_SET.has(s));
    const subParts = [];
    if (cardServers.length) subParts.push(cardServers.slice(0, 2).join(", ") + (cardServers.length > 2 ? ` +${cardServers.length - 2}` : ""));
    if (cardBiomes.length) subParts.push(cardBiomes.slice(0, 2).join(", ") + (cardBiomes.length > 2 ? ` +${cardBiomes.length - 2}` : ""));
    const subText = subParts.join(" • ");

    const hasEstStats = Boolean(b.estStats) || /estimated stats/i.test(b.tierNote || "");
    const statsEntries = STAT_META.filter((m) => b.stats && b.stats[m.key] != null);
    const statsHtml = statsEntries.length
      ? `<div class="tz-stats-grid">
          ${statsEntries
            .map((m) => {
              const v = Number(b.stats[m.key]);
              return `<div class="tz-stat-row">
                <span class="tz-stat-key">${statIconImg(m, "tz-stat-icon")}${m.key}</span>
                <div class="tz-stat-track"><div class="tz-stat-fill ${m.cls}" style="width:${Math.min(100, Math.max(2, v))}%"></div></div>
                <span class="tz-stat-val">${v}</span>
              </div>`;
            })
            .join("")}
          ${hasEstStats ? `<div class="tz-est-note">Estimated stats based on video/wiki description</div>` : ""}
        </div>`
      : "";

    const isUsefulTax = (v) => v && v !== "?" && v.toLowerCase() !== "varies";
    const chipBoxes = [];
    if (Array.isArray(b.videos) && b.videos.length) {
      chipBoxes.push(`<div class="related-cat-box tz-info-box">
        <div class="related-cat-btn tz-chip-label">TierZoo Video</div>
        <div class="tz-video-list">
          ${b.videos
            .map((v) => `<a class="tz-video-link" href="${esc(v.url)}" target="_blank" rel="noopener" data-action="external"><span class="tz-play-icon" aria-hidden="true">▶</span>${esc(v.title)}</a>`)
            .join("")}
        </div>
      </div>`);
    }
    const metaPeriods = splitMetaPeriods(b.timePeriod);
    if (metaPeriods.length) {
      chipBoxes.push(`<div class="related-cat-box tz-info-box tz-inline-chip">
        <span class="related-cat-btn tz-chip-label">Meta</span>
        <div class="related-people-chips">
          ${metaPeriods
            .map((mp) => `<button type="button" class="person-chip" data-tz-meta="${esc(mp)}">${esc(mp)}</button>`)
            .join("")}
        </div>
      </div>`);
    }
    if (b.order && isUsefulTax(b.order)) {
      chipBoxes.push(`<div class="related-cat-box tz-info-box tz-inline-chip">
        <span class="related-cat-btn tz-chip-label">Order</span>
        <div class="related-people-chips">
          <button type="button" class="person-chip" data-tz-order="${esc(b.order)}">${esc(b.order)}</button>
        </div>
      </div>`);
    }
    if (b.family && isUsefulTax(b.family)) {
      chipBoxes.push(`<div class="related-cat-box tz-info-box tz-inline-chip">
        <span class="related-cat-btn tz-chip-label">Family</span>
        <div class="related-people-chips">
          <button type="button" class="person-chip" data-tz-family="${esc(b.family)}">${esc(b.family)}</button>
        </div>
      </div>`);
    }
    if (cardServers.length) {
      chipBoxes.push(`<div class="related-cat-box tz-info-box tz-inline-chip">
        <span class="related-cat-btn tz-chip-label">Servers</span>
        <div class="related-people-chips">
          ${cardServers
            .map((s) => `<button type="button" class="person-chip" data-tz-server="${esc(s)}">${esc(s)}</button>`)
            .join("")}
        </div>
      </div>`);
    }

    const subsByParent = new Map();
    for (const pair of b.subServers || []) {
      const [parent, sub] = String(pair).split("|");
      if (!parent || !sub || NO_SUBSERVERS.has(parent) || !BIOME_SET.has(parent)) continue;
      if (!subsByParent.has(parent)) subsByParent.set(parent, []);
      if (!subsByParent.get(parent).includes(sub)) subsByParent.get(parent).push(sub);
    }
    const biomeGroupedRows = [];
    const biomePlainChips = [];
    const handledBiomeParents = new Set();
    for (const s of cardBiomes) {
      const subs = subsByParent.get(s);
      if (subs && subs.length) {
        handledBiomeParents.add(s);
        biomeGroupedRows.push(
          `<div class="tz-biome-row"><button type="button" class="person-chip" data-tz-server="${esc(s)}">${esc(s)}</button><span class="tz-biome-sep" aria-hidden="true">›</span><div class="tz-biome-subs">${subs
            .map((sub) => `<button type="button" class="person-chip tz-sub-chip" data-tz-server="${esc(s)}" data-tz-subserver="${esc(sub)}">${esc(sub)}</button>`)
            .join("")}</div></div>`
        );
      } else {
        biomePlainChips.push(`<button type="button" class="person-chip" data-tz-server="${esc(s)}">${esc(s)}</button>`);
      }
    }
    for (const [parent, subs] of subsByParent.entries()) {
      if (handledBiomeParents.has(parent)) continue;
      biomeGroupedRows.push(
        `<div class="tz-biome-row"><button type="button" class="person-chip" data-tz-server="${esc(parent)}">${esc(parent)}</button><span class="tz-biome-sep" aria-hidden="true">›</span><div class="tz-biome-subs">${subs
          .map((sub) => `<button type="button" class="person-chip tz-sub-chip" data-tz-server="${esc(parent)}" data-tz-subserver="${esc(sub)}">${esc(sub)}</button>`)
          .join("")}</div></div>`
      );
    }
    if (biomeGroupedRows.length || biomePlainChips.length) {
      chipBoxes.push(`<div class="related-cat-box tz-info-box">
        <div class="related-cat-btn tz-chip-label">Biomes</div>
        ${biomeGroupedRows.join("")}
        ${biomePlainChips.length ? `<div class="related-people-chips">${biomePlainChips.join("")}</div>` : ""}
      </div>`);
    }
    const serverChips = chipBoxes.length
      ? `<div class="related-cat-list">${chipBoxes.join("")}</div>`
      : "";

    const cleanTierNote = (b.tierNote || "")
      .replace(/\s*•?\s*Estimated stats[^•]*/gi, "")
      .trim();
    const metaBits = cleanTierNote ? `<div class="tz-meta-line">${esc(`Rank: ${cleanTierNote}`)}</div>` : "";

    const activeStatMeta = tzState.sortStat
      ? STAT_META.find((m) => m.key === tzState.sortStat)
      : null;
    const previewStatHtml =
      activeStatMeta && b.stats && b.stats[activeStatMeta.key] != null
        ? `<div class="tz-preview-stat">
            <div class="tz-stat-row">
              <span class="tz-stat-key">${statIconImg(activeStatMeta, "tz-stat-icon")}${activeStatMeta.key}</span>
              <div class="tz-stat-track"><div class="tz-stat-fill ${activeStatMeta.cls}" style="width:${Math.min(100, Math.max(2, Number(b.stats[activeStatMeta.key])))}%"></div></div>
              <span class="tz-stat-val">${Number(b.stats[activeStatMeta.key])}</span>
            </div>
          </div>`
        : "";

    const miniBarsHtml =
      !tzState.sortStat && statsEntries.length
        ? `<div class="tz-mini-bars" aria-hidden="true">
            ${STAT_META.filter((m) => b.stats && b.stats[m.key] != null)
              .map((m) => {
                const v = Math.min(100, Math.max(4, Number(b.stats[m.key])));
                return `<div class="tz-mini-row">${statIconImg(m, "tz-mini-icon")}<div class="tz-mini-track"><div class="tz-stat-fill ${m.cls}" style="width:${v}%"></div></div></div>`;
              })
              .join("")}
          </div>`
        : "";

    card.innerHTML = `
      <div class="card-eyebrow">
        <button type="button" class="card-year" data-tz-group="${esc(b.group)}" data-tz-subgroup="${esc(b.subGroup || "")}">${esc(b.subGroup ? `${b.group} › ${b.subGroup}` : b.group)}</button>
        <span class="badge tz-badge ${tCls}">${esc(b.tier === "Unranked" ? "Unranked" : `${b.tier} Tier`)}</span>
      </div>
      <div class="card-top">
        <div class="card-top-main">
          ${imgHtml}
          <div style="min-width:0;">
            <h3 class="card-title">${esc(b.name)}</h3>
            ${subText ? `<p class="card-sub">${esc(subText)}</p>` : ""}
          </div>
        </div>
        ${miniBarsHtml}
      </div>
      ${previewStatHtml}
      <div class="card-details">
        <div class="card-details-inner">
          <div class="card-details-content">
            ${statsHtml}
            ${b.summary ? `<div class="tz-summary">${esc(b.summary)}</div>` : ""}
            ${metaBits}
            ${serverChips}
            ${b.wikiUrl ? `<div class="detail-label-row" style="justify-content:flex-end;">
              <a class="view-full-link" href="${esc(b.wikiUrl)}" target="_blank" rel="noopener" data-action="external">Open Wiki page ↗</a>
            </div>` : ""}
          </div>
        </div>
      </div>
    `;

    const toggle = () => {
      const willExpand = expandedId !== b.id;
      for (const open of stage.querySelectorAll(".nominee-card.expanded")) {
        open.classList.remove("expanded");
      }
      expandedId = willExpand ? b.id : null;
      if (willExpand) card.classList.add("expanded");
    };

    card.addEventListener("click", (e) => {
      const ext = e.target.closest('[data-action="external"]');
      if (ext) {
        e.stopPropagation();
        return;
      }
      const poster = e.target.closest('[data-action="poster"]');
      if (poster) {
        e.stopPropagation();
        onOpenLightbox?.(poster, poster.dataset.posterPath || "", poster.dataset.posterTitle || "");
        return;
      }
      const gBtn = e.target.closest("[data-tz-group]");
      if (gBtn) {
        e.stopPropagation();
        pushStack();
        tzState.group = gBtn.dataset.tzGroup;
        tzState.subGroup = gBtn.dataset.tzSubgroup || "";
        tzState.tier = ALL_TIERS;
        tzState.order = "";
        tzState.family = "";
        tzState.meta = "";
        tzState.query = "";
        if (searchInput) searchInput.value = "";
        if (searchClear) searchClear.hidden = true;
        expandedId = null;
        renderLimit = 120;
        renderAll();
        window.scrollTo({ top: 0, behavior: "smooth" });
        return;
      }
      const sBtn = e.target.closest("[data-tz-server]");
      if (sBtn) {
        e.stopPropagation();
        pushStack();
        tzState.server = sBtn.dataset.tzServer;
        tzState.subServer = sBtn.dataset.tzSubserver || "";
        tzState.tier = ALL_TIERS;
        tzState.group = ALL_GROUPS;
        tzState.subGroup = "";
        tzState.order = "";
        tzState.family = "";
        tzState.meta = "";
        tzState.query = "";
        if (searchInput) searchInput.value = "";
        if (searchClear) searchClear.hidden = true;
        expandedId = null;
        renderLimit = 120;
        renderAll();
        window.scrollTo({ top: 0, behavior: "smooth" });
        return;
      }
      const oBtn = e.target.closest("[data-tz-order]");
      if (oBtn) {
        e.stopPropagation();
        pushStack();
        tzState.order = oBtn.dataset.tzOrder;
        tzState.family = "";
        tzState.meta = "";
        tzState.tier = ALL_TIERS;
        tzState.group = ALL_GROUPS;
        tzState.subGroup = "";
        tzState.server = ALL_SERVERS;
        tzState.subServer = "";
        tzState.query = "";
        if (searchInput) searchInput.value = "";
        if (searchClear) searchClear.hidden = true;
        expandedId = null;
        renderLimit = 120;
        renderAll();
        window.scrollTo({ top: 0, behavior: "smooth" });
        return;
      }
      const fBtn = e.target.closest("[data-tz-family]");
      if (fBtn) {
        e.stopPropagation();
        pushStack();
        tzState.family = fBtn.dataset.tzFamily;
        tzState.order = "";
        tzState.meta = "";
        tzState.tier = ALL_TIERS;
        tzState.group = ALL_GROUPS;
        tzState.subGroup = "";
        tzState.server = ALL_SERVERS;
        tzState.subServer = "";
        tzState.query = "";
        if (searchInput) searchInput.value = "";
        if (searchClear) searchClear.hidden = true;
        expandedId = null;
        renderLimit = 120;
        renderAll();
        window.scrollTo({ top: 0, behavior: "smooth" });
        return;
      }
      const mBtn = e.target.closest("[data-tz-meta]");
      if (mBtn) {
        e.stopPropagation();
        pushStack();
        tzState.meta = mBtn.dataset.tzMeta;
        tzState.order = "";
        tzState.family = "";
        tzState.tier = ALL_TIERS;
        tzState.group = ALL_GROUPS;
        tzState.subGroup = "";
        tzState.server = ALL_SERVERS;
        tzState.subServer = "";
        tzState.query = "";
        if (searchInput) searchInput.value = "";
        if (searchClear) searchClear.hidden = true;
        expandedId = null;
        renderLimit = 120;
        renderAll();
        window.scrollTo({ top: 0, behavior: "smooth" });
        return;
      }
      toggle();
    });

    return card;
  }

  function renderStage() {
    const filtered = getFiltered();
    if (resultCountEl) {
      resultCountEl.textContent = `${filtered.length} ${filtered.length === 1 ? "build" : "builds"}`;
    }
    stage.innerHTML = "";

    if (!filtered.length) {
      stage.innerHTML = `<div class="status-box">No matching TierZoo builds found.</div>`;
      return;
    }

    if (tzState.sortStat) {
      const key = tzState.sortStat;
      const mult = tzState.sortDir === "asc" ? 1 : -1;
      const sorted = filtered.slice().sort((a, b) => {
        const av = a.stats && a.stats[key] != null ? Number(a.stats[key]) : null;
        const bv = b.stats && b.stats[key] != null ? Number(b.stats[key]) : null;
        if (av === null && bv === null) return a.name.localeCompare(b.name);
        if (av === null) return 1;
        if (bv === null) return -1;
        if (av !== bv) return (av - bv) * mult;
        return a.name.localeCompare(b.name);
      });
      const statMeta = STAT_META.find((m) => m.key === key);
      const sec = document.createElement("section");
      sec.className = "results-section has-banner";
      const banner = document.createElement("div");
      banner.className = "section-banner personal";
      const dirTxt = tzState.sortDir === "asc" ? "Low → High" : "High → Low";
      banner.innerHTML = `<span>Sorted by ${esc(statMeta ? statMeta.label : key)} (${dirTxt})</span><span class="section-banner-count">${sorted.length}</span>`;
      sec.appendChild(banner);
      let count = 0;
      for (const b of sorted) {
        if (count >= renderLimit) break;
        sec.appendChild(buildCard(b, count));
        count++;
      }
      stage.appendChild(sec);
    } else {
      const byTier = new Map();
      for (const b of filtered) {
        if (!byTier.has(b.tier)) byTier.set(b.tier, []);
        byTier.get(b.tier).push(b);
      }

      let count = 0;
      for (const tier of TIER_ORDER) {
        const list = byTier.get(tier);
        if (!list || !list.length) continue;
        if (count >= renderLimit) break;

        const sec = document.createElement("section");
        sec.className = "results-section has-banner";
        const banner = document.createElement("div");
        banner.className = `section-banner tz-tier-banner ${tierClass(tier)}`;
        banner.innerHTML = `<span>${esc(tierLabel(tier))}</span><span class="section-banner-count">${list.length}</span>`;
        sec.appendChild(banner);

        for (const b of list) {
          if (count >= renderLimit) break;
          sec.appendChild(buildCard(b, count));
          count++;
        }
        stage.appendChild(sec);
      }
    }

    if (filtered.length > renderLimit) {
      const more = document.createElement("button");
      more.type = "button";
      more.className = "show-more-btn";
      more.textContent = `Show ${Math.min(120, filtered.length - renderLimit)} more builds`;
      const loadMore = () => {
        renderLimit += 120;
        renderStage();
      };
      more.addEventListener("click", loadMore);
      stage.appendChild(more);
      if ("IntersectionObserver" in window) {
        const io = new IntersectionObserver(
          (entries) => {
            if (entries.some((e) => e.isIntersecting)) {
              io.disconnect();
              loadMore();
            }
          },
          { rootMargin: "320px 0px" }
        );
        io.observe(more);
      }
    }

    onSyncSticky?.();
  }

  function renderAll() {
    renderRails();
    renderSummary();
    renderStage();
    onHashChange?.();
  }

  function getHashParams() {
    const p = new URLSearchParams();
    if (tzState.tier !== ALL_TIERS) p.set("tier", tzState.tier);
    if (tzState.group !== ALL_GROUPS) p.set("class", tzState.group);
    if (tzState.subGroup) p.set("subc", tzState.subGroup);
    if (tzState.server !== ALL_SERVERS) p.set("server", tzState.server);
    if (tzState.subServer) p.set("sub", tzState.subServer);
    if (tzState.order) p.set("order", tzState.order);
    if (tzState.family) p.set("family", tzState.family);
    if (tzState.meta) p.set("meta", tzState.meta);
    if (!tzState.sTierOnly) p.set("tzonly", "0");
    if (tzState.sortStat) {
      p.set("sort", tzState.sortStat);
      p.set("dir", tzState.sortDir);
    }
    if (tzState.query) p.set("q", tzState.query);
    return p;
  }

  function applyHashParams(params) {
    tzState.tier = params.get("tier") || ALL_TIERS;
    tzState.group = params.get("class") || ALL_GROUPS;
    tzState.subGroup = params.get("subc") || "";
    tzState.server = params.get("server") || ALL_SERVERS;
    tzState.subServer = params.get("sub") || "";
    tzState.order = params.get("order") || "";
    tzState.family = params.get("family") || "";
    tzState.meta = params.get("meta") || "";
    tzState.sTierOnly = params.get("tzonly") !== "0";
    tzState.sortStat = params.get("sort") || "";
    tzState.sortDir = params.get("dir") === "asc" ? "asc" : "desc";
    tzState.query = params.get("q") || "";
    if (searchInput) searchInput.value = tzState.query;
    if (searchClear) searchClear.hidden = !tzState.query;
    if (sTierToggle) sTierToggle.checked = tzState.sTierOnly;
    syncSortControls();
  }

  function reset() {
    navStack = [];
    if (backBtn) backBtn.hidden = true;
    tzState.tier = ALL_TIERS;
    tzState.group = ALL_GROUPS;
    tzState.subGroup = "";
    tzState.server = ALL_SERVERS;
    tzState.subServer = "";
    tzState.order = "";
    tzState.family = "";
    tzState.meta = "";
    tzState.sTierOnly = true;
    tzState.sortStat = "";
    tzState.sortDir = "desc";
    tzState.query = "";
    expandedId = null;
    renderLimit = 120;
    if (searchInput) searchInput.value = "";
    if (searchClear) searchClear.hidden = true;
    if (sTierToggle) sTierToggle.checked = true;
    syncSortControls();
    renderAll();
  }

  function clearFilters() {
    reset();
  }

  function setSTierOnly(checked) {
    tzState.sTierOnly = Boolean(checked);
    expandedId = null;
    renderLimit = 120;
    renderAll();
  }

  return {
    ensureLoaded,
    mountDrawer,
    renderAll,
    reset,
    clearFilters,
    setSTierOnly,
    goBack,
    hasBackHistory: () => navStack.length > 0,
    getHashParams,
    applyHashParams,
    getBuildCount: () => builds.length,
  };
}
