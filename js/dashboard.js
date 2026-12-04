// Home dashboard component.
// Mounts a résumé launch panel, a GitHub activity panel (stat tiles + a
// per-year contribution heatmap with a year selector), a writing panel and a
// socials panel into [data-fm-dashboard-host]. On wide screens it fills the
// right-hand area where the app cards open; on narrow screens it flows inline.
//
// The contribution calendar is not in GitHub's free REST API, so it comes from
// the public, CORS-enabled contributions proxy (github-contributions-api.jogruber.de,
// ?y=all). If that is unavailable, the graph falls back to a heatmap derived
// from the official public events API. All API strings are set with textContent.
(() => {
const bootDashboard = () => {
  const USER = "dakshshrivastav";
  const API = `https://api.github.com/users/${USER}`;
  const CONTRIB_API = `https://github-contributions-api.jogruber.de/v4/${USER}?y=all`;
  const CACHE_KEY = "fm-github-dashboard";
  const CACHE_TTL = 10 * 60 * 1000;
  const PARTIAL_CACHE_TTL = 2 * 60 * 1000;
  const FETCH_TIMEOUT = 8000;
  const DAY = 86400000;
  const BLOG_URL = "blog.html";

  // Social links — GitHub, LinkedIn and Twitter/X.
  const SOCIALS = [
    { name: "GitHub", handle: `@${USER}`, href: `https://github.com/${USER}`, icon: "github" },
    { name: "LinkedIn", handle: "in/dakshshrivastav", href: "https://linkedin.com/in/dakshshrivastav", icon: "linkedin" },
    { name: "Twitter", handle: "@dakshrivastav", href: "https://x.com/dakshrivastav", icon: "twitter" },
  ];
  const ICONS = {
    github: '<svg viewBox="0 0 24 24"><path d="M12 .297c-6.63 0-12 5.373-12 12 0 5.303 3.438 9.8 8.205 11.385.6.113.82-.258.82-.577 0-.285-.01-1.04-.015-2.04-3.338.724-4.042-1.61-4.042-1.61C4.422 18.07 3.633 17.7 3.633 17.7c-1.087-.744.084-.729.084-.729 1.205.084 1.838 1.236 1.838 1.236 1.07 1.835 2.809 1.305 3.495.998.108-.776.417-1.305.76-1.605-2.665-.3-5.466-1.332-5.466-5.93 0-1.31.465-2.38 1.235-3.22-.135-.303-.54-1.523.105-3.176 0 0 1.005-.322 3.3 1.23.96-.267 1.98-.399 3-.405 1.02.006 2.04.138 3 .405 2.28-1.552 3.285-1.23 3.285-1.23.645 1.653.24 2.873.12 3.176.765.84 1.23 1.91 1.23 3.22 0 4.61-2.805 5.625-5.475 5.92.42.36.81 1.096.81 2.22 0 1.606-.015 2.896-.015 3.286 0 .315.21.69.825.57C20.565 22.092 24 17.592 24 12.297c0-6.627-5.373-12-12-12"/></svg>',
    linkedin: '<svg viewBox="0 0 24 24"><path d="M20.447 20.452h-3.554v-5.569c0-1.328-.027-3.037-1.852-3.037-1.853 0-2.136 1.445-2.136 2.939v5.667H9.351V9h3.414v1.561h.046c.477-.9 1.637-1.85 3.37-1.85 3.601 0 4.267 2.37 4.267 5.455v6.286zM5.337 7.433c-1.144 0-2.063-.926-2.063-2.065 0-1.138.92-2.063 2.063-2.063 1.14 0 2.064.925 2.064 2.063 0 1.139-.925 2.065-2.064 2.065zm1.782 13.019H3.555V9h3.564v11.452zM22.225 0H1.771C.792 0 0 .774 0 1.729v20.542C0 23.227.792 24 1.771 24h20.451C23.2 24 24 23.227 24 22.271V1.729C24 .774 23.2 0 22.225 0z"/></svg>',
    twitter: '<svg viewBox="0 0 24 24"><path d="M18.244 2.25h3.308l-7.227 8.26 8.502 11.24H16.17l-5.214-6.817L4.99 21.75H1.68l7.73-8.835L1.254 2.25H8.08l4.713 6.231zm-1.161 17.52h1.833L7.084 4.126H5.117z"/></svg>',
  };

  const host = document.querySelector("[data-fm-dashboard-host]");
  if (!host) return;

  // The obscure marker lives on each panel, not the host: an inline app card
  // is placed between panels while open (cards.js) and must stay outside the
  // inert subtree it sits in the middle of.
  const TEMPLATE = `
    <section class="fm-dashboard" aria-label="Dashboard">
      <div class="fm-dashboard__panels">
        <section class="fm-panel" data-fm-card-obscure="right" aria-labelledby="fm-dash-resume">
          <div class="fm-panel__head"><h3 class="fm-panel__title" id="fm-dash-resume">Résumé</h3></div>
          <div class="fm-dash-resume">
            <span class="fm-caption">Hiring? Grab a résumé tailored to the role.</span>
            <button class="fm-btn fm-btn--primary" type="button" data-fm-resume-open aria-expanded="false" aria-controls="resume-picker">
              Choose a résumé
              <svg viewBox="0 0 24 24" aria-hidden="true"><path d="M5 12h13M13 6l6 6-6 6"/></svg>
            </button>
          </div>
        </section>

        <section class="fm-panel" data-fm-card-obscure="right" aria-labelledby="fm-dash-gh">
          <div class="fm-panel__head">
            <h3 class="fm-panel__title" id="fm-dash-gh">GitHub activity</h3>
            <span class="fm-select-wrap fm-year">
              <select class="fm-select fm-year__select" data-fm-year aria-label="Contribution year"></select>
            </span>
          </div>
          <div class="fm-stats">
            <div class="fm-stat fm-stat--featured">
              <span class="fm-stat__value fm-number" data-fm-total>—</span>
              <span class="fm-stat__label">Contributions</span>
            </div>
            <div class="fm-stat">
              <span class="fm-stat__value fm-number" data-fm-repos-count>—</span>
              <span class="fm-stat__label">Public repos</span>
            </div>
            <div class="fm-stat">
              <span class="fm-stat__value fm-number" data-fm-stars>—</span>
              <span class="fm-stat__label">Stars earned</span>
            </div>
          </div>
          <div class="fm-contrib__chart">
            <div class="fm-contrib__days" aria-hidden="true">
              <span></span><span>Mon</span><span></span><span>Wed</span><span></span><span>Fri</span><span></span>
            </div>
            <div class="fm-contrib__scroll">
              <div class="fm-contrib__months" data-fm-months aria-hidden="true"></div>
              <div class="fm-contrib__cells" data-fm-cells role="img" aria-label="Contribution heatmap"></div>
            </div>
          </div>
          <div class="fm-contrib__legend">
            <span>Less</span>
            <span class="fm-contrib__scale" aria-hidden="true">
              <i data-level="0"></i><i data-level="1"></i><i data-level="2"></i><i data-level="3"></i><i data-level="4"></i>
            </span>
            <span>More</span>
          </div>
          <p class="fm-caption fm-contrib__repos" data-fm-repos></p>
        </section>

        <section class="fm-panel" data-fm-card-obscure="right" aria-labelledby="fm-dash-writing">
          <div class="fm-panel__head">
            <h3 class="fm-panel__title" id="fm-dash-writing">Writing</h3>
            <a class="fm-caption" href="${BLOG_URL}">All posts<span aria-hidden="true"> →</span></a>
          </div>
          <div class="fm-posts" data-fm-posts></div>
        </section>

        <section class="fm-panel" data-fm-card-obscure="right" aria-labelledby="fm-dash-socials">
          <div class="fm-panel__head"><h3 class="fm-panel__title" id="fm-dash-socials">Socials</h3></div>
          <div class="fm-socials" data-fm-socials></div>
        </section>
      </div>
    </section>
  `;

  host.insertAdjacentHTML("beforeend", TEMPLATE);
  const root = host.querySelector(".fm-dashboard");
  const totalEl = root.querySelector("[data-fm-total]");
  const reposCountEl = root.querySelector("[data-fm-repos-count]");
  const starsEl = root.querySelector("[data-fm-stars]");
  const monthsEl = root.querySelector("[data-fm-months]");
  const cellsEl = root.querySelector("[data-fm-cells]");
  const statsEl = root.querySelector(".fm-stats");
  const chartEl = root.querySelector(".fm-contrib__chart");
  const reposEl = root.querySelector("[data-fm-repos]");
  const postsEl = root.querySelector("[data-fm-posts]");
  const socialsEl = root.querySelector("[data-fm-socials]");
  const yearSelect = root.querySelector("[data-fm-year]");

  const el = window.FmEl;

  // Re-trigger the settle-in rise on regions whose content just changed
  // (skeleton → data, year switch) with a single shared reflow.
  const settle = (...nodes) => {
    if (!nodes.length) return;
    for (const node of nodes) node.classList.remove("is-entering");
    void nodes[0].offsetWidth;
    for (const node of nodes) node.classList.add("is-entering");
  };

  // ---- date helpers (local time) ----
  const startOfDay = (d) => { const x = new Date(d); x.setHours(0, 0, 0, 0); return x; };
  const addDays = (d, n) => new Date(d.getTime() + n * DAY);
  const iso = (d) => `${d.getFullYear()}-${String(d.getMonth() + 1).padStart(2, "0")}-${String(d.getDate()).padStart(2, "0")}`;
  const MONTHS = ["Jan", "Feb", "Mar", "Apr", "May", "Jun", "Jul", "Aug", "Sep", "Oct", "Nov", "Dec"];

  // ---- heatmap (one calendar year; fits the panel width, pans on phones) ----
  let allContribs = [];
  let currentYear = String(new Date().getFullYear());

  // Hide month labels that would overlap their neighbour at narrow widths.
  // Batch all layout reads before writing visibility to avoid layout thrashing.
  const layoutMonthLabels = () => {
    const labels = [...monthsEl.children].filter((s) => s.textContent);
    const rects = labels.map((lab) => lab.getBoundingClientRect());
    let lastRight = -Infinity;
    labels.forEach((lab, i) => {
      const r = rects[i];
      if (r.left >= lastRight + 4) { lab.style.visibility = "visible"; lastRight = r.right; }
      else { lab.style.visibility = "hidden"; }
    });
  };

  const renderHeatmap = (year, contribs, total) => {
    const map = new Map(contribs.map((c) => [c.date, c]));
    const y = Number(year);
    const jan1 = startOfDay(new Date(y, 0, 1));
    const dec31 = startOfDay(new Date(y, 11, 31));
    const today = startOfDay(new Date());
    const end = dec31 < today ? dec31 : today; // current year stops at today
    const start = addDays(jan1, -jan1.getDay()); // grid starts on the Sunday on/before Jan 1

    cellsEl.style.display = "";
    monthsEl.style.display = "";
    cellsEl.setAttribute("aria-label", `${total} contributions in ${year}`);

    const monthsFrag = document.createDocumentFragment();
    const cellsFrag = document.createDocumentFragment();
    let prevMonth = -1;
    let weeks = 0;
    for (let ws = start; ws <= end; ws = addDays(ws, 7)) {
      weeks++;
      let labelMonth = -1;
      for (let d = 0; d < 7; d++) {
        const day = addDays(ws, d);
        if (day >= jan1 && day <= dec31) { labelMonth = day.getMonth(); break; }
      }
      monthsFrag.append(el("span", null, labelMonth !== -1 && labelMonth !== prevMonth ? MONTHS[labelMonth] : ""));
      if (labelMonth !== -1) prevMonth = labelMonth;

      for (let d = 0; d < 7; d++) {
        const day = addDays(ws, d);
        const cell = el("span", "fm-contrib__cell");
        if (day < jan1 || day > dec31) {
          cell.dataset.level = "out"; // outside the selected year
        } else if (day > today) {
          cell.dataset.level = "empty"; // future day in the current year
        } else {
          const key = iso(day);
          const c = map.get(key);
          const count = c ? c.count : 0;
          cell.dataset.level = String(c ? c.level : 0);
          cell.title = `${count} contribution${count === 1 ? "" : "s"} on ${key}`;
        }
        cellsFrag.append(cell);
      }
    }
    monthsEl.replaceChildren(monthsFrag);
    cellsEl.replaceChildren(cellsFrag);
    // --contrib-cell-min is 0 on wide screens (fit the panel) and 8px on
    // phones, where the chart scrolls instead of squeezing cells to ~3px.
    const cols = `repeat(${weeks}, minmax(var(--contrib-cell-min, 0px), 1fr))`;
    cellsEl.style.gridTemplateColumns = cols;
    monthsEl.style.gridTemplateColumns = cols;
    totalEl.textContent = String(total);
    layoutMonthLabels();
    settle(statsEl, chartEl);
  };

  const renderYear = (year) => {
    currentYear = year;
    const yc = allContribs.filter((c) => c.date.slice(0, 4) === String(year));
    renderHeatmap(year, yc, yc.reduce((s, c) => s + c.count, 0));
  };

  const setupYears = () => {
    const years = [...new Set(allContribs.map((c) => c.date.slice(0, 4)))].sort().reverse();
    if (years.length === 0) years.push(String(new Date().getFullYear()));
    const frag = document.createDocumentFragment();
    for (const yr of years) {
      const opt = el("option", null, yr);
      opt.value = yr;
      frag.append(opt);
    }
    yearSelect.replaceChildren(frag);
    const actual = String(new Date().getFullYear());
    currentYear = years.includes(actual) ? actual : years[0];
    yearSelect.value = currentYear;
  };

  yearSelect.addEventListener("change", () => renderYear(yearSelect.value));
  let resizeTimer;
  window.addEventListener("resize", () => {
    clearTimeout(resizeTimer);
    resizeTimer = setTimeout(layoutMonthLabels, 150);
  });

  const levelFor = (n) => (n === 0 ? 0 : n <= 2 ? 1 : n <= 5 ? 2 : n <= 9 ? 3 : 4);

  // Fallback: a continuous calendar built from public events (~90 days).
  const contribsFromEvents = (events) => {
    if (!Array.isArray(events) || events.length === 0) return [];
    const counts = new Map();
    let earliest = null;
    for (const ev of events) {
      const day = ev.created_at?.slice(0, 10);
      if (!day) continue;
      counts.set(day, (counts.get(day) || 0) + 1);
      if (!earliest || day < earliest) earliest = day;
    }
    if (!earliest) return [];
    const [ey, em, ed] = earliest.split("-").map(Number);
    const end = startOfDay(new Date());
    const out = [];
    for (let d = new Date(ey, em - 1, ed); d <= end; d = addDays(d, 1)) {
      const key = iso(d);
      const count = counts.get(key) || 0;
      out.push({ date: key, count, level: levelFor(count) });
    }
    return out;
  };

  const renderRepos = (events) => {
    if (!events || events.length === 0) { reposEl.replaceChildren(); return; }
    const counts = new Map();
    for (const ev of events) {
      const name = ev.repo?.name;
      if (name) counts.set(name, (counts.get(name) || 0) + 1);
    }
    const ranked = [...counts.entries()].sort((a, b) => b[1] - a[1]);
    if (ranked.length === 0) { reposEl.replaceChildren(); return; }
    const frag = document.createDocumentFragment();
    frag.append(el("span", null, "Contributed to "));
    const top = ranked.slice(0, 3);
    top.forEach(([name], i) => {
      const a = el("a", null, name.split("/")[1] || name);
      a.href = `https://github.com/${name}`;
      a.target = "_blank";
      a.rel = "noopener";
      frag.append(a);
      if (i < top.length - 1) frag.append(el("span", null, ", "));
    });
    const rest = ranked.length - top.length;
    if (rest > 0) frag.append(el("span", null, ` and ${rest} other repositor${rest === 1 ? "y" : "ies"}`));
    reposEl.replaceChildren(frag);
    settle(reposEl);
  };

  const renderStats = (repos) => {
    if (!repos) { reposCountEl.textContent = "—"; starsEl.textContent = "—"; return; }
    const n = repos.length;
    reposCountEl.textContent = n >= 100 ? "100+" : String(n);
    starsEl.textContent = String(repos.reduce((s, r) => s + (r.stargazers_count || 0), 0));
  };

  // ---- writing (native blog, shared posts.js) + socials ----
  const renderPosts = () => {
    const posts = Array.isArray(window.FmPosts) ? window.FmPosts : [];
    if (posts.length === 0) {
      postsEl.replaceChildren(el("p", "fm-caption", "Essays and notes on design, fintech and building things — coming soon."));
      return;
    }
    const frag = document.createDocumentFragment();
    for (const post of posts.slice(0, 4)) {
      const a = el("a", "fm-post");
      a.href = `blog/${post.slug}.html`;
      a.append(el("span", "fm-post__title", post.title), el("span", "fm-post__date fm-number", post.date));
      frag.append(a);
    }
    postsEl.replaceChildren(frag);
  };

  const renderSocials = () => {
    const frag = document.createDocumentFragment();
    for (const s of SOCIALS) {
      const a = el("a", "fm-social");
      a.href = s.href;
      a.target = "_blank";
      a.rel = "noopener";
      const icon = el("span", "fm-social__icon");
      icon.setAttribute("aria-hidden", "true");
      icon.innerHTML = ICONS[s.icon]; // trusted static markup
      const arrow = el("span", "fm-social__arrow", "→");
      arrow.setAttribute("aria-hidden", "true");
      a.append(icon, el("span", "fm-social__name", s.name), el("span", "fm-social__handle", s.handle), arrow);
      frag.append(a);
    }
    socialsEl.replaceChildren(frag);
  };

  // Collapse the grid to a single full-width message (skeleton or fallback).
  const chartMessage = (node) => {
    cellsEl.style.display = "block";
    monthsEl.style.display = "none";
    cellsEl.replaceChildren(node);
  };
  const showSkeleton = () => chartMessage(el("div", "fm-skeleton fm-contrib__skeleton"));

  // ---- network + cache ----
  const getJSON = async (url) => {
    const controller = new AbortController();
    const timer = setTimeout(() => controller.abort(), FETCH_TIMEOUT);
    try {
      const res = await fetch(url, { signal: controller.signal, headers: { Accept: "application/json" } });
      if (!res.ok) throw new Error(`API ${res.status}`);
      return await res.json();
    } finally {
      clearTimeout(timer);
    }
  };
  const readCache = () => {
    try {
      const data = JSON.parse(sessionStorage.getItem(CACHE_KEY));
      const ttl = typeof data?.ttl === "number" ? data.ttl : CACHE_TTL;
      if (!data || Date.now() - data.ts > ttl) return null;
      return data;
    } catch { return null; }
  };
  const writeCache = (contrib, events, repos) => {
    const ttl = contrib && events && repos ? CACHE_TTL : PARTIAL_CACHE_TTL;
    try { sessionStorage.setItem(CACHE_KEY, JSON.stringify({ ts: Date.now(), ttl, contrib, events, repos })); } catch { /* unavailable */ }
  };

  const render = (contrib, events, repos) => {
    allContribs = contrib && Array.isArray(contrib.contributions) && contrib.contributions.length
      ? contrib.contributions
      : contribsFromEvents(events);
    if (allContribs.length === 0) {
      chartMessage(el("p", "fm-note", "Contribution graph unavailable — view it on GitHub."));
      totalEl.textContent = "—";
      yearSelect.replaceChildren();
      settle(chartEl);
    } else {
      setupYears();
      renderYear(currentYear);
    }
    renderRepos(events);
    renderStats(repos);
  };

  const load = async () => {
    const cached = readCache();
    if (cached) { render(cached.contrib, cached.events, cached.repos); return; }
    showSkeleton();
    const [contribRes, eventsRes, reposRes] = await Promise.allSettled([
      getJSON(CONTRIB_API),
      getJSON(`${API}/events/public?per_page=100`),
      getJSON(`${API}/repos?per_page=100&sort=updated`),
    ]);
    const contrib = contribRes.status === "fulfilled" ? contribRes.value : null;
    const events = eventsRes.status === "fulfilled" && Array.isArray(eventsRes.value) ? eventsRes.value : null;
    const repos = reposRes.status === "fulfilled" && Array.isArray(reposRes.value) ? reposRes.value : null;
    if (contrib || events || repos) writeCache(contrib, events, repos);
    render(contrib, events, repos);
  };

  renderPosts();
  renderSocials();
  load();
  // Cursor-following reveal highlight on the panels, via the shared FmReveal
  // module (js/reveal.js, loaded first). Falls back to the kit's flat hover
  // shift if the module is absent or motion/pointer gating excludes it.
  window.FmReveal?.attachAll(".fm-dashboard__panels > .fm-panel", root);
};

// Mount after the page turnstile, not during it: .home's entrance animates a
// transform, which makes it the containing block for the fixed dashboard and
// collapses its box (left 720px + right clamp against a 680px-wide ancestor)
// until the animation ends — the panels would deal themselves in invisibly,
// then pop to full size. Waiting for fm-page-in lets them deal into a stable
// viewport-positioned box instead.
const dashboardHost = document.querySelector("[data-fm-dashboard-host]");
const page = document.querySelector(".home");
const reduceMotion = window.matchMedia("(prefers-reduced-motion: reduce)");
let booted = false;
const boot = () => {
  if (booted) return;
  booted = true;
  bootDashboard();
};
if (dashboardHost) {
  if (!page || reduceMotion.matches) {
    boot();
  } else {
    const timer = window.setTimeout(boot, 600); // safety net if animationend never fires
    page.addEventListener("animationend", (event) => {
      if (event.animationName === "fm-page-in") {
        window.clearTimeout(timer);
        boot();
      }
    });
  }

  // bfcache restores replay the page turnstile (transitions.js); re-gate the
  // dashboard so it doesn't collapse-and-pop, then deal the panels in again.
  window.addEventListener("pageshow", (event) => {
    if (!event.persisted || reduceMotion.matches || !booted) return;
    dashboardHost.style.visibility = "hidden";
    window.setTimeout(() => {
      dashboardHost.style.visibility = "";
      dashboardHost.querySelectorAll(".fm-dashboard__panels > .fm-panel").forEach((panel) => {
        panel.style.animation = "none";
        void panel.offsetWidth;
        panel.style.animation = "";
      });
    }, 460); // page entrance (420ms) + a beat
  });
}
})();