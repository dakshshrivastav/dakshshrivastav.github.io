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
//
// Repos/stats/events come from api.github.com, whose unauthenticated quota
// (60 req/hr per egress IP) is easily exhausted on shared/VPN/CGNAT exits —
// that failure mode rendered "—" tiles and a blank contributed-to line.
// Defence in depth, per piece of data: api.github.com → ungh.cc proxy
// (repos only, CORS-enabled) → persistent localStorage cache (stale pieces
// are kept and never overwritten by a failed fetch) → the bundled snapshot
// in js/github-snapshot.js. A piece therefore only ever shows a placeholder
// if literally every source has failed and no snapshot is loaded.
(() => {
const USER = "dakshshrivastav";
const API = `https://api.github.com/users/${USER}`;
const CONTRIB_API = `https://github-contributions-api.jogruber.de/v4/${USER}?y=all`;
// Fallback for the repos list/stats when api.github.com is rate-limited:
// ungh.cc is a public, CORS-enabled GitHub proxy (same trust shape as the
// contributions proxy above). It has no events endpoint, so events/contributed
// fall back to cache/snapshot instead.
const UNGH_REPOS_API = `https://ungh.cc/users/${USER}/repos`;
const CACHE_KEY = "fm-github-dashboard";
const CACHE_TTL = 24 * 60 * 60 * 1000;
const PARTIAL_CACHE_TTL = 5 * 60 * 1000;
const FETCH_TIMEOUT = 8000;
const DAY = 86400000;
const BLOG_URL = "blog.html";
const MONTHS = ["Jan", "Feb", "Mar", "Apr", "May", "Jun", "Jul", "Aug", "Sep", "Oct", "Nov", "Dec"];
const inline = window.matchMedia("(max-width: 1023.98px)");
const reduceMotion = window.matchMedia("(prefers-reduced-motion: reduce)");

// Optional live music / presence config for the Zune-style "On repeat" tile
// inside activity. Works with YouTube Music via either:
//   - { provider: "listenbrainz", user: "<username>" }  (pair YT Music with Web Scrobbler or Pano Scrobbler; zero API key)
//   - { provider: "lanyard", userId: "<discord_snowflake_id>" } (live Discord RPC for YouTube Music or Spotify)
//   - { provider: "static", track: "…", artist: "…", album: "…", cover: "…", href: "…" }
// Leave provider empty until connected; shows a calm Zune idle tile.
const LISTENING = window.FmListening || { provider: "", user: "", userId: "" };

const LANG_COLORS = {
  JavaScript: "#f1e05a",
  TypeScript: "#3178c6",
  CSS: "#663399",
  HTML: "#e34c26",
  Rust: "#dea584",
  Python: "#3572a5",
  C: "#555555",
  "C++": "#f34b7d",
  Go: "#00add8",
  Shell: "#89e051",
  Swift: "#f05138",
  Java: "#b07219",
  Kotlin: "#a97bff",
  Dart: "#00b4ab",
  Vue: "#41b883",
  Svelte: "#ff3e00",
  Astro: "#ff5a03",
};
const langColor = (name) => LANG_COLORS[name] || "var(--blue)";

// Social links — GitHub, LinkedIn, and Twitter/X with Bluesky integrated
// into the same row (alt link) instead of a separate item.
const SOCIALS = [
  { name: "GitHub", handle: `@${USER}`, href: `https://github.com/${USER}`, icon: "github" },
  { name: "LinkedIn", handle: "in/dakshshrivastav", href: "https://linkedin.com/in/dakshshrivastav", icon: "linkedin" },
  {
    name: "Twitter",
    handle: "@dakshrivastav",
    href: "https://x.com/dakshrivastav",
    icon: "twitter",
    alt: { name: "Bluesky", handle: "@dakshrivastav.bsky.social", href: "https://bsky.app/profile/dakshrivastav.bsky.social" },
  },
];
const TWITTER_BIRD_D = "M23.953 4.57a10 10 0 0 1-2.825.775 4.958 4.958 0 0 0 2.163-2.723c-.951.555-2.005.959-3.127 1.184a4.92 4.92 0 0 0-8.384 4.482C7.69 8.095 4.067 6.13 1.64 3.162a4.822 4.822 0 0 0-.666 2.475c0 1.71.87 3.213 2.188 4.096a4.904 4.904 0 0 1-2.228-.616v.06a4.923 4.923 0 0 0 3.946 4.827 4.996 4.996 0 0 1-2.212.085 4.936 4.936 0 0 0 4.604 3.417 9.867 9.867 0 0 1-6.102 2.105c-.39 0-.779-.023-1.17-.067a13.995 13.995 0 0 0 7.557 2.209c9.053 0 13.998-7.496 13.998-13.985 0-.21 0-.42-.015-.63A9.935 9.935 0 0 0 24 4.59z";
const BLUESKY_D = "M12 10.8c-1.087-2.114-4.046-6.053-6.798-7.995C2.566.944 1.561 1.266.902 1.565.139 1.908 0 3.08 0 3.768c0 .69.378 5.65.624 6.479.815 2.736 3.713 3.66 6.383 3.364.136-.02.275-.039.415-.056-.138.022-.276.04-.415.056-3.912.58-7.387 2.005-2.83 7.078 5.013 5.19 6.87-1.113 7.823-4.308.953 3.195 2.05 9.271 7.733 4.308 4.267-4.308 1.172-6.498-2.74-7.078a8.741 8.741 0 0 1-.415-.056c.14.017.279.036.415.056 2.67.297 5.568-.628 6.383-3.364.246-.828.624-5.79.624-6.478 0-.69-.139-1.861-.902-2.206-.659-.298-1.664-.62-4.3 1.24C16.046 4.748 13.087 8.687 12 10.8Z";
const ICONS = {
  github: '<svg viewBox="0 0 24 24"><path d="M12 .297c-6.63 0-12 5.373-12 12 0 5.303 3.438 9.8 8.205 11.385.6.113.82-.258.82-.577 0-.285-.01-1.04-.015-2.04-3.338.724-4.042-1.61-4.042-1.61C4.422 18.07 3.633 17.7 3.633 17.7c-1.087-.744.084-.729.084-.729 1.205.084 1.838 1.236 1.838 1.236 1.07 1.835 2.809 1.305 3.495.998.108-.776.417-1.305.76-1.605-2.665-.3-5.466-1.332-5.466-5.93 0-1.31.465-2.38 1.235-3.22-.135-.303-.54-1.523.105-3.176 0 0 1.005-.322 3.3 1.23.96-.267 1.98-.399 3-.405 1.02.006 2.04.138 3 .405 2.28-1.552 3.285-1.23 3.285-1.23.645 1.653.24 2.873.12 3.176.765.84 1.23 1.91 1.23 3.22 0 4.61-2.805 5.625-5.475 5.92.42.36.81 1.096.81 2.22 0 1.606-.015 2.896-.015 3.286 0 .315.21.69.825.57C20.565 22.092 24 17.592 24 12.297c0-6.627-5.373-12-12-12"/></svg>',
  linkedin: '<svg viewBox="0 0 24 24"><path d="M20.447 20.452h-3.554v-5.569c0-1.328-.027-3.037-1.852-3.037-1.853 0-2.136 1.445-2.136 2.939v5.667H9.351V9h3.414v1.561h.046c.477-.9 1.637-1.85 3.37-1.85 3.601 0 4.267 2.37 4.267 5.455v6.286zM5.337 7.433c-1.144 0-2.063-.926-2.063-2.065 0-1.138.92-2.063 2.063-2.063 1.14 0 2.064.925 2.064 2.063 0 1.139-.925 2.065-2.064 2.065zm1.782 13.019H3.555V9h3.564v11.452zM22.225 0H1.771C.792 0 0 .774 0 1.729v20.542C0 23.227.792 24 1.771 24h20.451C23.2 24 24 23.227 24 22.271V1.729C24 .774 23.2 0 22.225 0z"/></svg>',
  // Classic Twitter bird (pre-X logo), as used before the rebrand.
  twitter: `<svg viewBox="0 0 24 24"><path d="${TWITTER_BIRD_D}"/></svg>`,
  bluesky: `<svg viewBox="0 0 24 24"><path d="${BLUESKY_D}"/></svg>`,
  // Overlapping bird + butterfly with a ~1px separation gap: the bird is
  // filled and outlined, then the butterfly is knocked out of it with a
  // panel-surface halo (fill + thick stroke) so a clear gap separates the
  // glyphs where they cross — both stay solid/readable, no crossing lines.
  twitterBlueskyOverlap: `<svg class="fm-social__icon-overlap" viewBox="0 0 36 36" aria-hidden="true"><path d="${TWITTER_BIRD_D}" transform="scale(0.9167)"/><path class="fm-overlap-outline" d="${TWITTER_BIRD_D}" transform="scale(0.9167)"/><path class="fm-overlap-halo" d="${BLUESKY_D}" transform="translate(9 9) scale(0.9167)"/><path d="${BLUESKY_D}" transform="translate(9 9) scale(0.9167)"/><path class="fm-overlap-outline" d="${BLUESKY_D}" transform="translate(9 9) scale(0.9167)"/></svg>`,
};

// ---- network + cache (shared across SPA swaps; kicked off immediately) ----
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
const isFresh = (entry) => {
  if (!entry) return false;
  const ttl = typeof entry.ttl === "number" ? entry.ttl : CACHE_TTL;
  return typeof entry.ts === "number" && Date.now() - entry.ts <= ttl;
};
// Persistent (localStorage, not sessionStorage) so a good fetch survives
// across visits: on later rate-limited visits the stale pieces below are
// rendered instead of placeholders. Legacy sessionStorage entries from the
// previous scheme are still read once.
const readCache = () => {
  try {
    const raw = localStorage.getItem(CACHE_KEY) || sessionStorage.getItem(CACHE_KEY);
    return raw ? JSON.parse(raw) : null;
  } catch { return null; }
};
// Slim API responses down to only the fields the dashboard reads before
// persisting to localStorage (~200 KB raw -> ~10 KB cached) so returning
// visits never pay to synchronously JSON.parse hundreds of KB on startup.
const compactContrib = (contrib) => {
  if (!contrib || !Array.isArray(contrib.contributions)) return null;
  const years = Array.isArray(contrib.years)
    ? contrib.years
    : [...new Set(contrib.contributions.map((c) => c.date?.slice(0, 4)).filter(Boolean))].sort().reverse();
  const nonZero = contrib.contributions
    .filter((c) => c && c.count > 0)
    .map((c) => ({ date: c.date, count: c.count, level: c.level }));
  return { years, contributions: nonZero };
};
const compactEvents = (events) => {
  if (!Array.isArray(events)) return null;
  return events.map((ev) => ({
    created_at: ev.created_at || "",
    type: ev.type || "",
    repo: ev.repo?.name ? { name: ev.repo.name } : undefined,
  }));
};
const compactRepos = (repos) => {
  if (!Array.isArray(repos)) return null;
  return repos.map((r) => ({
    name: r.name || "",
    full_name: r.full_name || "",
    html_url: r.html_url || "",
    stargazers_count: r.stargazers_count || 0,
    fork: Boolean(r.fork),
    pushed_at: r.pushed_at || "",
    updated_at: r.updated_at || "",
    language: r.language || "",
  }));
};
const cacheFingerprint = (entry) => {
  if (!entry) return "";
  try {
    return JSON.stringify({
      contrib: entry.contrib,
      events: entry.events,
      repos: entry.repos,
    });
  } catch { return ""; }
};
// Merge fresh results over whatever is stored: a failed fetch (null piece)
// must never overwrite a previously good piece with nothing.
const writeCache = (contrib, events, repos, existing = null) => {
  const prev = existing || readCache() || {};
  const entry = {
    ts: Date.now(),
    contrib: compactContrib(contrib) ?? compactContrib(prev.contrib) ?? null,
    events: compactEvents(events) ?? compactEvents(prev.events) ?? null,
    repos: compactRepos(repos) ?? compactRepos(prev.repos) ?? null,
  };
  entry.ttl = entry.contrib && entry.events && entry.repos ? CACHE_TTL : PARTIAL_CACHE_TTL;
  const hasAny = entry.contrib || entry.events || entry.repos;
  try {
    if (hasAny) localStorage.setItem(CACHE_KEY, JSON.stringify(entry));
    else localStorage.removeItem(CACHE_KEY);
  } catch { /* unavailable */ }
  return entry;
};
// Bundled last-resort snapshot (js/github-snapshot.js, loaded before this
// file on index.html). Read lazily so a missing/late script degrades to
// placeholders rather than throwing.
const snapshot = () => window.FmGithubSnapshot || null;

let rawCache = readCache();
let prefetchedPromise = null;
const getFreshCache = () => (isFresh(rawCache) ? rawCache : null);
const hasAnyCache = (entry) => Boolean(entry && (entry.contrib || entry.events || entry.repos));
const ensureFetch = ({ force = false } = {}) => {
  const fresh = getFreshCache();
  if (!force && fresh) return Promise.resolve(fresh);
  if (!prefetchedPromise) {
    // Repos with proxy fallback: api.github.com 403s (rate limit) are the
    // common case on shared egress IPs, and ungh.cc has its own quota/cache.
    // Mapped to the REST shape renderStats/renderRecentProject consume.
    const fetchRepos = async () => {
      try {
        return await getJSON(`${API}/repos?per_page=100&sort=updated`);
      } catch {
        const data = await getJSON(UNGH_REPOS_API);
        if (!Array.isArray(data?.repos)) throw new Error("ungh repos shape");
        return data.repos.map((r) => {
          const fullName = r.repo || (r.name ? `${USER}/${r.name}` : "");
          const shortName = r.name || (fullName.includes("/") ? fullName.split("/")[1] : fullName);
          return {
            name: shortName,
            full_name: fullName,
            html_url: fullName ? `https://github.com/${fullName}` : "",
            stargazers_count: r.stars || 0,
            fork: Boolean(r.fork),
            pushed_at: r.pushedAt || r.updatedAt || "",
            updated_at: r.updatedAt || "",
            language: r.language || "",
          };
        });
      }
    };
    prefetchedPromise = Promise.allSettled([
      getJSON(CONTRIB_API),
      getJSON(`${API}/events/public?per_page=100`),
      fetchRepos(),
    ]).then(([contribRes, eventsRes, reposRes]) => {
      const contrib = contribRes.status === "fulfilled" ? contribRes.value : null;
      const events = eventsRes.status === "fulfilled" && Array.isArray(eventsRes.value) ? eventsRes.value : null;
      const repos = reposRes.status === "fulfilled" && Array.isArray(reposRes.value) ? reposRes.value : null;
      prefetchedPromise = null;
      // writeCache merges over any stored pieces, so `entry` may hold stale
      // good data for pieces whose fresh fetch just failed — render that.
      const entry = writeCache(contrib, events, repos, rawCache);
      rawCache = hasAnyCache(entry) ? entry : null;
      return entry;
    });
  }
  return prefetchedPromise;
};

let mountedHost = null;
let activeRoot = null;
let teardown = null;
let mountGen = 0;
let relayoutMonths = null;

const unmount = () => {
  mountGen++;
  relayoutMonths = null;
  teardown?.();
  teardown = null;
  activeRoot?.remove();
  activeRoot = null;
  mountedHost = null;
};

const mount = () => {
  const host = document.querySelector("[data-fm-dashboard-host]");
  if (!host) {
    unmount();
    return;
  }
  if (host === mountedHost && activeRoot?.isConnected) return;
  unmount();
  mountedHost = host;
  const gen = ++mountGen;
  ensureFetch();

  const externalPostsEl = document.querySelector("[data-fm-posts-external]");

  // Open-air borderless Activity view: content directly on the ground, zero
  // boxed admin panels. Each band carries data-fm-card-obscure="right" so
  // opening a right-hand app card recedes them in the 60/50/40ms depth wave.
  const TEMPLATE = `
    <div class="fm-dashboard fm-live" aria-label="Live activity">
      <div class="fm-dashboard__panels fm-live__stack">
        <section class="fm-live__band fm-live__gh" data-fm-card-obscure="right" aria-labelledby="fm-dash-gh">
          <div class="fm-live__metrics">
            <div class="fm-live__hero-stat">
              <span class="fm-live__figure fm-number" data-fm-total>—</span>
              <span class="fm-live__label" id="fm-dash-gh">contributions</span>
            </div>
            <div class="fm-live__substats">
              <div class="fm-live__mini">
                <span class="fm-live__mini-val fm-number" data-fm-repos-count>—</span>
                <span class="fm-live__mini-label">public repos</span>
              </div>
              <div class="fm-live__mini">
                <span class="fm-live__mini-val fm-number" data-fm-stars>—</span>
                <span class="fm-live__mini-label">stars</span>
              </div>
            </div>
            <span class="fm-select-wrap fm-year">
              <select class="fm-select fm-year__select" data-fm-year aria-label="Contribution year"></select>
            </span>
          </div>
          <div class="fm-contrib__chart">
            <div class="fm-contrib__days" aria-hidden="true">
              <span></span><span>Mon</span><span></span><span>Wed</span><span></span><span>Fri</span><span></span>
            </div>
            <div class="fm-contrib__plot">
              <div class="fm-contrib__months" data-fm-months aria-hidden="true"></div>
              <div class="fm-contrib__cells" data-fm-cells role="img" aria-label="Contribution heatmap"></div>
            </div>
          </div>
          <div class="fm-live__chart-foot">
            <p class="fm-caption fm-contrib__repos" data-fm-repos></p>
            <div class="fm-contrib__legend">
              <span>Less</span>
              <span class="fm-contrib__scale" aria-hidden="true">
                <i data-level="0"></i><i data-level="1"></i><i data-level="2"></i><i data-level="3"></i><i data-level="4"></i>
              </span>
              <span>More</span>
            </div>
          </div>
        </section>

        <section class="fm-live__band fm-live__pulse" data-fm-card-obscure="right" aria-label="Right now">
          <div class="fm-pulse-grid">
            <a class="fm-pulse-card fm-pulse-card--repo" data-fm-recent-link href="https://github.com/${USER}" target="_blank" rel="noopener">
              <div class="fm-pulse-card__head">
                <span class="fm-pulse-card__kicker">Recently worked on</span>
                <span class="fm-pulse-card__age" data-fm-recent-age></span>
                <span class="fm-pulse-card__arrow" aria-hidden="true">→</span>
              </div>
              <div class="fm-pulse-card__title" data-fm-recent-name>—</div>
              <div class="fm-lang-bar" data-fm-lang-bar aria-hidden="true"></div>
              <div class="fm-lang-legend" data-fm-lang-legend></div>
            </a>

            <div class="fm-pulse-card fm-pulse-card--music" data-fm-listening-card>
              <div class="fm-zune-art" data-fm-listening-art aria-hidden="true">
                <svg viewBox="0 0 48 48"><circle cx="24" cy="24" r="15" fill="none" stroke="currentColor" stroke-width="1.5" opacity="0.5"/><circle cx="24" cy="24" r="5" fill="none" stroke="currentColor" stroke-width="1.5" opacity="0.8"/><circle cx="24" cy="24" r="1.5" fill="currentColor"/></svg>
              </div>
              <div class="fm-zune-meta">
                <span class="fm-pulse-card__kicker" data-fm-listening-kicker>On repeat</span>
                <span class="fm-zune-track" data-fm-listening-track>Nothing playing right now</span>
                <span class="fm-zune-artist" data-fm-listening-artist>YouTube Music</span>
                <span class="fm-zune-album" data-fm-listening-album></span>
              </div>
            </div>
          </div>
        </section>

        <div class="fm-live__cols">
          ${externalPostsEl ? "" : `
          <section class="fm-live__band" data-fm-card-obscure="right" aria-labelledby="fm-dash-writing">
            <div class="fm-live__subhead">
              <h3 class="fm-live__title" id="fm-dash-writing">Writing</h3>
              <a class="fm-live__all" href="${BLOG_URL}">All posts<span aria-hidden="true"> →</span></a>
            </div>
            <div class="fm-posts" data-fm-posts></div>
          </section>`}

          <section class="fm-live__band" data-fm-card-obscure="right" aria-label="Social links">
            <div class="fm-socials" data-fm-socials></div>
          </section>
        </div>
      </div>
    </div>
  `;

  const tpl = document.createElement("template");
  tpl.innerHTML = TEMPLATE.trim();
  const root = tpl.content.firstElementChild;
  activeRoot = root;

  // Inside a Metro stage (live.html), the dashboard lives in-flow at every
  // viewport width rather than hoisting out to document.body.
  const inStage = Boolean(host.closest(".fm-stage, [data-fm-panorama]"));
  const place = () => {
    if (!root.isConnected && !host.isConnected) return;
    if (inStage || inline.matches) {
      if (root.parentNode !== host) host.replaceChildren(root);
    } else {
      const main = document.querySelector("main.home");
      if (main && main.parentNode) {
        if (root.parentNode !== main.parentNode || root.previousSibling !== main) main.after(root);
      } else if (root.parentNode !== document.body) {
        document.body.append(root);
      }
    }
  };
  place();
  const totalEl = root.querySelector("[data-fm-total]");
  const reposCountEl = root.querySelector("[data-fm-repos-count]");
  const starsEl = root.querySelector("[data-fm-stars]");
  const monthsEl = root.querySelector("[data-fm-months]");
  const cellsEl = root.querySelector("[data-fm-cells]");
  const statsEl = root.querySelector(".fm-live__metrics, .fm-stats");
  const chartEl = root.querySelector(".fm-contrib__chart");
  const reposEl = root.querySelector("[data-fm-repos]");
  const recentLinkEl = root.querySelector("[data-fm-recent-link]");
  const recentNameEl = root.querySelector("[data-fm-recent-name]");
  const recentAgeEl = root.querySelector("[data-fm-recent-age]");
  const langBarEl = root.querySelector("[data-fm-lang-bar]");
  const langLegendEl = root.querySelector("[data-fm-lang-legend]");
  const listeningCardEl = root.querySelector("[data-fm-listening-card]");
  const listeningKickerEl = root.querySelector("[data-fm-listening-kicker]");
  const listeningArtEl = root.querySelector("[data-fm-listening-art]");
  const listeningTrackEl = root.querySelector("[data-fm-listening-track]");
  const listeningArtistEl = root.querySelector("[data-fm-listening-artist]");
  const listeningAlbumEl = root.querySelector("[data-fm-listening-album]");
  const postsEl = externalPostsEl || root.querySelector("[data-fm-posts]");
  const socialsEl = root.querySelector("[data-fm-socials]");
  const yearSelect = root.querySelector("[data-fm-year]");

  const el = window.FmEl || (window.FmEl = (tag, cls, text) => {
    const node = document.createElement(tag);
    if (cls) node.className = cls;
    if (text != null) node.textContent = text;
    return node;
  });

  // Re-trigger the settle-in rise on regions whose content just changed
  // (skeleton → data, year switch) with a single shared reflow.
  const settle = (...nodes) => {
    const valid = nodes.filter(Boolean);
    if (!valid.length) return;
    for (const node of valid) node.classList.remove("is-entering");
    void valid[0].offsetWidth;
    for (const node of valid) node.classList.add("is-entering");
  };

  // ---- date helpers (local time) ----
  const startOfDay = (d) => { const x = new Date(d); x.setHours(0, 0, 0, 0); return x; };
  const addDays = (d, n) => new Date(d.getTime() + n * DAY);
  const iso = (d) => `${d.getFullYear()}-${String(d.getMonth() + 1).padStart(2, "0")}-${String(d.getDate()).padStart(2, "0")}`;

  // ---- heatmap (one full calendar year; always scaled to fit the panel) ----
  let allContribs = [];
  let contribYears = [];
  let currentYear = String(new Date().getFullYear());
  let monthLayoutRaf = 0;

  // Hide month labels that would overlap their neighbour at narrow widths.
  // Batch all layout reads before writing visibility to avoid layout thrashing.
  const layoutMonthLabels = () => {
    if (!monthsEl.isConnected) return;
    const labels = [...monthsEl.children].filter((s) => s.textContent);
    const rects = labels.map((lab) => lab.getBoundingClientRect());
    let lastRight = -Infinity;
    labels.forEach((lab, i) => {
      const r = rects[i];
      if (r.left >= lastRight + 4) { lab.style.visibility = "visible"; lastRight = r.right; }
      else { lab.style.visibility = "hidden"; }
    });
  };
  const scheduleMonthLabels = () => {
    if (monthLayoutRaf) cancelAnimationFrame(monthLayoutRaf);
    monthLayoutRaf = requestAnimationFrame(() => {
      monthLayoutRaf = 0;
      if (gen === mountGen) layoutMonthLabels();
    });
  };
  relayoutMonths = scheduleMonthLabels;

  const renderHeatmap = (year, contribs, total, { animate = true } = {}) => {
    const map = new Map(contribs.map((c) => [c.date, c]));
    const y = Number(year);
    const jan1 = startOfDay(new Date(y, 0, 1));
    const dec31 = startOfDay(new Date(y, 11, 31));
    const today = startOfDay(new Date());
    // Always lay out the full calendar year (52–53 weeks), even for the
    // current year: future days render "empty" below. The chart's width
    // and cell size therefore stay constant all year instead of growing
    // a week at a time — and the fit-to-panel tracks never overflow.
    const start = addDays(jan1, -jan1.getDay()); // grid starts on the Sunday on/before Jan 1

    cellsEl.style.display = "";
    monthsEl.style.display = "";
    cellsEl.setAttribute("aria-label", `${total} contributions in ${year}`);

    const monthsFrag = document.createDocumentFragment();
    const cellsFrag = document.createDocumentFragment();
    let prevMonth = -1;
    let weeks = 0;
    for (let ws = start; ws <= dec31; ws = addDays(ws, 7)) {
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
    // minmax(0, 1fr) at every width: the full year always fits the panel,
    // with no minimum cell size and no horizontal scrolling/panning.
    const cols = `repeat(${weeks}, minmax(0, 1fr))`;
    cellsEl.style.gridTemplateColumns = cols;
    monthsEl.style.gridTemplateColumns = cols;
    totalEl.textContent = String(total);
    scheduleMonthLabels();
    if (animate) settle(statsEl, chartEl);
  };

  const renderYear = (year, opts) => {
    currentYear = year;
    const yc = allContribs.filter((c) => c.date.slice(0, 4) === String(year));
    renderHeatmap(year, yc, yc.reduce((s, c) => s + c.count, 0), opts);
  };

  const setupYears = () => {
    const years = [...new Set([...contribYears, ...allContribs.map((c) => c.date.slice(0, 4))])].sort().reverse();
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
  const onResize = () => {
    clearTimeout(resizeTimer);
    resizeTimer = setTimeout(scheduleMonthLabels, 150);
  };
  const onInlineChange = () => {
    place();
    scheduleMonthLabels();
  };
  window.addEventListener("resize", onResize, { passive: true });
  inline.addEventListener?.("change", onInlineChange);
  teardown = () => {
    clearTimeout(resizeTimer);
    if (monthLayoutRaf) { cancelAnimationFrame(monthLayoutRaf); monthLayoutRaf = 0; }
    window.removeEventListener("resize", onResize);
    inline.removeEventListener?.("change", onInlineChange);
  };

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

  // "Contributed to <top 3> and N other repositories" from ranked full names
  // ("owner/repo"). Shared by the live events path and the snapshot fallback.
  const renderContributed = (names, { animate = true } = {}) => {
    const frag = document.createDocumentFragment();
    frag.append(el("span", null, "Contributed to "));
    const top = names.slice(0, 3);
    top.forEach((name, i) => {
      const a = el("a", null, name.split("/")[1] || name);
      a.href = `https://github.com/${name}`;
      a.target = "_blank";
      a.rel = "noopener";
      frag.append(a);
      if (i < top.length - 1) frag.append(el("span", null, ", "));
    });
    const rest = names.length - top.length;
    if (rest > 0) frag.append(el("span", null, ` and ${rest} other repositor${rest === 1 ? "y" : "ies"}`));
    reposEl.replaceChildren(frag);
    if (animate) settle(reposEl);
  };

  const renderRepos = (events, opts) => {
    let names = [];
    if (events && events.length) {
      const counts = new Map();
      for (const ev of events) {
        const name = ev.repo?.name;
        if (name) counts.set(name, (counts.get(name) || 0) + 1);
      }
      names = [...counts.entries()].sort((a, b) => b[1] - a[1]).map(([name]) => name);
    }
    // No usable events (API rate-limited/unavailable and no cached copy):
    // fall back to the bundled snapshot instead of blanking the line.
    if (names.length === 0) names = snapshot()?.contributed || [];
    if (names.length === 0) { reposEl.replaceChildren(); return; }
    renderContributed(names, opts);
  };

  const renderStats = (repos) => {
    if (!repos) {
      const snap = snapshot();
      if (snap) {
        reposCountEl.textContent = String(snap.reposCount);
        starsEl.textContent = String(snap.stars);
        return;
      }
      reposCountEl.textContent = "—"; starsEl.textContent = "—"; return;
    }
    const n = repos.length;
    reposCountEl.textContent = n >= 100 ? "100+" : String(n);
    starsEl.textContent = String(repos.reduce((s, r) => s + (r.stargazers_count || 0), 0));
  };

  // ---- writing (native blog, shared posts.js) + socials ----
  const relativeAge = (isoDate) => {
    if (!isoDate) return "";
    const diffMs = Date.now() - new Date(isoDate).getTime();
    if (!Number.isFinite(diffMs) || diffMs < 0) return "";
    const days = Math.floor(diffMs / DAY);
    if (days <= 0) return "today";
    if (days === 1) return "1d ago";
    if (days < 30) return `${days}d ago`;
    const months = Math.floor(days / 30);
    return months === 1 ? "1mo ago" : `${months}mo ago`;
  };

  const renderLanguages = (langMap) => {
    if (!langBarEl || !langLegendEl) return;
    const entries = Object.entries(langMap || {}).filter(([, v]) => typeof v === "number" && v > 0);
    if (!entries.length) {
      langBarEl.replaceChildren();
      langLegendEl.replaceChildren();
      return;
    }
    const total = entries.reduce((sum, [, v]) => sum + v, 0);
    const top = entries.sort((a, b) => b[1] - a[1]).slice(0, 4);
    const barFrag = document.createDocumentFragment();
    const legFrag = document.createDocumentFragment();
    for (const [name, bytes] of top) {
      const pct = Math.max(1, Math.round((bytes / total) * 100));
      const seg = el("span", "fm-lang-bar__seg");
      seg.style.width = `${(bytes / total) * 100}%`;
      seg.style.background = langColor(name);
      seg.title = `${name} ${pct}%`;
      barFrag.append(seg);

      const item = el("span", "fm-lang-legend__item");
      const swatch = el("i", "fm-lang-legend__swatch");
      swatch.style.background = langColor(name);
      item.append(swatch, el("span", "fm-lang-legend__name", name), el("span", "fm-lang-legend__pct fm-number", `${pct}%`));
      legFrag.append(item);
    }
    langBarEl.replaceChildren(barFrag);
    langLegendEl.replaceChildren(legFrag);
  };

  const fetchRepoLanguages = async (fullName, primaryLang) => {
    const langCacheKey = `fm-gh-langs:${fullName}`;
    let cachedData = null;
    let cachedFp = "";
    try {
      const raw = localStorage.getItem(langCacheKey);
      if (raw) {
        const parsed = JSON.parse(raw);
        if (parsed?.data) {
          cachedData = parsed.data;
          cachedFp = JSON.stringify(parsed.data);
          renderLanguages(cachedData);
          if (typeof parsed.ts === "number" && Date.now() - parsed.ts <= CACHE_TTL) return;
        }
      }
    } catch { /* ignore */ }
    if (!cachedData && primaryLang) renderLanguages({ [primaryLang]: 1 });
    try {
      const map = await getJSON(`https://api.github.com/repos/${fullName}/languages`);
      if (gen !== mountGen || !langBarEl?.isConnected) return;
      if (map && Object.keys(map).length) {
        try { localStorage.setItem(langCacheKey, JSON.stringify({ ts: Date.now(), data: map })); } catch { /* ignore */ }
        if (JSON.stringify(map) !== cachedFp) renderLanguages(map);
      }
    } catch { /* keep cached or primaryLang fallback */ }
  };

  const renderRecentProject = (repos, events) => {
    if (!recentNameEl || !recentLinkEl) return;
    let picked = null;
    if (Array.isArray(repos) && repos.length) {
      const own = repos.filter((r) => !r.fork);
      const list = own.length ? own : repos;
      const sorted = [...list].sort((a, b) =>
        new Date(b.pushed_at || b.updated_at || 0).getTime() - new Date(a.pushed_at || a.updated_at || 0).getTime(),
      );
      const top = sorted[0];
      if (top?.name) {
        picked = {
          name: top.name,
          fullName: top.full_name || `${USER}/${top.name}`,
          href: top.html_url || `https://github.com/${USER}/${top.name}`,
          age: relativeAge(top.pushed_at || top.updated_at),
          language: top.language || "",
        };
      }
    }
    if (!picked && Array.isArray(events)) {
      const push = events.find((e) => e.type === "PushEvent" && e.repo?.name);
      if (push) {
        const full = push.repo.name;
        picked = {
          name: full.startsWith(`${USER}/`) ? full.slice(USER.length + 1) : full,
          fullName: full,
          href: `https://github.com/${full}`,
          age: relativeAge(push.created_at),
          language: "",
        };
      }
    }
    if (!picked) {
      const snapContribs = snapshot()?.contributed;
      const ownSnap = Array.isArray(snapContribs)
        ? snapContribs.find((n) => n.startsWith(`${USER}/`)) || snapContribs[0]
        : null;
      if (ownSnap) {
        picked = {
          name: ownSnap.startsWith(`${USER}/`) ? ownSnap.slice(USER.length + 1) : ownSnap,
          fullName: ownSnap,
          href: `https://github.com/${ownSnap}`,
          age: "",
          language: "",
        };
      }
    }
    if (!picked) return;
    recentLinkEl.href = picked.href;
    recentNameEl.textContent = picked.name;
    if (recentAgeEl) recentAgeEl.textContent = picked.age;
    fetchRepoLanguages(picked.fullName, picked.language);
  };

  const loadListening = async () => {
    if (!listeningTrackEl) return;
    const cfg = LISTENING || {};
    const applyTrack = ({ kicker, track, artist, album, cover, href }) => {
      if (!track || !listeningTrackEl.isConnected) return;
      if (kicker && listeningKickerEl) listeningKickerEl.textContent = kicker;
      listeningTrackEl.textContent = track;
      if (listeningArtistEl) listeningArtistEl.textContent = artist || "";
      if (listeningAlbumEl) listeningAlbumEl.textContent = album || "";
      if (cover && /^https:\/\//.test(cover) && listeningArtEl) {
        const img = document.createElement("img");
        img.src = cover;
        img.alt = album ? `${album} cover` : `${track} cover`;
        img.loading = "lazy";
        img.decoding = "async";
        img.onerror = () => img.remove();
        listeningArtEl.replaceChildren(img);
      }
      if (href && /^https:\/\//.test(href) && listeningCardEl && listeningCardEl.tagName !== "A") {
        const link = el("a", "fm-pulse-card fm-pulse-card--music");
        link.href = href;
        link.target = "_blank";
        link.rel = "noopener";
        while (listeningCardEl.firstChild) link.append(listeningCardEl.firstChild);
        listeningCardEl.replaceWith(link);
      }
    };
    if (cfg.provider === "static" && cfg.track) {
      applyTrack({ kicker: "On repeat", track: cfg.track, artist: cfg.artist, album: cfg.album, cover: cfg.cover, href: cfg.href });
      return;
    }
    if (cfg.provider === "listenbrainz" && cfg.user) {
      try {
        const u = encodeURIComponent(cfg.user);
        const now = await getJSON(`https://api.listenbrainz.org/1/user/${u}/playing-now`);
        const live = now?.payload?.listens?.[0]?.track_metadata;
        if (live?.track_name) {
          const mbid = live.mbid_mapping?.caa_release_mbid || live.additional_info?.release_mbid;
          applyTrack({
            kicker: "Listening now",
            track: live.track_name,
            artist: live.artist_name || "",
            album: live.release_name || "",
            cover: mbid ? `https://coverartarchive.org/release/${encodeURIComponent(mbid)}/front-250` : "",
            href: `https://listenbrainz.org/user/${u}/`,
          });
          return;
        }
        const recent = await getJSON(`https://api.listenbrainz.org/1/user/${u}/listens?count=1`);
        const prev = recent?.payload?.listens?.[0]?.track_metadata;
        if (prev?.track_name) {
          const mbid = prev.mbid_mapping?.caa_release_mbid || prev.additional_info?.release_mbid;
          applyTrack({
            kicker: "On repeat",
            track: prev.track_name,
            artist: prev.artist_name || "",
            album: prev.release_name || "",
            cover: mbid ? `https://coverartarchive.org/release/${encodeURIComponent(mbid)}/front-250` : "",
            href: `https://listenbrainz.org/user/${u}/`,
          });
        }
      } catch { /* stay in calm idle Zune state */ }
      return;
    }
    if (cfg.provider === "lanyard" && cfg.userId) {
      try {
        const res = await getJSON(`https://api.lanyard.rest/v1/users/${encodeURIComponent(cfg.userId)}`);
        const activities = Array.isArray(res?.data?.activities) ? res.data.activities : [];
        const ytm = activities.find((a) => /youtube music/i.test(a.name || ""));
        if (ytm?.details) {
          let cover = "";
          const rawImg = ytm.assets?.large_image || "";
          if (rawImg.startsWith("mp:external/")) {
            const idx = rawImg.indexOf("/https/");
            if (idx !== -1) cover = `https://${rawImg.slice(idx + 7)}`;
          } else if (/^https:\/\//.test(rawImg)) {
            cover = rawImg;
          }
          applyTrack({
            kicker: "Listening now",
            track: ytm.details,
            artist: ytm.state || "",
            album: ytm.assets?.large_text && ytm.assets.large_text !== ytm.name ? ytm.assets.large_text : "",
            cover,
          });
          return;
        }
        const sp = res?.data?.spotify;
        if (sp?.song) {
          applyTrack({
            kicker: "Listening now",
            track: sp.song,
            artist: sp.artist || "",
            album: sp.album || "",
            cover: sp.album_art_url || "",
            href: sp.track_id ? `https://open.spotify.com/track/${sp.track_id}` : "",
          });
        }
      } catch { /* stay in calm idle Zune state */ }
    }
  };

  const renderPosts = () => {
    if (!postsEl) return;
    const posts = Array.isArray(window.FmPosts) ? window.FmPosts : [];
    if (posts.length === 0) {
      if (postsEl.querySelector(".fm-writing-empty")) return;
      const wrap = el("div", "fm-writing-empty");
      wrap.append(
        el("p", "fm-writing-empty__lead", "First notes in progress."),
        el("p", "fm-caption fm-writing-empty__sub", "Short essays on interfaces, fintech systems, and hardware builds will live here as they ship."),
      );
      postsEl.replaceChildren(wrap);
      return;
    }
    const frag = document.createDocumentFragment();
    for (const post of posts.slice(0, 4)) {
      const a = el("a", "fm-post fm-post--editorial");
      a.href = `blog/${post.slug}.html`;
      const head = el("span", "fm-post__head");
      head.append(el("span", "fm-post__title", post.title), el("span", "fm-post__date fm-number", post.date));
      a.append(head);
      if (post.summary) a.append(el("span", "fm-post__summary", post.summary));
      frag.append(a);
    }
    postsEl.replaceChildren(frag);
  };

  const renderSocials = () => {
    const frag = document.createDocumentFragment();
    const handleLink = ({ name, handle, href }) => {
      const link = el("a", "fm-social__handle-link", handle);
      link.href = href;
      link.target = "_blank";
      link.rel = "noopener";
      link.setAttribute("aria-label", `${name} ${handle}`);
      return link;
    };
    for (const s of SOCIALS) {
      const icon = el("span", "fm-social__icon");
      icon.setAttribute("aria-hidden", "true");
      icon.innerHTML = ICONS[s.icon]; // trusted static markup
      if (s.alt) {
        // Two destinations in one row: links can't nest inside the row's
        // <a>, so the row is a plain container and each handle is its own
        // link (`@x_handle · @bluesky_handle`, wrapping on narrow panels).
        const row = el("div", "fm-social fm-social--split");
        // Overlapping logos (bird + butterfly, hollow intersection with
        // crossing outlines) so the row reads as one combined destination.
        icon.classList.add("fm-social__icon--overlap");
        icon.innerHTML = ICONS.twitterBlueskyOverlap; // trusted static markup
        const handles = el("span", "fm-social__handle fm-social__handles");
        const sep = el("span", null, "·");
        sep.setAttribute("aria-hidden", "true");
        handles.append(handleLink(s), sep, handleLink(s.alt));
        const arrow = el("span", "fm-social__arrow", "→");
        arrow.setAttribute("aria-hidden", "true");
        row.append(icon, el("span", "fm-social__name", s.name), handles, arrow);
        frag.append(row);
        continue;
      }
      const a = el("a", "fm-social");
      a.href = s.href;
      a.target = "_blank";
      a.rel = "noopener";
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

  const render = (contrib, events, repos, { animate = true } = {}) => {
    const hasContrib = Boolean(contrib && Array.isArray(contrib.contributions) && (contrib.contributions.length || contrib.years?.length));
    contribYears = hasContrib && Array.isArray(contrib.years) ? contrib.years : [];
    allContribs = hasContrib
      ? contrib.contributions
      : contribsFromEvents(events);
    if (allContribs.length === 0 && contribYears.length === 0) {
      chartMessage(el("p", "fm-note", "Contribution graph unavailable — view it on GitHub."));
      totalEl.textContent = "—";
      yearSelect.replaceChildren();
      if (animate) settle(chartEl);
    } else {
      setupYears();
      renderYear(currentYear, { animate });
    }
    renderRepos(events, { animate });
    renderStats(repos);
    renderRecentProject(repos, events);
  };

  const load = async () => {
    const fresh = getFreshCache();
    if (fresh) {
      render(fresh.contrib, fresh.events, fresh.repos, { animate: false });
      return;
    }
    if (hasAnyCache(rawCache)) {
      const prevFp = cacheFingerprint(rawCache);
      render(rawCache.contrib, rawCache.events, rawCache.repos, { animate: false });
      const data = await ensureFetch({ force: true });
      if (gen !== mountGen) return;
      if (cacheFingerprint(data) !== prevFp) {
        render(data.contrib, data.events, data.repos, { animate: true });
      }
      return;
    }
    showSkeleton();
    const data = await ensureFetch();
    if (gen !== mountGen) return;
    render(data.contrib, data.events, data.repos, { animate: true });
  };

  renderPosts();
  renderSocials();
  loadListening();
  load();
};

mount();

// bfcache restores replay the page turnstile (transitions.js); replay the
// panel deal-in alongside it.
window.addEventListener("pageshow", (event) => {
  if (!event.persisted || reduceMotion.matches || !activeRoot?.isConnected) return;
  activeRoot.classList.remove("is-leaving");
  const panels = activeRoot.querySelectorAll(".fm-dashboard__panels > .fm-panel");
  panels.forEach((panel) => { panel.style.animation = "none"; });
  void activeRoot.offsetWidth;
  panels.forEach((panel) => { panel.style.animation = ""; });
});

window.FmDashboard = { mount, unmount, relayout: () => relayoutMonths?.() };
})();