// Authentic Windows Phone 7 / Windows 8 / MDL motion engine + no-reload SPA swaps.
//   1. Non-looping Persistent Panorama (index.html — lab.html — personal.html):
//      Three worlds arranged in fixed spatial order [0: daksh shrivastav, 1: lab,
//      2: personal] that never rearrange or loop. Both the skyline and the content
//      canvases below slide off-screen / on-screen with ZERO fade-to-transparent,
//      leaving a persistent --pano-peek (~20-34px) sliver of the previous canvas
//      visible and clickable at the left viewport margin while keeping the top
//      bar, right spoke rail, and footer anchored.
//   2. Hierarchical Metro Turnstile (orthogonal spoke rail, work tiles, selected
//      stages, galleries, and writing):
//      Coherent left-hinged 3D swing (-deg in / +deg out on Forward drill-down,
//      reversed on Backward return up the hierarchy), keeping the right spoke
//      separator anchored while gliding its untinted .fm-spokes::before bar.
(() => {
  const reduceMotion = window.matchMedia("(prefers-reduced-motion: reduce)");
  const compactTurn = window.matchMedia("(max-width: 1023.98px)");
  const desktopStage = window.matchMedia("(min-width: 1024px)");
  const root = document.documentElement;
  if (!document.querySelector(".home")) return;

  const EASE_OUT = "cubic-bezier(0.1, 0.9, 0.2, 1)";
  const EASE_IN_OUT = "cubic-bezier(0.2, 0, 0, 1)";

  let ownAmbient = root.dataset.ambientTarget || root.dataset.ambient || "home";
  let currentPath = window.location.pathname + window.location.search;
  let navGen = 0;
  let activeAnims = [];
  let activeAppBarGhosts = [];
  let activeCameraOut = null;
  let activeMidStage = null;
  let activeStageCleanup = null;
  let settleTimer = 0;
  let historyIdx = typeof history.state?.idx === "number" ? history.state.idx : 0;

  // Sanitized stage snapshots keyed by page name ("index.html", "lab.html", "personal.html")
  // so persistent left-edge peeks (and 2-step 0 <-> 2 pans) reflect live content.
  const panoSnapCache = new Map();
  let lastSnapVpWidth = window.innerWidth;
  const isFreshSnap = (entry) => Boolean(entry && Math.abs((entry.vpWidth || 0) - window.innerWidth) <= 24);
  const getValidSnap = (pageName) => {
    const entry = panoSnapCache.get(pageName);
    if (!entry) return null;
    if (!isFreshSnap(entry)) {
      panoSnapCache.delete(pageName);
      return null;
    }
    return entry;
  };

  const cancelActiveAnims = () => {
    activeAnims.forEach((a) => { try { a.cancel(); } catch { /* ignore */ } });
    activeAnims = [];
  };

  const cleanupOverlays = () => {
    if (settleTimer) { window.clearTimeout(settleTimer); settleTimer = 0; }
    cancelActiveAnims();
    if (activeStageCleanup) {
      const fn = activeStageCleanup;
      activeStageCleanup = null;
      try { fn(); } catch { /* ignore */ }
    }
    if (activeMidStage) { activeMidStage.remove(); activeMidStage = null; }
    if (activeCameraOut) { activeCameraOut.remove(); activeCameraOut = null; }
    if (activeAppBarGhosts.length) {
      activeAppBarGhosts.forEach((g) => g.remove());
      activeAppBarGhosts = [];
    }
    root.classList.remove("is-turning");
  };

  const PAGE_NAME = (href) => {
    try {
      const p = new URL(href, window.location.href).pathname.split("/").pop() || "index.html";
      return p === "" ? "index.html" : p;
    } catch { return "index.html"; }
  };

  // Fixed linear (non-looping) Panorama strip: 0 -> 1 -> 2.
  const PANORAMA_STRIP = ["index.html", "lab.html", "personal.html"];
  const PANORAMA_LABELS = {
    "index.html": "Daksh Shrivastav",
    "lab.html": "Lab",
    "personal.html": "Personal",
  };

  const SPOKE_SLOTS = {
    "index.html": 0,
    "design.html": 1,
    "selected-design.html": 1,
    "software.html": 2,
    "selected-software.html": 2,
    "hardware.html": 3,
    "selected-hardware.html": 3,
    "blog.html": 4,
  };

  const getSpokeState = (href) => {
    const name = PAGE_NAME(href);
    const slot = SPOKE_SLOTS[name];
    return typeof slot === "number"
      ? { idx: slot, op: 1 }
      : { idx: 0, op: 0 };
  };

  const pageDepth = (href) => {
    const name = PAGE_NAME(href);
    if (PANORAMA_STRIP.includes(name)) return 0;
    if (name.startsWith("selected-")) return 1;
    if (name === "design.html" || name === "software.html" || name === "hardware.html" || name === "blog.html") return 2;
    return 3;
  };

  // Align the non-looping Panorama skyline so the active <h1> sits flush at
  // --stage-pad-l on desktop while the previous heading peeks into the left margin.
  // On mobile (<1024px), keep the skyline natively scrollable with a generous
  // left peek of the previous title so users can perceive and tap back cleanly.
  const computeMobileSkyScroll = (sky) => {
    const title = sky.querySelector(".fm-stage__title");
    if (!title) return 0;
    const maxScroll = Math.max(0, sky.scrollWidth - sky.clientWidth);
    if (maxScroll === 0 || title === sky.firstElementChild) return 0;
    const peekPad = 76;
    return Math.max(0, Math.min(maxScroll, Math.round(title.offsetLeft - peekPad)));
  };

  const syncPanoramaSkyline = (stage) => {
    const sky = stage?.querySelector(".fm-stage__skyline[data-pano-idx]");
    if (!sky) return 0;
    if (!desktopStage.matches) {
      sky.style.removeProperty("--sky-shift");
      const target = computeMobileSkyScroll(sky);
      sky.scrollLeft = target;
      return 0;
    }
    const title = sky.querySelector(".fm-stage__title");
    const first = sky.firstElementChild;
    if (!title || !first) return 0;
    if (title === first) {
      sky.style.removeProperty("--sky-shift");
      return 0;
    }
    const shift = -(title.offsetLeft - first.offsetLeft);
    sky.style.setProperty("--sky-shift", `${shift}px`);
    return shift;
  };

  // Build an inert, ID-free visual clone of a stage's .fm-stage__main content
  // columns (excluding .fm-spokes and overlay hosts) for persistent left-edge
  // peeks and intermediate 2-step Panorama pans.
  const snapshotPanoramaBody = (stageEl) => {
    const body = stageEl?.querySelector(".fm-stage__main");
    if (!body) return null;
    const clone = body.cloneNode(true);
    clone.querySelectorAll(".fm-spokes, [data-fm-contact-host], [data-fm-resume-host]").forEach((n) => n.remove());
    clone.querySelectorAll("[id]").forEach((n) => n.removeAttribute("id"));
    clone.querySelectorAll("*").forEach((n) => {
      for (const attr of [...n.attributes]) {
        if (attr.name.startsWith("data-fm-")) n.removeAttribute(attr.name);
      }
      n.classList?.remove("is-receded", "is-lit");
    });
    clone.style.clipPath = "";
    clone.style.transform = "";
    clone.inert = true;
    clone.setAttribute("aria-hidden", "true");
    return clone;
  };

  const fallbackMainHeight = (pageName) => (
    pageName === "lab.html"
      ? Math.min(480, Math.max(360, Math.round(window.innerHeight * 0.46)))
      : Math.min(740, Math.max(520, Math.round(window.innerHeight * 0.69)))
  );

  const getRestingOpacity = (el) => {
    const cs = getComputedStyle(el);
    const raw = parseFloat(cs.getPropertyValue("--rest-op"));
    if (Number.isFinite(raw)) return raw;
    const op = parseFloat(cs.opacity);
    return Number.isFinite(op) ? op : 1;
  };

  const recordStageSnapshot = (pageName, stageEl, preGeom = null) => {
    if (!PANORAMA_STRIP.includes(pageName) || !stageEl) return null;
    const clone = snapshotPanoramaBody(stageEl);
    if (!clone) return null;
    let laneWidth = null;
    let fullMainWidth = null;
    let height = null;
    let geom = preGeom;
    if (stageEl.isConnected) {
      if (!geom) geom = measureContentLane(stageEl);
      if (geom) {
        laneWidth = geom.laneWidth;
        fullMainWidth = Math.round(geom.mainRect.width);
        height = geom.height;
      }
    }
    const entry = { clone, laneWidth, fullMainWidth, height, vpWidth: window.innerWidth };
    panoSnapCache.set(pageName, entry);
    return geom;
  };

  // Find the true rightmost painted pixel of a column (accounting for borderless
  // text columns whose wrapped lines end left of their CSS Grid track box).
  const getVisualRight = (colEl) => {
    if (!colEl) return 0;
    const box = colEl.getBoundingClientRect();
    let maxR = 0;
    for (const child of colEl.querySelectorAll(".fm-tile, .fm-pulse-card, .fm-lang-bar, .fm-contrib__legend, .fm-year__select, .fm-social, .fm-hobby-item")) {
      const r = child.getBoundingClientRect().right;
      if (r > maxR) maxR = r;
    }
    try {
      const range = document.createRange();
      const filter = {
        acceptNode(node) {
          if (!node.nodeValue || !node.nodeValue.trim()) return NodeFilter.FILTER_REJECT;
          if (node.parentElement?.closest(".fm-contrib__cells")) return NodeFilter.FILTER_REJECT;
          return NodeFilter.FILTER_ACCEPT;
        },
      };
      const walker = document.createTreeWalker(colEl, NodeFilter.SHOW_TEXT, filter);
      let tNode;
      while ((tNode = walker.nextNode())) {
        range.selectNodeContents(tNode);
        const rr = range.getBoundingClientRect().right;
        if (rr > maxR) maxR = rr;
      }
    } catch { /* ignore */ }
    return maxR > box.left + 40 ? Math.min(box.right, maxR) : box.right;
  };

  const measureContentLane = (stageEl) => {
    const body = stageEl?.querySelector(".fm-stage__main");
    if (!body) return null;
    const stageRect = stageEl.getBoundingClientRect();
    const mainRect = body.getBoundingClientRect();
    const spokes = stageEl.querySelector(".fm-spokes");
    const spokesRect = spokes ? spokes.getBoundingClientRect() : null;
    const hasSideSpokes = Boolean(
      spokesRect &&
      spokesRect.width > 0 &&
      spokesRect.left > mainRect.left + 220 &&
      Math.abs(spokesRect.top - mainRect.top) < 80,
    );
    const contentCols = [...body.children].filter((c) => !c.classList.contains("fm-spokes"));
    const lastCol = contentCols.at(-1);
    const lastColRight = lastCol ? getVisualRight(lastCol) : mainRect.right;
    const padLeft = Math.max(0, Math.round(mainRect.left - stageRect.left));
    const clipRightViewport = hasSideSpokes
      ? Math.round(spokesRect.left - 12)
      : Math.round(mainRect.right);
    const contentRightViewport = hasSideSpokes
      ? Math.round(lastColRight)
      : Math.round(mainRect.right);
    const laneWidth = Math.max(280, Math.round(contentRightViewport - mainRect.left));
    const peekRaw = parseFloat(getComputedStyle(stageEl).getPropertyValue("--pano-peek"));
    const panoPeek = Number.isFinite(peekRaw) && peekRaw > 0
      ? Math.round(peekRaw)
      : Math.min(34, Math.max(16, Math.round(padLeft * 0.28)));
    const gap = Math.max(16, padLeft - panoPeek);
    const stride = Math.max(280, Math.round(contentRightViewport - stageRect.left) - panoPeek);
    const topInStage = Math.round(mainRect.top - stageRect.top);
    return {
      body,
      spokes,
      stageRect,
      mainRect,
      spokesRect,
      hasSideSpokes,
      padLeft,
      clipRightViewport,
      contentRightViewport,
      laneWidth,
      panoPeek,
      gap,
      stride,
      topInStage,
      height: Math.round(mainRect.height),
    };
  };

  const syncBackButton = () => {
    const btn = document.querySelector("[data-fm-back]");
    if (!btn) return;
    const isHome = PAGE_NAME(window.location.href) === "index.html";
    const homeStage = document.querySelector(".fm-stage--home");
    const hasHomeSubTab = Boolean(compactTurn.matches && homeStage && homeStage.dataset.homeTab && homeStage.dataset.homeTab !== "activity");
    const hasAppBarOpen = Boolean(document.querySelector(".fm-spokes.is-appbar-open"));
    const hasSubView =
      hasAppBarOpen ||
      hasHomeSubTab ||
      Boolean(window.FmShowcase?.isFiltered?.()) ||
      Boolean(document.querySelector(".fm-stage--personal.is-gallery-open"));
    const canGoBack = historyIdx > 0 || hasSubView || !isHome;
    if (canGoBack) {
      btn.removeAttribute("aria-disabled");
      btn.removeAttribute("tabindex");
    } else {
      btn.setAttribute("aria-disabled", "true");
      btn.setAttribute("tabindex", "-1");
    }
  };

  const loadedScripts = new Set();
  const prefetchedScripts = new Set();
  document.querySelectorAll("script[src]").forEach((s) => {
    try { loadedScripts.add(new URL(s.src, window.location.href).pathname); } catch { /* ignore */ }
  });

  const prefetchScriptsFromHtml = (html, baseUrl) => {
    if (!canPrefetch() || !html) return;
    const re = /<script\b[^>]*\bsrc=["']([^"']+)["'][^>]*>/gi;
    let m;
    while ((m = re.exec(html)) !== null) {
      let url;
      try { url = new URL(m[1], baseUrl); } catch { continue; }
      const p = url.pathname;
      if (p.endsWith("/theme-init.js") || loadedScripts.has(p) || prefetchedScripts.has(p)) continue;
      prefetchedScripts.add(p);
      const link = document.createElement("link");
      link.rel = "prefetch";
      link.as = "script";
      link.href = url.href;
      document.head.append(link);
    }
  };

  const pageCache = new Map();
  const cacheKey = (href) => {
    const u = new URL(href, window.location.href);
    u.hash = "";
    return u.href;
  };

  const canPrefetch = () => {
    const conn = navigator.connection;
    return !(conn && (conn.saveData || /(^|-)2g$/.test(conn.effectiveType || "")));
  };

  const internalHref = (link) => {
    if (!link || link.target === "_blank" || link.hasAttribute("download")) return null;
    let url;
    try { url = new URL(link.href, window.location.href); } catch { return null; }
    if (url.origin !== window.location.origin) return null;
    if (url.pathname === window.location.pathname && url.search === window.location.search) return null;
    return url.href;
  };

  const fetchPage = (href) => {
    const key = cacheKey(href);
    let pending = pageCache.get(key);
    if (!pending) {
      pending = fetch(key, { credentials: "same-origin" })
        .then((res) => {
          if (!res.ok) throw new Error(`HTTP ${res.status}`);
          const type = res.headers.get("content-type") || "";
          if (type && !type.includes("text/html")) throw new Error("not-html");
          return res.text().then((html) => ({ html, url: res.url || key }));
        })
        .catch((err) => {
          pageCache.delete(key);
          throw err;
        });
      pageCache.set(key, pending);
    }
    return pending;
  };

  const prefetch = (href) => {
    if (!href || !/^https?:/i.test(href) || !canPrefetch()) return;
    fetchPage(href)
      .then((fetched) => prefetchScriptsFromHtml(fetched.html, fetched.url))
      .catch(() => { /* ignore speculative prefetch failure */ });
  };

  const ensurePanoramaSnapshot = async (pageName) => {
    const cached = getValidSnap(pageName);
    if (cached) return cached;
    const fetched = await fetchPage(pageName).catch(() => null);
    if (!fetched) return null;
    const doc = new DOMParser().parseFromString(fetched.html, "text/html");
    const main = doc.querySelector("main.home.fm-stage");
    if (!main) return null;
    recordStageSnapshot(pageName, main);
    return getValidSnap(pageName);
  };

  // Mount (or refresh) the persistent left-edge peek of the previous Panorama
  // canvas on lab.html (pane 1 -> peeks index.html) and personal.html (pane 2 -> peeks lab.html).
  const mountPanoramaPeekSync = (stageEl, prevName, entry, { hiddenDuringPan = false, geom: preGeom = null } = {}) => {
    if (!stageEl || !entry?.clone || !desktopStage.matches) return null;
    stageEl.querySelectorAll(":scope > .fm-pano-peek").forEach((n) => n.remove());
    const geom = preGeom || measureContentLane(stageEl);
    if (!geom || geom.panoPeek < 8) return null;

    const foot = stageEl.querySelector(".fm-stage__foot");
    const footTop = foot ? Math.round(foot.getBoundingClientRect().top - geom.stageRect.top) : Math.round(geom.stageRect.height);
    const maxSafeHeight = Math.max(120, footTop - geom.topInStage - 10);
    const innerHeight = entry.height || fallbackMainHeight(prevName);
    const innerFullWidth = entry.fullMainWidth || Math.round(geom.mainRect.width);

    const peekWrap = document.createElement("div");
    peekWrap.className = "fm-pano-peek";
    peekWrap.dataset.fmCardObscure = "left";
    peekWrap.style.top = `${geom.topInStage}px`;
    peekWrap.style.width = `${geom.panoPeek}px`;
    peekWrap.style.height = `${Math.min(innerHeight, maxSafeHeight)}px`;
    if (hiddenDuringPan) peekWrap.style.visibility = "hidden";

    const inner = entry.clone.cloneNode(true);
    inner.classList.add("fm-pano-peek__stage");
    inner.style.width = `${innerFullWidth}px`;
    inner.style.height = `${innerHeight}px`;
    inner.style.marginTop = "0";
    // Append a spacer matching .fm-spokes's grid column so 3-column grid tracks
    // compute identical widths to the live stage.
    if (geom.hasSideSpokes) {
      const spacer = document.createElement("div");
      spacer.setAttribute("aria-hidden", "true");
      spacer.setAttribute("data-pano-spacer", "");
      inner.append(spacer);
    }

    const hit = document.createElement("a");
    hit.className = "fm-pano-peek__hit";
    hit.href = prevName;
    hit.tabIndex = -1;
    hit.setAttribute("aria-label", `Back to ${PANORAMA_LABELS[prevName] || prevName}`);
    peekWrap.append(inner, hit);
    stageEl.append(peekWrap);

    let innerContentWidth = entry.laneWidth;
    if (!Number.isFinite(innerContentWidth) || innerContentWidth < 280) {
      const innerCols = [...inner.children].filter((c) => !c.hasAttribute("data-pano-spacer"));
      const innerLast = innerCols.at(-1);
      const innerRect = inner.getBoundingClientRect();
      const innerVisualRight = innerLast ? getVisualRight(innerLast) - innerRect.left : geom.laneWidth;
      innerContentWidth = Math.max(280, Math.round(innerVisualRight));
    }
    inner.style.transform = `translate3d(${-(innerContentWidth - geom.panoPeek)}px, 0, 0)`;
    return peekWrap;
  };

  const mountPanoramaPeek = async (stageEl, { hiddenDuringPan = false } = {}) => {
    if (!stageEl) return null;
    stageEl.querySelectorAll(":scope > .fm-pano-peek").forEach((n) => n.remove());
    if (!desktopStage.matches) return null;

    const sky = stageEl.querySelector(".fm-stage__skyline[data-pano-idx]");
    const idx = sky ? Number(sky.dataset.panoIdx) : -1;
    if (!(idx > 0 && idx < PANORAMA_STRIP.length)) return null;

    const prevName = PANORAMA_STRIP[idx - 1];
    const cached = getValidSnap(prevName);
    if (cached) {
      return mountPanoramaPeekSync(stageEl, prevName, cached, { hiddenDuringPan });
    }
    const entry = await ensurePanoramaSnapshot(prevName);
    if (!entry || !stageEl.isConnected) return null;
    return mountPanoramaPeekSync(stageEl, prevName, entry, { hiddenDuringPan });
  };

  const ensureScripts = (scriptUrls) => {
    const needed = [];
    for (const url of scriptUrls) {
      let pathname;
      try { pathname = new URL(url).pathname; } catch { continue; }
      if (pathname.endsWith("/theme-init.js") || loadedScripts.has(pathname)) continue;
      loadedScripts.add(pathname);
      needed.push({ url, pathname });
    }
    if (!needed.length) return Promise.resolve();
    return Promise.all(
      needed.map(({ url, pathname }) => new Promise((resolve, reject) => {
        const s = document.createElement("script");
        s.src = url;
        s.async = false;
        s.onload = resolve;
        s.onerror = () => { loadedScripts.delete(pathname); reject(new Error(url)); };
        document.body.append(s);
      })),
    );
  };

  const hardNavigate = (href) => {
    try { sessionStorage.setItem("fm-ambient-from", ownAmbient); } catch { /* ignore */ }
    window.location.href = href;
  };

  // Non-looping Panorama coordinates:
  //   index.html (0) <-> lab.html (1) <-> personal.html (2)
  //   steps = toIdx - fromIdx in {-2, -1, +1, +2} — strictly linear, never wraps!
  const resolveMotion = (fromHref, toHref, navDir) => {
    const from = PAGE_NAME(fromHref);
    const to = PAGE_NAME(toHref);
    const hiFrom = PANORAMA_STRIP.indexOf(from);
    const hiTo = PANORAMA_STRIP.indexOf(to);

    if (hiFrom !== -1 && hiTo !== -1 && hiFrom !== hiTo) {
      return { kind: "panorama", fromIdx: hiFrom, toIdx: hiTo, steps: hiTo - hiFrom };
    }

    const dFrom = pageDepth(fromHref);
    const dTo = pageDepth(toHref);
    const turnDir = navDir === "backward" || dTo < dFrom ? "backward" : "forward";
    return { kind: "turn", direction: turnDir };
  };

  const animateSpokeIndicator = (spokes, prevSpoke, nextSpoke) => {
    if (!spokes || !desktopStage.matches || reduceMotion.matches) return;
    const startIdx = prevSpoke.op > 0 ? prevSpoke.idx : nextSpoke.idx;
    const endIdx = nextSpoke.op > 0 ? nextSpoke.idx : startIdx;
    const startOp = prevSpoke.op > 0 ? 0.18 : 0;
    const endOp = nextSpoke.op;
    if (startOp === 0 && endOp === 0) return;

    spokes.style.removeProperty("--spoke-pos");
    spokes.style.removeProperty("--spoke-op");

    const dur = endOp > 0 ? 380 : 240;
    try {
      activeAnims.push(spokes.animate(
        [
          { transform: `translateY(${startIdx * 100}%)` },
          { transform: `translateY(${endIdx * 100}%)` },
        ],
        { duration: dur, easing: EASE_OUT, pseudoElement: "::before" },
      ));
      activeAnims.push(spokes.animate(
        endOp > 0
          ? [
              { opacity: startOp },
              { opacity: 1, offset: 0.24 },
              { opacity: 0.35, offset: 0.52 },
              { opacity: 1 },
            ]
          : [
              { opacity: 1 },
              { opacity: 0 },
            ],
        { duration: dur, easing: EASE_OUT, pseudoElement: "::before" },
      ));
    } catch {
      spokes.style.setProperty("--spoke-pos", String(startIdx));
      spokes.style.setProperty("--spoke-op", String(prevSpoke.op));
      void spokes.offsetWidth;
      requestAnimationFrame(() => {
        requestAnimationFrame(() => {
          spokes.style.removeProperty("--spoke-pos");
          spokes.style.removeProperty("--spoke-op");
        });
      });
    }
  };

  const collectTurnTargets = (stage) => {
    const skyItems = [];
    const sky = stage.querySelector(".fm-stage__skyline");
    if (sky) skyItems.push(...sky.children);

    const contentBands = [];
    if (compactTurn.matches) {
      const homePivot = stage.querySelector(".fm-home-pivot");
      if (homePivot) contentBands.push(homePivot);
    }
    const main = stage.querySelector(".fm-stage__main");
    if (main) {
      for (const child of main.children) {
        if (child.classList.contains("fm-spokes")) continue;
        if (child.classList.contains("folio-viewport")) {
          const activePane = child.querySelector(".folio-pane.is-active") || child;
          const pieces = [...activePane.querySelectorAll(".folio-piece:not([hidden])")];
          if (pieces.length) {
            contentBands.push(...pieces);
            continue;
          }
        }
        contentBands.push(child);
      }
    }

    const rail = stage.querySelector(".fm-spokes");
    const spokeItems = rail && !compactTurn.matches
      ? [...rail.querySelectorAll(".fm-spokes__circle, .fm-spokes__link")]
      : [];

    return { skyItems, contentBands, spokeItems };
  };

  const runTurnstileOut = (stage, direction) => {
    if (reduceMotion.matches || !stage) return Promise.resolve();
    if (!stage.classList.contains("fm-stage")) {
      stage.classList.add("is-leaving");
      return new Promise((resolve) => { window.setTimeout(resolve, 260); });
    }

    // Batch all layout & computed-style reads BEFORE mutating classes/styles.
    const fitsViewport = stage.offsetHeight <= window.innerHeight + 1;
    const { skyItems, contentBands, spokeItems } = collectTurnTargets(stage);
    const skyShiftRaw = desktopStage.matches
      ? (parseFloat(stage.querySelector(".fm-stage__skyline[data-pano-idx]")?.style.getPropertyValue("--sky-shift")) || 0)
      : 0;
    const peekNode = stage.querySelector(":scope > .fm-pano-peek");
    const rail = stage.querySelector(".fm-spokes");
    const skyOps = skyItems.map((el) => {
      const liveOp = parseFloat(getComputedStyle(el).opacity);
      return Number.isFinite(liveOp) ? liveOp : getRestingOpacity(el);
    });
    const spokeOps = spokeItems.map((el) => {
      const liveOp = parseFloat(getComputedStyle(el).opacity);
      return Number.isFinite(liveOp) ? liveOp : getRestingOpacity(el);
    });
    let railBarOp = 0;
    if (rail && desktopStage.matches) {
      try { railBarOp = parseFloat(getComputedStyle(rail, "::before").opacity) || 0; } catch { /* ignore */ }
    }

    stage.classList.add("is-js-motion");
    stage.style.pointerEvents = "none";

    if (fitsViewport) {
      root.classList.add("is-turning");
    }

    const compact = compactTurn.matches;
    const isFwd = direction !== "backward";
    const persp = compact ? 1800 : 1600;
    const toDeg = isFwd ? (compact ? 3.5 : 9) : (compact ? -3.5 : -9);
    const toX = isFwd ? (compact ? -7 : -20) : (compact ? 7 : 20);
    const spokePersp = compact ? 1600 : 1000;
    const spokeToDeg = isFwd ? (compact ? 7 : 20) : (compact ? -7 : -20);
    const dur = 195;
    const colStagger = 20;
    const spokeStagger = 14;

    const anims = [];
    let maxEnd = dur;

    if (peekNode) {
      anims.push(peekNode.animate([{ opacity: 0.38 }, { opacity: 0 }], { duration: 150, easing: EASE_IN_OUT, fill: "forwards" }));
    }

    skyItems.forEach((el, idx) => {
      const delay = idx * 14;
      const startOp = skyOps[idx];
      el.style.transformOrigin = "left center";
      anims.push(el.animate(
        [
          { opacity: startOp, transform: `perspective(${persp}px) translate3d(${skyShiftRaw}px, 0, 0) rotateY(0deg)` },
          { opacity: 0, transform: `perspective(${persp}px) translate3d(${skyShiftRaw + toX}px, 0, 0) rotateY(${toDeg}deg)` },
        ],
        { duration: dur, delay, easing: EASE_IN_OUT, fill: "forwards" },
      ));
      maxEnd = Math.max(maxEnd, delay + dur);
    });

    const bandFrames = [
      { opacity: 1, transform: `perspective(${persp}px) translate3d(0, 0, 0) rotateY(0deg)` },
      { opacity: 0, transform: `perspective(${persp}px) translate3d(${toX}px, 0, 0) rotateY(${toDeg}deg)` },
    ];

    const orderedBands = isFwd ? contentBands : [...contentBands].reverse();
    orderedBands.forEach((el, idx) => {
      const delay = 14 + idx * colStagger;
      el.style.transformOrigin = "left center";
      anims.push(el.animate(bandFrames, { duration: dur, delay, easing: EASE_IN_OUT, fill: "forwards" }));
      maxEnd = Math.max(maxEnd, delay + dur);
    });

    if (rail && railBarOp > 0) {
      try {
        anims.push(rail.animate(
          [{ opacity: railBarOp }, { opacity: 0.18 }],
          { duration: 175, easing: EASE_IN_OUT, fill: "forwards", pseudoElement: "::before" },
        ));
      } catch { /* ignore */ }
    }

    spokeItems.forEach((el, idx) => {
      const delay = idx * spokeStagger;
      const startOp = spokeOps[idx];
      el.style.transformOrigin = compact ? "left center" : "-20px 50%";
      anims.push(el.animate(
        [
          { opacity: startOp, transform: `perspective(${spokePersp}px) rotateY(0deg)` },
          { opacity: 0, transform: `perspective(${spokePersp}px) rotateY(${spokeToDeg}deg)` },
        ],
        { duration: 175, delay, easing: EASE_IN_OUT, fill: "forwards" },
      ));
      maxEnd = Math.max(maxEnd, delay + 175);
    });

    activeAnims.push(...anims);
    return new Promise((resolve) => {
      window.setTimeout(resolve, maxEnd);
    });
  };

  const runTurnstileIn = (stage, direction, gen) => {
    if (reduceMotion.matches || !stage || !stage.classList.contains("fm-stage")) return;

    // Batch all layout & computed-style reads BEFORE mutating classes/styles.
    const fitsViewport = stage.offsetHeight <= window.innerHeight + 1;
    const skyShift = syncPanoramaSkyline(stage);
    const { skyItems, contentBands, spokeItems } = collectTurnTargets(stage);
    const skyOps = skyItems.map((el) => getRestingOpacity(el));
    const spokeOps = spokeItems.map((el) => getRestingOpacity(el));

    stage.classList.add("is-js-motion");

    if (fitsViewport) {
      root.classList.add("is-turning");
    }

    const compact = compactTurn.matches;
    const isFwd = direction !== "backward";
    const persp = compact ? 1800 : 1600;
    const fromDeg = isFwd ? (compact ? -4 : -11) : (compact ? 4 : 10);
    const fromX = isFwd ? (compact ? 8 : 26) : (compact ? -8 : -24);
    const spokePersp = compact ? 1600 : 1000;
    const spokeFromDeg = isFwd ? (compact ? -8 : -22) : (compact ? 8 : 20);
    const dur = 400;
    const colStagger = 28;
    const spokeStagger = 18;

    const anims = [];
    const touched = [];
    let maxEnd = dur;

    skyItems.forEach((el, idx) => {
      const delay = idx * 18;
      const targetOp = skyOps[idx];
      el.style.transformOrigin = "left center";
      touched.push(el);
      anims.push(el.animate(
        [
          { opacity: 0, transform: `perspective(${persp}px) translate3d(${skyShift + fromX}px, 0, 0) rotateY(${fromDeg}deg)` },
          { opacity: targetOp, offset: 0.42 },
          { opacity: targetOp, transform: `perspective(${persp}px) translate3d(${skyShift}px, 0, 0) rotateY(0deg)` },
        ],
        { duration: dur, delay, easing: EASE_OUT, fill: "backwards" },
      ));
      maxEnd = Math.max(maxEnd, delay + dur);
    });

    const bandFrames = [
      { opacity: 0, transform: `perspective(${persp}px) translate3d(${fromX}px, 0, 0) rotateY(${fromDeg}deg)` },
      { opacity: 1, offset: 0.42 },
      { opacity: 1, transform: `perspective(${persp}px) translate3d(0, 0, 0) rotateY(0deg)` },
    ];

    const orderedBands = isFwd ? contentBands : [...contentBands].reverse();
    orderedBands.forEach((el, idx) => {
      const delay = 22 + idx * colStagger;
      el.style.transformOrigin = "left center";
      touched.push(el);
      anims.push(el.animate(bandFrames, { duration: dur, delay, easing: EASE_OUT, fill: "backwards" }));
      maxEnd = Math.max(maxEnd, delay + dur);
    });

    spokeItems.forEach((el, idx) => {
      const delay = 16 + idx * spokeStagger;
      const targetOp = spokeOps[idx];
      el.style.transformOrigin = compact ? "left center" : "-20px 50%";
      touched.push(el);
      anims.push(el.animate(
        [
          { opacity: 0, transform: `perspective(${spokePersp}px) rotateY(${spokeFromDeg}deg)` },
          { opacity: targetOp, offset: 0.42 },
          { opacity: targetOp, transform: `perspective(${spokePersp}px) rotateY(0deg)` },
        ],
        { duration: 350, delay, easing: EASE_OUT, fill: "backwards" },
      ));
      maxEnd = Math.max(maxEnd, delay + 350);
    });

    activeAnims.push(...anims);
    activeStageCleanup = () => {
      touched.forEach((el) => { el.style.transformOrigin = ""; });
    };

    settleTimer = window.setTimeout(() => {
      if (gen !== navGen) return;
      settleTimer = 0;
      cleanupOverlays();
    }, maxEnd + 20);
  };

  // Non-looping persistent 3-layer Panorama pan (0 <-> 1 <-> 2):
  //   - No rearranging, no looping, no fade-to-transparent.
  //   - Skyline strip [daksh shrivastav, lab, personal] glides linearly from
  //     shiftFrom -> shiftTo, leaving --pano-peek of the previous heading visible
  //     at the left viewport edge.
  //   - Content canvases slide off-screen / on-screen as solid persistent sheets
  //     (including intermediate lab.html on 0 <-> 2 pans!) and settle seamlessly
  //     onto the persistent .fm-pano-peek left margin at 0.00px jump.
  const runPanorama = (oldPage, newMain, { fromIdx, toIdx, steps }, peekEl, peekPromise, spokeTransition, gen, preGeoms = {}) => {
    const sign = steps > 0 ? 1 : -1;
    const count = Math.abs(steps); // 1 or 2
    const isDesktop = desktopStage.matches;
    const DURATION = isDesktop ? (count === 2 ? 560 : 480) : 420;

    root.classList.add("is-turning");

    // Hide duplicate persistent frame chrome & old peek on oldPage; newMain owns
    // the stationary top bar, spoke rail, footer, and live skyline.
    for (const sel of [".fm-stage__top", ".fm-stage__foot", ".fm-spokes", ".fm-stage__skyline", ".fm-pano-peek"]) {
      oldPage.querySelectorAll(sel).forEach((node) => { node.style.visibility = "hidden"; });
    }

    const newMeta = newMain.querySelector(".fm-stage__meta");
    if (newMeta) {
      activeAnims.push(newMeta.animate([{ opacity: 0 }, { opacity: 1 }], {
        duration: 240,
        easing: EASE_OUT,
      }));
    }

    const newSky = newMain.querySelector(".fm-stage__skyline[data-pano-idx]");
    const oldBody = oldPage.querySelector(".fm-stage__main");
    const newBody = newMain.querySelector(".fm-stage__main");
    const newSpokes = newMain.querySelector(".fm-spokes");
    const ambStage = document.querySelector(".fm-ambient__stage");
    const oldGeom = preGeoms.oldGeom || measureContentLane(oldPage);
    const newGeom = preGeoms.newGeom || measureContentLane(newMain);

    let spokesPin = null;
    let restoreBodyClip = null;
    const oldStride = isDesktop
      ? (oldGeom ? oldGeom.stride : Math.round(window.innerWidth * 0.88))
      : Math.round(window.innerWidth);
    const newStride = isDesktop
      ? (newGeom ? newGeom.stride : oldStride)
      : Math.round(window.innerWidth);
    const midEntry = getValidSnap("lab.html");
    const midStride = (midEntry?.laneWidth && newGeom)
      ? Math.round(midEntry.laneWidth + newGeom.padLeft - newGeom.panoPeek)
      : newStride;

    // 1. Anchor .fm-spokes on desktop and clip the panning content canvas cleanly
    //    at the left edge of .fm-spokes's vertical separator line.
    if (newGeom && newBody) {
      if (newGeom.hasSideSpokes && newSpokes && newGeom.spokesRect) {
        const rightViewportClip = Math.max(0, window.innerWidth - newGeom.clipRightViewport);
        const rightBodyClip = Math.max(0, Math.round(newGeom.mainRect.right - newGeom.clipRightViewport));

        oldPage.style.clipPath = `inset(0px ${rightViewportClip}px 0px 0px)`;
        newBody.style.clipPath = `inset(-24px ${rightBodyClip}px -24px -100vw)`;

        spokesPin = newSpokes.cloneNode(true);
        spokesPin.classList.add("fm-spokes-pin");
        spokesPin.setAttribute("aria-hidden", "true");
        spokesPin.style.top = `${newGeom.spokesRect.top}px`;
        spokesPin.style.left = `${newGeom.spokesRect.left}px`;
        spokesPin.style.width = `${newGeom.spokesRect.width}px`;
        spokesPin.style.height = `${newGeom.spokesRect.height}px`;
        newSpokes.style.visibility = "hidden";
        newMain.append(spokesPin);

        if (spokeTransition) {
          animateSpokeIndicator(spokesPin, spokeTransition.prevSpoke, spokeTransition.nextSpoke);
        }

        restoreBodyClip = () => {
          newBody.style.clipPath = "";
          newSpokes.style.visibility = "";
          spokesPin?.remove();
          spokesPin = null;
        };
      }
    }

    // 2. Layer 2: Non-looping persistent Skyline glide
    if (newSky) {
      const skyChildren = [...newSky.children];
      const first = skyChildren[0];
      const fromChild = skyChildren[fromIdx];
      const toChild = skyChildren[toIdx];
      if (!desktopStage.matches && fromChild && toChild) {
        newSky.style.removeProperty("--sky-shift");
        const maxScroll = Math.max(0, newSky.scrollWidth - newSky.clientWidth);
        const oldScroll = fromChild === first ? 0 : Math.max(0, Math.min(maxScroll, Math.round(fromChild.offsetLeft - 76)));
        const newScroll = toChild === first ? 0 : Math.max(0, Math.min(maxScroll, Math.round(toChild.offsetLeft - 76)));
        newSky.scrollLeft = newScroll;
        const deltaScroll = newScroll - oldScroll;
        skyChildren.forEach((child, idx) => {
          if (deltaScroll !== 0) {
            activeAnims.push(child.animate(
              [
                { transform: `translate3d(${deltaScroll}px, 0, 0)` },
                { transform: "translate3d(0, 0, 0)" },
              ],
              { duration: DURATION, easing: EASE_OUT },
            ));
          }
          if (idx === fromIdx) {
            activeAnims.push(child.animate(
              [{ opacity: 1 }, { opacity: 0.34 }],
              { duration: Math.round(DURATION * 0.85), easing: EASE_OUT },
            ));
          } else if (idx === toIdx) {
            activeAnims.push(child.animate(
              [{ opacity: 0.34 }, { opacity: 1 }],
              { duration: Math.round(DURATION * 0.85), easing: EASE_OUT },
            ));
          }
        });
      } else if (first && fromChild && toChild) {
        const shiftFrom = -(fromChild.offsetLeft - first.offsetLeft);
        const shiftTo = -(toChild.offsetLeft - first.offsetLeft);
        newSky.style.setProperty("--sky-shift", `${shiftTo}px`);

        skyChildren.forEach((child, idx) => {
          activeAnims.push(child.animate(
            [
              { transform: `translate3d(${shiftFrom}px, 0, 0)` },
              { transform: `translate3d(${shiftTo}px, 0, 0)` },
            ],
            { duration: DURATION, easing: EASE_OUT },
          ));
          if (idx === fromIdx) {
            activeAnims.push(child.animate(
              [{ opacity: 1 }, { opacity: 0.24 }],
              { duration: Math.round(DURATION * 0.85), easing: EASE_OUT },
            ));
          } else if (idx === toIdx) {
            activeAnims.push(child.animate(
              [{ opacity: 0.24 }, { opacity: 1 }],
              { duration: Math.round(DURATION * 0.85), easing: EASE_OUT },
            ));
          }
        });
      }
    }

    // 3. Layer 1: Solid non-fading persistent content canvases (1.0x)
    const oldCols = oldBody ? [...oldBody.children].filter((c) => !c.classList.contains("fm-spokes")) : [];
    const newCols = newBody ? [...newBody.children].filter((c) => !c.classList.contains("fm-spokes")) : [];
    if (!isDesktop) {
      const oldHomePivot = oldPage.querySelector(".fm-home-pivot");
      if (oldHomePivot) oldCols.unshift(oldHomePivot);
      const newHomePivot = newMain.querySelector(".fm-home-pivot");
      if (newHomePivot) newCols.unshift(newHomePivot);
    }

    if (!isDesktop) {
      const mobileDist = sign * oldStride;
      oldCols.forEach((col) => {
        activeAnims.push(col.animate(
          [
            { opacity: 1, transform: "translate3d(0, 0, 0)" },
            { opacity: 1, transform: `translate3d(${-mobileDist}px, 0, 0)` },
          ],
          { duration: DURATION, easing: EASE_OUT, fill: "forwards" },
        ));
      });
      newCols.forEach((col) => {
        activeAnims.push(col.animate(
          [
            { opacity: 1, transform: `translate3d(${mobileDist}px, 0, 0)` },
            { opacity: 1, transform: "translate3d(0, 0, 0)" },
          ],
          { duration: DURATION, easing: EASE_OUT },
        ));
      });
    } else if (steps === 1) {
      // oldPage lands with its real rightmost painted pixel at exact x = +panoPeek.
      oldCols.forEach((col) => {
        activeAnims.push(col.animate(
          isDesktop
            ? [
                { opacity: 1, transform: "translate3d(0, 0, 0)" },
                { opacity: 1, offset: 0.55 },
                { opacity: 0.38, transform: `translate3d(${-oldStride}px, 0, 0)` },
              ]
            : [
                { opacity: 1, transform: "translate3d(0, 0, 0)" },
                { opacity: 1, transform: `translate3d(${-oldStride}px, 0, 0)` },
              ],
          { duration: DURATION, easing: EASE_OUT, fill: "forwards" },
        ));
      });
      newCols.forEach((col) => {
        activeAnims.push(col.animate(
          [
            { opacity: 1, transform: `translate3d(${oldStride}px, 0, 0)` },
            { opacity: 1, transform: "translate3d(0, 0, 0)" },
          ],
          { duration: DURATION, easing: EASE_OUT },
        ));
      });
    } else if (steps === -1) {
      // newMain IS the canvas peeking at -newStride (0.38); glide it smoothly to 0 (1.0).
      // Ensure oldCols slides fully clear of the lane instead of stopping mid-viewport
      // when returning from a wider page (personal.html) to a narrower one (lab.html).
      const laneClear = newGeom ? Math.round(newGeom.clipRightViewport - newGeom.mainRect.left) + 40 : newStride;
      const exitRight = Math.max(newStride, laneClear);
      oldCols.forEach((col) => {
        activeAnims.push(col.animate(
          [
            { opacity: 1, transform: "translate3d(0, 0, 0)" },
            { opacity: 1, transform: `translate3d(${exitRight}px, 0, 0)` },
          ],
          { duration: DURATION, easing: EASE_OUT, fill: "forwards" },
        ));
      });
      newCols.forEach((col) => {
        activeAnims.push(col.animate(
          isDesktop
            ? [
                { opacity: 0.38, transform: `translate3d(${-newStride}px, 0, 0)` },
                { opacity: 1, offset: 0.35 },
                { opacity: 1, transform: "translate3d(0, 0, 0)" },
              ]
            : [
                { opacity: 1, transform: `translate3d(${-newStride}px, 0, 0)` },
                { opacity: 1, transform: "translate3d(0, 0, 0)" },
              ],
          { duration: DURATION, easing: EASE_OUT },
        ));
      });
      if (peekEl && peekEl.isConnected) {
        peekEl.style.visibility = "";
        activeAnims.push(peekEl.animate(
          [
            { opacity: 0.38, transform: `translate3d(${-newStride}px, 0, 0)` },
            { opacity: 0.38, transform: "translate3d(0, 0, 0)" },
          ],
          { duration: DURATION, easing: EASE_OUT },
        ));
      }
    } else if (steps === 2) {
      const total = oldStride + midStride;
      oldCols.forEach((col) => {
        activeAnims.push(col.animate(
          [
            { opacity: 1, transform: "translate3d(0, 0, 0)" },
            { opacity: 1, transform: `translate3d(${-total}px, 0, 0)` },
          ],
          { duration: DURATION, easing: EASE_OUT, fill: "forwards" },
        ));
      });
      newCols.forEach((col) => {
        activeAnims.push(col.animate(
          [
            { opacity: 1, transform: `translate3d(${total}px, 0, 0)` },
            { opacity: 1, transform: "translate3d(0, 0, 0)" },
          ],
          { duration: DURATION, easing: EASE_OUT },
        ));
      });
    } else {
      const total = newStride + midStride;
      oldCols.forEach((col) => {
        activeAnims.push(col.animate(
          [
            { opacity: 1, transform: "translate3d(0, 0, 0)" },
            { opacity: 1, transform: `translate3d(${total}px, 0, 0)` },
          ],
          { duration: DURATION, easing: EASE_OUT, fill: "forwards" },
        ));
      });
      newCols.forEach((col) => {
        activeAnims.push(col.animate(
          [
            { opacity: 1, transform: `translate3d(${-total}px, 0, 0)` },
            { opacity: 1, transform: "translate3d(0, 0, 0)" },
          ],
          { duration: DURATION, easing: EASE_OUT },
        ));
      });
    }

    // On a 2-step jump (0 <-> 2) on desktop, sweep the intermediate pane 1 (lab.html) across
    // the camera lens too so all 3 worlds behave as one connected physical sheet!
    if (isDesktop && count === 2 && newGeom && midEntry?.clone) {
      const midHost = document.createElement("div");
      midHost.className = "fm-pano-mid";
      midHost.setAttribute("aria-hidden", "true");
      const rightViewportClip = newGeom.hasSideSpokes
        ? Math.max(0, window.innerWidth - newGeom.clipRightViewport)
        : 0;
      const midHeight = midEntry.height || fallbackMainHeight("lab.html");
      midHost.style.top = `${newGeom.mainRect.top}px`;
      midHost.style.left = "0px";
      midHost.style.width = `${window.innerWidth}px`;
      midHost.style.height = `${Math.max(midHeight, Math.round(window.innerHeight - newGeom.mainRect.top))}px`;
      if (rightViewportClip > 0) {
        midHost.style.clipPath = `inset(0px ${rightViewportClip}px 0px 0px)`;
      }

      const midClone = midEntry.clone.cloneNode(true);
      midClone.style.width = `${midEntry.fullMainWidth || Math.round(newGeom.mainRect.width)}px`;
      midClone.style.height = `${midHeight}px`;
      midClone.style.marginLeft = `${Math.round(newGeom.mainRect.left)}px`;
      midClone.style.marginTop = "0";
      if (newGeom.hasSideSpokes) {
        const spacer = document.createElement("div");
        spacer.setAttribute("aria-hidden", "true");
        midClone.append(spacer);
      }
      midHost.append(midClone);
      newMain.after(midHost);
      activeMidStage = midHost;

      if (steps > 0) {
        activeAnims.push(midClone.animate(
          isDesktop
            ? [
                { opacity: 1, transform: `translate3d(${oldStride}px, 0, 0)` },
                { opacity: 1, offset: 0.65 },
                { opacity: 0.38, transform: `translate3d(${-midStride}px, 0, 0)` },
              ]
            : [
                { opacity: 1, transform: `translate3d(${oldStride}px, 0, 0)` },
                { opacity: 1, transform: `translate3d(${-midStride}px, 0, 0)` },
              ],
          { duration: DURATION, easing: EASE_OUT, fill: "forwards" },
        ));
      } else {
        activeAnims.push(midClone.animate(
          isDesktop
            ? [
                { opacity: 0.38, transform: `translate3d(${-midStride}px, 0, 0)` },
                { opacity: 1, offset: 0.35 },
                { opacity: 1, transform: `translate3d(${newStride}px, 0, 0)` },
              ]
            : [
                { opacity: 1, transform: `translate3d(${-midStride}px, 0, 0)` },
                { opacity: 1, transform: `translate3d(${newStride}px, 0, 0)` },
              ],
          { duration: DURATION, easing: EASE_OUT, fill: "forwards" },
        ));
      }
    }

    // 4. Layer 3: Subtle multiplane ambient night-drive backdrop shift (~0.08x)
    if (ambStage) {
      const shiftBasis = steps === 1 ? oldStride : steps === -1 ? newStride : oldStride + midStride;
      const bgDist = compactTurn.matches ? 36 : Math.min(130, Math.round(Math.abs(shiftBasis) * 0.08));
      activeAnims.push(ambStage.animate(
        [
          { transform: `translate3d(${sign * bgDist}px, 0, 0)` },
          { transform: "translate3d(0, 0, 0)" },
        ],
        { duration: DURATION + 60, easing: EASE_OUT, composite: "add" },
      ));
    }

    activeStageCleanup = () => {
      restoreBodyClip?.();
      restoreBodyClip = null;
      if (peekEl && peekEl.isConnected) {
        peekEl.style.visibility = "";
      } else {
        peekPromise?.then((resolved) => {
          if (resolved && resolved.isConnected) resolved.style.visibility = "";
        });
      }
    };

    settleTimer = window.setTimeout(() => {
      if (gen !== navGen) return;
      settleTimer = 0;
      cleanupOverlays();
    }, DURATION + 24);
  };

  const navigate = async (href, { push = true, direction = "forward" } = {}) => {
    // Clean up any in-flight camera overlay BEFORE querying .home so rapid
    // navigation never grabs a detached .fm-camera-out stage.
    cleanupOverlays();
    const page = document.querySelector(".home:not(.fm-camera-out)");
    if (!page) { hardNavigate(href); return; }
    const fromHref = new URL(currentPath, window.location.origin).href;
    const fromName = PAGE_NAME(fromHref);
    const toName = PAGE_NAME(href);
    const prevSpoke = getSpokeState(fromHref);
    const nextSpoke = getSpokeState(href);
    const motion = resolveMotion(fromHref, href, direction);

    if (!/^https?:/i.test(href)) {
      await runTurnstileOut(page, motion.kind === "turn" ? motion.direction : "forward");
      hardNavigate(href);
      return;
    }

    const gen = ++navGen;
    setAppBarOpen(false);
    window.FmCards?.reset?.();

    // Capture fresh snapshot of the current Panorama stage (including hydrated
    // GitHub dashboard on index.html) before leaving it! Reuse geometry later.
    const oldGeom = recordStageSnapshot(fromName, page);

    const isStage = page.classList.contains("fm-stage");
    const isPanorama = motion.kind === "panorama" && isStage;

    let fetched = null;
    let parsedDoc = null;
    let scriptsReady = false;
    if (isPanorama && !reduceMotion.matches) {
      const tasks = [fetchPage(href).catch(() => null)];
      if (Math.abs(motion.steps) === 2 && !getValidSnap("lab.html")) {
        tasks.push(ensurePanoramaSnapshot("lab.html"));
      }
      [fetched] = await Promise.all(tasks);
    } else if (!reduceMotion.matches) {
      // Parse HTML and start loading missing page scripts while exit plays.
      const fetchAndPrep = fetchPage(href)
        .then(async (res) => {
          if (gen !== navGen) return res;
          const doc = new DOMParser().parseFromString(res.html, "text/html");
          parsedDoc = doc;
          const targetUrl = new URL(href, window.location.href);
          const finalUrl = targetUrl.hash ? `${res.url.split("#")[0]}${targetUrl.hash}` : res.url;
          const urls = [...doc.querySelectorAll("script[src]")].map((s) =>
            new URL(s.getAttribute("src"), finalUrl).href,
          );
          await ensureScripts(urls);
          scriptsReady = true;
          return res;
        })
        .catch(() => null);
      const exitPromise = runTurnstileOut(page, motion.direction);
      [fetched] = await Promise.all([fetchAndPrep, exitPromise]);
    } else {
      fetched = await fetchPage(href).catch(() => null);
    }
    if (gen !== navGen) return;
    if (!fetched) { hardNavigate(href); return; }

    const doc = parsedDoc || new DOMParser().parseFromString(fetched.html, "text/html");
    const incomingMain = doc.querySelector("main.home");
    if (!incomingMain) { hardNavigate(href); return; }

    const targetUrl = new URL(href, window.location.href);
    const finalUrl = targetUrl.hash ? `${fetched.url.split("#")[0]}${targetUrl.hash}` : fetched.url;
    const nextAmbient = doc.documentElement.dataset.ambient || "home";
    const scriptUrls = [...doc.querySelectorAll("script[src]")].map((s) =>
      new URL(s.getAttribute("src"), finalUrl).href,
    );
    const needsResumeViewHost = Boolean(doc.querySelector("[data-fm-resume-view-host]"));

    if (!scriptsReady) {
      try {
        await ensureScripts(scriptUrls);
      } catch {
        if (gen === navGen) hardNavigate(finalUrl);
        return;
      }
      if (gen !== navGen) return;
    }

    const exitDashClone = (isPanorama && !reduceMotion.matches && fromName === "index.html")
      ? page.querySelector(".fm-dashboard")?.cloneNode(true) || null
      : null;

    window.FmDashboard?.unmount?.();
    window.FmShowcase?.unmount?.();
    window.FmPersonal?.unmount?.();

    if (push) {
      historyIdx += 1;
      history.pushState({ fm: true, idx: historyIdx }, "", finalUrl);
    }
    currentPath = window.location.pathname + window.location.search;
    ownAmbient = nextAmbient;

    document.title = doc.title;
    const nextDesc = doc.querySelector('meta[name="description"]')?.getAttribute("content");
    if (nextDesc != null) {
      let descMeta = document.querySelector('meta[name="description"]');
      if (!descMeta) {
        descMeta = document.createElement("meta");
        descMeta.name = "description";
        document.head.append(descMeta);
      }
      descMeta.setAttribute("content", nextDesc);
    }

    const newMain = document.importNode(incomingMain, true);
    const newIsStage = newMain.classList.contains("fm-stage");
    const usePanorama = isPanorama && !reduceMotion.matches && newIsStage;

    if (newIsStage && !reduceMotion.matches) {
      newMain.classList.add("is-js-motion");
    }

    const livePage = page.isConnected ? page : document.querySelector(".home:not(.fm-camera-out)");
    if (!livePage) { hardNavigate(finalUrl); return; }

    const prevAppBarState = captureMobileAppBar(livePage);

    if (usePanorama) {
      if (exitDashClone) {
        exitDashClone.inert = true;
        exitDashClone.setAttribute("aria-hidden", "true");
        exitDashClone.querySelectorAll("[id]").forEach((n) => n.removeAttribute("id"));
        const exitHost = livePage.querySelector("[data-fm-dashboard-host]");
        if (exitHost) exitHost.replaceChildren(exitDashClone);
      }
      const oldRect = livePage.getBoundingClientRect();
      livePage.inert = true;
      livePage.classList.add("fm-camera-out");
      livePage.style.top = `${oldRect.top}px`;
      livePage.style.left = `${oldRect.left}px`;
      livePage.style.width = `${oldRect.width}px`;
      livePage.style.height = `${oldRect.height}px`;
      activeCameraOut = livePage;
      livePage.after(newMain);
    } else {
      livePage.replaceWith(newMain);
    }

    if (needsResumeViewHost && !document.querySelector("[data-fm-resume-view-host]")) {
      const host = document.createElement("div");
      host.setAttribute("data-fm-resume-view-host", "");
      document.body.append(host);
    }

    if (window.FmAmbient?.transition) window.FmAmbient.transition(nextAmbient);
    else root.dataset.ambient = nextAmbient;

    if (targetUrl.hash) {
      const targetEl = document.getElementById(targetUrl.hash.slice(1));
      if (targetEl) targetEl.scrollIntoView({ behavior: "instant" });
      else window.scrollTo({ top: 0, left: 0, behavior: "instant" });
    } else {
      window.scrollTo({ top: 0, left: 0, behavior: "instant" });
    }

    window.FmTheme?.mount?.();
    window.FmCards?.ensureShells?.();
    window.FmContactForm?.mount?.();
    window.FmResume?.mount?.();
    window.FmResumeView?.mount?.();
    window.FmBlog?.mount?.();
    window.FmDashboard?.mount?.();
    window.FmShowcase?.mount?.();
    window.FmPersonal?.mount?.();
    window.FmReveal?.attachAll?.(".fm-tile:not(.fm-resume__item), .fm-sel-card", newMain, { surface: true });
    mountMobileAppBar(newMain);
    mountHomePivot(newMain);
    mountPanoramaSwipe(newMain);
    syncPanoramaSkyline(newMain);
    const newGeom = recordStageSnapshot(toName, newMain);
    syncBackButton();
    animateMobileAppBar(prevAppBarState, newMain);

    const toIdx = PANORAMA_STRIP.indexOf(toName);
    const prevName = toIdx > 0 ? PANORAMA_STRIP[toIdx - 1] : null;
    const prevSnap = prevName && desktopStage.matches ? getValidSnap(prevName) : null;
    const peekEl = prevSnap
      ? mountPanoramaPeekSync(newMain, prevName, prevSnap, { hiddenDuringPan: usePanorama, geom: newGeom })
      : null;
    const peekPromise = (!peekEl && prevName)
      ? mountPanoramaPeek(newMain, { hiddenDuringPan: usePanorama })
      : null;

    if (usePanorama) {
      runPanorama(livePage, newMain, motion, peekEl, peekPromise, { prevSpoke, nextSpoke }, gen, { oldGeom, newGeom });
    } else if (newIsStage) {
      runTurnstileIn(newMain, motion.direction, gen);
      animateSpokeIndicator(newMain.querySelector(".fm-spokes"), prevSpoke, nextSpoke);
    }
  };

  if (!history.state?.fm) {
    try { history.replaceState({ fm: true, idx: historyIdx }, "", window.location.href); } catch { /* ignore */ }
  }

  const APPBAR_ICONS = {
    mail: '<svg viewBox="0 0 24 24" aria-hidden="true"><rect x="3" y="5" width="18" height="14" rx="0" fill="none" stroke="currentColor" stroke-width="1.6"/><path d="M3 6l9 7 9-7" fill="none" stroke="currentColor" stroke-width="1.6" stroke-linejoin="miter"/></svg>',
    doc: '<svg viewBox="0 0 24 24" aria-hidden="true"><path d="M6 3h9l4 4v14H6z" fill="none" stroke="currentColor" stroke-width="1.6" stroke-linejoin="miter"/><path d="M14 3v5h5M9 12h6M9 16h6" fill="none" stroke="currentColor" stroke-width="1.5"/></svg>',
    pages: '<svg viewBox="0 0 24 24" aria-hidden="true"><rect x="4.5" y="4.5" width="6" height="6" fill="none" stroke="currentColor" stroke-width="1.5"/><rect x="13.5" y="4.5" width="6" height="6" fill="none" stroke="currentColor" stroke-width="1.5"/><rect x="4.5" y="13.5" width="6" height="6" fill="none" stroke="currentColor" stroke-width="1.5"/><rect x="13.5" y="13.5" width="6" height="6" fill="none" stroke="currentColor" stroke-width="1.5"/></svg>',
    close: '<svg viewBox="0 0 24 24" aria-hidden="true"><path d="M6 6l12 12M18 6L6 18" fill="none" stroke="currentColor" stroke-width="1.6" stroke-linecap="square"/></svg>',
  };

  let appbarScrim = null;
  let appbarPeeked = false;
  const ensureAppBarScrim = () => {
    if (appbarScrim && appbarScrim.isConnected) return appbarScrim;
    appbarScrim = document.querySelector("[data-fm-appbar-scrim]");
    if (!appbarScrim) {
      appbarScrim = document.createElement("div");
      appbarScrim.className = "fm-appbar-scrim";
      appbarScrim.setAttribute("data-fm-appbar-scrim", "");
      appbarScrim.setAttribute("aria-hidden", "true");
      document.body.append(appbarScrim);
    }
    if (appbarScrim.dataset.wired !== "1") {
      appbarScrim.dataset.wired = "1";
      appbarScrim.addEventListener("click", () => setAppBarOpen(false));
    }
    return appbarScrim;
  };

  const setAppBarOpen = (isOpen) => {
    const spokes = document.querySelector(".home:not(.fm-camera-out) .fm-spokes");
    const open = Boolean(isOpen && spokes && compactTurn.matches);
    document.body.classList.toggle("fm-appbar-open", open);
    if (spokes) {
      spokes.classList.toggle("is-appbar-open", open);
      const toggle = spokes.querySelector("[data-fm-appbar-toggle]");
      const label = spokes.querySelector("[data-fm-appbar-dots-label]");
      const icon = spokes.querySelector("[data-fm-appbar-dots-icon]");
      if (toggle) toggle.setAttribute("aria-expanded", String(open));
      if (label) label.textContent = open ? "close" : "pages";
      if (icon) icon.innerHTML = open ? APPBAR_ICONS.close : APPBAR_ICONS.pages;
    }
    syncBackButton();
  };

  const scheduleAppBarPeek = (spokes) => {
    if (appbarPeeked || !compactTurn.matches || reduceMotion.matches || !spokes) return;
    try {
      if (sessionStorage.getItem("fm-appbar-peeked")) { appbarPeeked = true; return; }
      sessionStorage.setItem("fm-appbar-peeked", "1");
    } catch { /* ignore */ }
    appbarPeeked = true;
    window.setTimeout(() => {
      if (!spokes.isConnected || !compactTurn.matches || spokes.classList.contains("is-appbar-open")) return;
      try {
        spokes.animate(
          [
            { transform: "translate3d(0, 0, 0)" },
            { transform: "translate3d(0, -10px, 0)", offset: 0.42 },
            { transform: "translate3d(0, 0, 0)" },
          ],
          { duration: 560, easing: EASE_OUT },
        );
        const dots = spokes.querySelector("[data-fm-appbar-toggle]");
        dots?.animate(
          [
            { opacity: 0.72 },
            { opacity: 1, offset: 0.4 },
            { opacity: 0.72 },
          ],
          { duration: 560, easing: EASE_OUT },
        );
      } catch { /* ignore */ }
    }, 650);
  };

  const getAppBarItems = (spokes) => {
    const items = {};
    if (!spokes) return items;
    const selectors = {
      back: "[data-fm-back]",
      message: '[data-fm-app-open="contact-form"]',
      resume: "[data-fm-resume-open]",
      pages: "[data-fm-appbar-toggle]",
    };
    for (const [key, sel] of Object.entries(selectors)) {
      const el = spokes.querySelector(sel);
      if (el) items[key] = el;
    }
    return items;
  };

  const captureMobileAppBar = (stage) => {
    if (!compactTurn.matches || reduceMotion.matches) return null;
    const spokes = stage?.querySelector(".fm-spokes");
    if (!spokes) return null;
    const barRect = spokes.getBoundingClientRect();
    if (barRect.width <= 0 || barRect.height <= 0) return null;
    const found = getAppBarItems(spokes);
    const items = {};
    for (const [key, el] of Object.entries(found)) {
      items[key] = { rect: el.getBoundingClientRect(), clone: el.cloneNode(true) };
    }
    return { barRect, items };
  };

  const animateMobileAppBar = (prevState, newStage) => {
    if (!prevState || !compactTurn.matches || reduceMotion.matches) return;
    const newSpokes = newStage?.querySelector(".fm-spokes");
    if (!newSpokes) return;
    const newBarRect = newSpokes.getBoundingClientRect();
    if (newBarRect.width <= 0 || newBarRect.height <= 0) return;
    const nextItems = getAppBarItems(newSpokes);

    // FLIP glide surviving buttons to their new grid positions
    for (const [key, newEl] of Object.entries(nextItems)) {
      const prevEntry = prevState.items[key];
      if (!prevEntry) continue;
      const oldRect = prevEntry.rect;
      const newRect = newEl.getBoundingClientRect();
      const oldCx = oldRect.left + oldRect.width / 2;
      const newCx = newRect.left + newRect.width / 2;
      const dx = oldCx - newCx;
      if (Math.abs(dx) > 0.5) {
        try {
          activeAnims.push(newEl.animate(
            [
              { transform: `translate3d(${dx}px, 0, 0)` },
              { transform: "translate3d(0, 0, 0)" },
            ],
            { duration: 320, easing: EASE_OUT },
          ));
        } catch { /* ignore */ }
      }
    }

    // Smooth exit ghost for removed buttons (e.g. résumé leaving index.html)
    for (const [key, prevEntry] of Object.entries(prevState.items)) {
      if (nextItems[key]) continue;
      const oldRect = prevEntry.rect;
      const ghost = prevEntry.clone;
      ghost.classList.remove("is-pressed");
      ghost.classList.add("fm-appbar__ghost");
      ghost.removeAttribute("id");
      ghost.querySelectorAll("[id]").forEach((n) => n.removeAttribute("id"));
      ghost.inert = true;
      ghost.setAttribute("aria-hidden", "true");
      ghost.style.position = "absolute";
      ghost.style.left = `${oldRect.left - newBarRect.left}px`;
      ghost.style.top = `${oldRect.top - newBarRect.top}px`;
      ghost.style.width = `${oldRect.width}px`;
      ghost.style.height = `${oldRect.height}px`;
      ghost.style.margin = "0";
      ghost.style.pointerEvents = "none";
      newSpokes.append(ghost);
      activeAppBarGhosts.push(ghost);

      const cleanupGhost = () => {
        ghost.remove();
        activeAppBarGhosts = activeAppBarGhosts.filter((g) => g !== ghost);
      };
      try {
        const anim = ghost.animate(
          [
            { opacity: 1, transform: "translate3d(0, 0, 0) scale(1)" },
            { opacity: 0, transform: "translate3d(0, 14px, 0) scale(0.76)" },
          ],
          { duration: 220, easing: EASE_IN_OUT, fill: "forwards" },
        );
        anim.onfinish = cleanupGhost;
        anim.oncancel = cleanupGhost;
        activeAnims.push(anim);
      } catch {
        cleanupGhost();
      }
    }

    // Smooth entrance for newly added buttons (e.g. résumé returning on index.html)
    for (const [key, newEl] of Object.entries(nextItems)) {
      if (prevState.items[key]) continue;
      try {
        activeAnims.push(newEl.animate(
          [
            { opacity: 0, transform: "translate3d(0, 14px, 0) scale(0.76)" },
            { opacity: 1, transform: "translate3d(0, 0, 0) scale(1)" },
          ],
          { duration: 280, delay: 50, easing: EASE_OUT, fill: "backwards" },
        ));
      } catch { /* ignore */ }
    }
  };

  const mountMobileAppBar = (stage, { allowPeek = false } = {}) => {
    if (!stage) return;
    const spokes = stage.querySelector(".fm-spokes");
    if (!spokes) return;
    ensureAppBarScrim();
    if (spokes.dataset.fmAppbar === "1") return;
    spokes.dataset.fmAppbar = "1";

    const linksNav = spokes.querySelector(".fm-spokes__links");
    const makeActionBtn = ({ icon, caption, label, attrs }) => {
      const btn = document.createElement("button");
      btn.type = "button";
      btn.className = "fm-appbar__btn fm-appbar-only";
      btn.setAttribute("aria-label", label);
      for (const [k, v] of Object.entries(attrs || {})) btn.setAttribute(k, v);
      btn.innerHTML = `<span class="fm-appbar__circle" aria-hidden="true">${icon}</span><span class="fm-appbar__caption">${caption}</span>`;
      return btn;
    };

    const actions = [];
    if (stage.querySelector("[data-fm-contact-host]")) {
      actions.push(makeActionBtn({
        icon: APPBAR_ICONS.mail,
        caption: "message",
        label: "Send a message",
        attrs: { "data-fm-app-open": "contact-form", "aria-expanded": "false", "aria-controls": "contact-form" },
      }));
    }
    if (stage.querySelector("[data-fm-resume-host]")) {
      actions.push(makeActionBtn({
        icon: APPBAR_ICONS.doc,
        caption: "résumé",
        label: "Open résumé",
        attrs: { "data-fm-resume-open": "", "aria-expanded": "false", "aria-controls": "resume-picker" },
      }));
    }

    const dotsBtn = document.createElement("button");
    dotsBtn.type = "button";
    dotsBtn.className = "fm-appbar__btn fm-appbar__dots fm-appbar-only";
    dotsBtn.setAttribute("data-fm-appbar-toggle", "");
    dotsBtn.setAttribute("aria-expanded", "false");
    dotsBtn.setAttribute("aria-label", "Open pages and theme menu");
    dotsBtn.innerHTML = `<span class="fm-appbar__circle" data-fm-appbar-dots-icon aria-hidden="true">${APPBAR_ICONS.pages}</span><span class="fm-appbar__caption" data-fm-appbar-dots-label>pages</span>`;
    dotsBtn.addEventListener("click", () => {
      setAppBarOpen(!spokes.classList.contains("is-appbar-open"));
    });

    spokes.append(...actions, dotsBtn);

    if (linksNav && !linksNav.querySelector("[data-fm-theme-toggle]")) {
      const themeBtn = document.createElement("button");
      themeBtn.type = "button";
      themeBtn.className = "fm-appbar__theme fm-appbar-only";
      themeBtn.setAttribute("data-fm-theme-toggle", "");
      themeBtn.setAttribute("data-fm-theme-prefix", "theme · ");
      themeBtn.innerHTML = '<span class="theme-toggle__icon" data-fm-theme-icon aria-hidden="true"></span><span class="theme-toggle__label" data-fm-theme-label>theme</span>';
      linksNav.append(themeBtn);
      window.FmTheme?.syncButtons?.();
    }

    // Tactile WP7 press hold so even quick taps display the solid inversion/wash.
    let pressTimer = 0;
    let pressedEl = null;
    const clearPressed = () => {
      if (pressTimer) { window.clearTimeout(pressTimer); pressTimer = 0; }
      if (pressedEl) { pressedEl.classList.remove("is-pressed"); pressedEl = null; }
    };
    const PRESS_SEL = '.fm-spokes__circle:not([aria-disabled="true"]), .fm-appbar__btn, .fm-spokes__link, .fm-appbar__theme';
    let pressedAt = 0;
    const releasePressed = () => {
      if (!pressedEl) return;
      const elapsed = performance.now() - pressedAt;
      const remain = Math.max(0, 130 - elapsed);
      const target = pressedEl;
      if (pressTimer) window.clearTimeout(pressTimer);
      pressTimer = window.setTimeout(() => {
        pressTimer = 0;
        target.classList.remove("is-pressed");
        if (pressedEl === target) pressedEl = null;
      }, remain);
    };
    spokes.addEventListener("pointerdown", (event) => {
      if (!compactTurn.matches || !event.isPrimary) return;
      const hit = event.target.closest?.(PRESS_SEL);
      if (!hit) return;
      clearPressed();
      pressedEl = hit;
      pressedAt = performance.now();
      hit.classList.add("is-pressed");
    }, { passive: true });
    spokes.addEventListener("pointerup", releasePressed, { passive: true });
    spokes.addEventListener("pointercancel", releasePressed, { passive: true });
    spokes.addEventListener("pointerleave", releasePressed, { passive: true });

    if (allowPeek) scheduleAppBarPeek(spokes);
  };

  const HOME_TABS = ["activity", "work", "about"];
  const HOME_COL_SELECTORS = {
    activity: ".fm-stage__activity",
    work: ".fm-stage__work",
    about: ".fm-stage__about",
  };

  let homeSlideCleanup = null;
  const cleanupHomeSlide = () => {
    if (homeSlideCleanup) {
      const fn = homeSlideCleanup;
      homeSlideCleanup = null;
      try { fn(); } catch { /* ignore */ }
    }
  };

  const switchHomeTab = (stage, nextTab, { animate = true, fromDrag = null } = {}) => {
    if (!stage || !HOME_TABS.includes(nextTab)) return;
    cleanupHomeSlide();
    const prevTab = HOME_TABS.includes(stage.dataset.homeTab) ? stage.dataset.homeTab : "activity";
    if (prevTab === nextTab) return;
    const main = stage.querySelector(".fm-stage__main");
    const outgoing = stage.querySelector(HOME_COL_SELECTORS[prevTab]);
    const incoming = stage.querySelector(HOME_COL_SELECTORS[nextTab]);
    const dir = HOME_TABS.indexOf(nextTab) > HOME_TABS.indexOf(prevTab) ? 1 : -1;

    stage.dataset.homeTab = nextTab;
    stage.querySelectorAll("[data-fm-home-tab]").forEach((btn) => {
      const cur = btn.dataset.fmHomeTab === nextTab;
      btn.classList.toggle("is-active", cur);
      btn.setAttribute("aria-pressed", String(cur));
    });

    if (compactTurn.matches && animate && !reduceMotion.matches && main && outgoing && incoming) {
      const stride = Math.round((main.clientWidth || window.innerWidth) + 24);
      const outStart = fromDrag ? fromDrag.outX : 0;
      const inStart = fromDrag ? fromDrag.inX : dir * stride;
      const outEnd = -dir * stride;
      main.classList.add("is-home-sliding");
      outgoing.classList.add("is-slide-neighbor");
      outgoing.getAnimations().forEach((a) => a.cancel());
      incoming.getAnimations().forEach((a) => a.cancel());
      outgoing.style.transform = "";
      incoming.style.transform = "";
      const aOut = outgoing.animate(
        [
          { transform: `translate3d(${outStart}px, 0, 0)` },
          { transform: `translate3d(${outEnd}px, 0, 0)` },
        ],
        { duration: 300, easing: EASE_OUT, fill: "forwards" },
      );
      const aIn = incoming.animate(
        [
          { transform: `translate3d(${inStart}px, 0, 0)` },
          { transform: "translate3d(0, 0, 0)" },
        ],
        { duration: 300, easing: EASE_OUT },
      );
      const finish = () => {
        aOut.cancel();
        aIn.cancel();
        outgoing.classList.remove("is-slide-neighbor");
        main.classList.remove("is-home-sliding");
        outgoing.style.transform = "";
        incoming.style.transform = "";
        homeSlideCleanup = null;
      };
      homeSlideCleanup = finish;
      aIn.onfinish = () => { if (homeSlideCleanup === finish) finish(); };
      aIn.oncancel = () => { if (homeSlideCleanup === finish) finish(); };
    }
    if (nextTab === "activity") {
      requestAnimationFrame(() => window.FmDashboard?.relayout?.());
    }
    syncBackButton();
  };

  const mountHomePivot = (stage) => {
    if (!stage || !stage.classList.contains("fm-stage--home")) return;
    const pivot = stage.querySelector("[data-fm-home-pivot]");
    const main = stage.querySelector(".fm-stage__main");
    if (!pivot || pivot.dataset.wired === "1") return;
    pivot.dataset.wired = "1";
    if (!HOME_TABS.includes(stage.dataset.homeTab)) stage.dataset.homeTab = "activity";

    pivot.addEventListener("click", (event) => {
      const btn = event.target.closest("[data-fm-home-tab]");
      if (!btn) return;
      switchHomeTab(stage, btn.dataset.fmHomeTab, { animate: true });
    });

    if (!main) return;
    let drag = null;
    let suppressClickUntil = 0;
    stage.addEventListener("click", (event) => {
      if (performance.now() < suppressClickUntil) {
        event.preventDefault();
        event.stopPropagation();
      }
    }, true);
    stage.addEventListener("pointerdown", (event) => {
      if (!compactTurn.matches || event.pointerType === "mouse" || !event.isPrimary) return;
      if (event.target.closest("input, select, textarea, .fm-stage__top, .fm-stage__skyline, .fm-home-pivot, .fm-spokes, .fm-app-form")) return;
      cleanupHomeSlide();
      const curTab = HOME_TABS.includes(stage.dataset.homeTab) ? stage.dataset.homeTab : "activity";
      const activeCol = stage.querySelector(HOME_COL_SELECTORS[curTab]);
      if (!activeCol) return;
      drag = {
        id: event.pointerId,
        x: event.clientX,
        y: event.clientY,
        t: performance.now(),
        locked: false,
        aborted: false,
        curTab,
        activeCol,
        neighborCol: null,
        neighborDir: 0,
        stride: Math.round((main.clientWidth || window.innerWidth) + 24),
        dx: 0,
        dampedDx: 0,
      };
    }, { passive: true });
    stage.addEventListener("pointermove", (event) => {
      if (!drag || event.pointerId !== drag.id || drag.aborted) return;
      const dx = event.clientX - drag.x;
      const dy = event.clientY - drag.y;
      if (!drag.locked) {
        if (Math.abs(dy) > 12 && Math.abs(dy) > Math.abs(dx)) { drag.aborted = true; return; }
        if (Math.abs(dx) > 10 && Math.abs(dx) > Math.abs(dy) * 1.25) {
          drag.locked = true;
        } else {
          return;
        }
      }
      drag.dx = dx;
      const idx = HOME_TABS.indexOf(drag.curTab);
      const wantDir = dx < 0 ? 1 : -1;
      const nextTab = HOME_TABS[idx + wantDir];
      const nextCol = nextTab ? stage.querySelector(HOME_COL_SELECTORS[nextTab]) : null;
      if (nextCol !== drag.neighborCol) {
        if (drag.neighborCol) {
          drag.neighborCol.classList.remove("is-slide-neighbor");
          drag.neighborCol.style.transform = "";
        }
        drag.neighborCol = nextCol;
        drag.neighborDir = nextCol ? wantDir : 0;
        if (nextCol) {
          main.classList.add("is-home-sliding");
          nextCol.classList.add("is-slide-neighbor");
        } else {
          main.classList.remove("is-home-sliding");
        }
      }
      const atEdge = !nextCol;
      const dampedDx = Math.round(dx * (atEdge ? 0.22 : 1));
      drag.dampedDx = dampedDx;
      drag.activeCol.style.transform = `translate3d(${dampedDx}px, 0, 0)`;
      if (drag.neighborCol) {
        drag.neighborCol.style.transform = `translate3d(${dampedDx + drag.neighborDir * drag.stride}px, 0, 0)`;
      }
    }, { passive: true });
    const endDrag = (event) => {
      if (!drag || (event && event.pointerId !== drag.id)) return;
      const d = drag;
      drag = null;
      if (!d.locked) return;
      suppressClickUntil = performance.now() + 260;
      const dt = Math.max(1, performance.now() - d.t);
      const vx = d.dx / dt;
      const idx = HOME_TABS.indexOf(d.curTab);
      const commitDist = Math.min(64, d.stride * 0.18);
      const liveOut = d.dampedDx;
      const liveIn = d.dampedDx + d.neighborDir * d.stride;
      if (d.dx < -commitDist || vx < -0.3) {
        if (idx < HOME_TABS.length - 1) {
          if (d.neighborCol) {
            d.neighborCol.classList.remove("is-slide-neighbor");
            d.neighborCol.style.transform = "";
          }
          main.classList.remove("is-home-sliding");
          d.activeCol.style.transform = "";
          switchHomeTab(stage, HOME_TABS[idx + 1], { animate: true, fromDrag: { outX: liveOut, inX: liveIn } });
          return;
        }
        d.activeCol.style.transform = "";
        main.classList.remove("is-home-sliding");
        navigate("lab.html", { push: true, direction: "forward" });
        return;
      }
      if ((d.dx > commitDist || vx > 0.3) && idx > 0) {
        if (d.neighborCol) {
          d.neighborCol.classList.remove("is-slide-neighbor");
          d.neighborCol.style.transform = "";
        }
        main.classList.remove("is-home-sliding");
        d.activeCol.style.transform = "";
        switchHomeTab(stage, HOME_TABS[idx - 1], { animate: true, fromDrag: { outX: liveOut, inX: liveIn } });
        return;
      }
      // Spring back cleanly without leaving any resting transforms.
      d.activeCol.style.transform = "";
      if (d.neighborCol) d.neighborCol.style.transform = "";
      if (!reduceMotion.matches) {
        const aOut = d.activeCol.animate(
          [{ transform: `translate3d(${liveOut}px, 0, 0)` }, { transform: "translate3d(0, 0, 0)" }],
          { duration: 220, easing: EASE_OUT },
        );
        const nb = d.neighborCol;
        const aIn = nb ? nb.animate(
          [{ transform: `translate3d(${liveIn}px, 0, 0)` }, { transform: `translate3d(${d.neighborDir * d.stride}px, 0, 0)` }],
          { duration: 220, easing: EASE_OUT },
        ) : null;
        const done = () => {
          aOut.cancel();
          aIn?.cancel();
          nb?.classList.remove("is-slide-neighbor");
          main.classList.remove("is-home-sliding");
          if (homeSlideCleanup === done) homeSlideCleanup = null;
        };
        homeSlideCleanup = done;
        aOut.onfinish = () => { if (homeSlideCleanup === done) done(); };
        aOut.oncancel = () => { if (homeSlideCleanup === done) done(); };
      } else {
        d.neighborCol?.classList.remove("is-slide-neighbor");
        main.classList.remove("is-home-sliding");
      }
    };
    stage.addEventListener("pointerup", endDrag, { passive: true });
    stage.addEventListener("pointercancel", endDrag, { passive: true });
  };

  const mountPanoramaSwipe = (stage) => {
    if (!stage || stage.classList.contains("fm-stage--home")) return;
    const sky = stage.querySelector(".fm-stage__skyline[data-pano-idx]");
    const main = stage.querySelector(".fm-stage__main");
    if (!sky || !main || main.dataset.panoSwipe === "1") return;
    const idx = Number(sky.dataset.panoIdx);
    if (!Number.isInteger(idx) || idx < 0 || idx >= PANORAMA_STRIP.length) return;
    main.dataset.panoSwipe = "1";

    let drag = null;
    let suppressClickUntil = 0;
    const contentCols = () => [...main.children].filter((c) => !c.classList.contains("fm-spokes"));
    stage.addEventListener("click", (event) => {
      if (performance.now() < suppressClickUntil) {
        event.preventDefault();
        event.stopPropagation();
      }
    }, true);
    stage.addEventListener("pointerdown", (event) => {
      if (!compactTurn.matches || event.pointerType === "mouse" || !event.isPrimary) return;
      if (stage.classList.contains("is-gallery-open")) return;
      if (document.querySelector(".fm-app-form:not([hidden]), #resume-view:not([hidden])")) return;
      if (event.target.closest("input, select, textarea, .fm-stage__top, .fm-stage__skyline, .fm-spokes, .fm-app-form")) return;
      drag = { id: event.pointerId, x: event.clientX, y: event.clientY, t: performance.now(), locked: false, aborted: false, dx: 0, cols: contentCols() };
    }, { passive: true });
    stage.addEventListener("pointermove", (event) => {
      if (!drag || event.pointerId !== drag.id || drag.aborted) return;
      const dx = event.clientX - drag.x;
      const dy = event.clientY - drag.y;
      if (!drag.locked) {
        if (Math.abs(dy) > 12 && Math.abs(dy) > Math.abs(dx)) { drag.aborted = true; return; }
        if (Math.abs(dx) > 12 && Math.abs(dx) > Math.abs(dy) * 1.25) {
          drag.locked = true;
        } else {
          return;
        }
      }
      drag.dx = dx;
      const canLeft = idx < PANORAMA_STRIP.length - 1;
      const canRight = idx > 0;
      const factor = (dx < 0 && !canLeft) || (dx > 0 && !canRight) ? 0.16 : 0.4;
      const tx = `translate3d(${Math.round(dx * factor)}px, 0, 0)`;
      drag.cols.forEach((col) => { col.style.transform = tx; });
    }, { passive: true });
    const endDrag = (event) => {
      if (!drag || (event && event.pointerId !== drag.id)) return;
      const d = drag;
      drag = null;
      if (!d.locked) return;
      suppressClickUntil = performance.now() + 260;
      const dt = Math.max(1, performance.now() - d.t);
      const vx = d.dx / dt;
      const liveX = d.cols[0]?.style.transform || "";
      d.cols.forEach((col) => { col.style.transform = ""; });
      if ((d.dx < -48 || vx < -0.3) && idx < PANORAMA_STRIP.length - 1) {
        navigate(PANORAMA_STRIP[idx + 1], { push: true, direction: "forward" });
      } else if ((d.dx > 48 || vx > 0.3) && idx > 0) {
        navigate(PANORAMA_STRIP[idx - 1], { push: true, direction: "backward" });
      } else if (!reduceMotion.matches && liveX) {
        d.cols.forEach((col) => {
          col.animate(
            [{ transform: liveX }, { transform: "translate3d(0, 0, 0)" }],
            { duration: 220, easing: EASE_OUT },
          );
        });
      }
    };
    stage.addEventListener("pointerup", endDrag, { passive: true });
    stage.addEventListener("pointercancel", endDrag, { passive: true });
  };

  document.addEventListener("fm-card-open", () => setAppBarOpen(false));
  document.addEventListener("keydown", (event) => {
    if (event.key === "Escape" && !event.defaultPrevented && document.body.classList.contains("fm-appbar-open")) {
      event.preventDefault();
      setAppBarOpen(false);
    }
  });
  compactTurn.addEventListener?.("change", () => {
    if (!compactTurn.matches) setAppBarOpen(false);
    syncBackButton();
  });

  // Initial setup on cold load: align Panorama skyline, mount persistent left-edge
  // peek if starting on lab.html / personal.html, and warm sibling Panorama worlds.
  const initialStage = document.querySelector(".home.fm-stage");
  if (initialStage) {
    mountMobileAppBar(initialStage, { allowPeek: true });
    mountHomePivot(initialStage);
    mountPanoramaSwipe(initialStage);
    syncPanoramaSkyline(initialStage);
    mountPanoramaPeek(initialStage);
    document.fonts?.ready?.then(() => {
      const cur = document.querySelector(".home.fm-stage:not(.fm-camera-out)");
      if (cur) syncPanoramaSkyline(cur);
    });
    let resizeRaf = 0;
    let peekResizeTimer = 0;
    window.addEventListener("resize", () => {
      if (!resizeRaf) {
        resizeRaf = requestAnimationFrame(() => {
          resizeRaf = 0;
          const cur = document.querySelector(".home.fm-stage:not(.fm-camera-out)");
          if (cur) syncPanoramaSkyline(cur);
        });
      }
      if (peekResizeTimer) window.clearTimeout(peekResizeTimer);
      peekResizeTimer = window.setTimeout(() => {
        peekResizeTimer = 0;
        if (Math.abs(window.innerWidth - lastSnapVpWidth) > 24) {
          lastSnapVpWidth = window.innerWidth;
          panoSnapCache.clear();
        }
        const cur = document.querySelector(".home.fm-stage:not(.fm-camera-out)");
        if (cur) mountPanoramaPeek(cur);
      }, 120);
    }, { passive: true });

    const curName = PAGE_NAME(window.location.href);
    if (PANORAMA_STRIP.includes(curName) && canPrefetch()) {
      const warmSiblings = () => {
        PANORAMA_STRIP.forEach((name) => {
          if (name !== curName) ensurePanoramaSnapshot(name);
        });
      };
      if ("requestIdleCallback" in window) window.requestIdleCallback(warmSiblings, { timeout: 2500 });
      else window.setTimeout(warmSiblings, 1200);
    }
  }
  syncBackButton();

  let hoverTimer = 0;
  let hoveredLink = null;
  const warmFromEvent = (event) => {
    const link = event.target.closest?.("a[href]");
    const href = internalHref(link);
    if (href) prefetch(href);
  };
  document.addEventListener("pointerover", (event) => {
    const link = event.target.closest?.("a[href]");
    const href = internalHref(link);
    if (!href) return;
    if (hoveredLink === link && hoverTimer) return;
    hoveredLink = link;
    if (hoverTimer) window.clearTimeout(hoverTimer);
    hoverTimer = window.setTimeout(() => {
      hoverTimer = 0;
      prefetch(href);
    }, 65);
  }, { passive: true });
  document.addEventListener("pointerout", (event) => {
    if (!hoveredLink || !hoverTimer) return;
    const rel = event.relatedTarget;
    if (!rel || !hoveredLink.contains(rel)) {
      window.clearTimeout(hoverTimer);
      hoverTimer = 0;
      hoveredLink = null;
    }
  }, { passive: true });
  document.addEventListener("pointerdown", warmFromEvent, { passive: true });
  document.addEventListener("focusin", warmFromEvent);

  document.addEventListener("click", (event) => {
    if (event.defaultPrevented || event.button !== 0 ||
        event.metaKey || event.ctrlKey || event.shiftKey || event.altKey) return;

    const backBtn = event.target.closest?.("[data-fm-back]");
    if (backBtn) {
      event.preventDefault();
      if (backBtn.getAttribute("aria-disabled") === "true") return;
      if (document.body.classList.contains("fm-appbar-open")) {
        setAppBarOpen(false);
        return;
      }
      if (document.querySelector(".fm-app-form:not([hidden]), #resume-view:not([hidden])")) {
        window.FmCards?.reset?.();
        return;
      }
      if (document.querySelector(".fm-stage--personal.is-gallery-open")) {
        window.FmPersonal?.close?.();
        syncBackButton();
        return;
      }
      if (window.FmShowcase?.isFiltered?.()) {
        window.FmShowcase.resetFilter();
        syncBackButton();
        return;
      }
      const homeStage = document.querySelector(".fm-stage--home");
      if (compactTurn.matches && homeStage && homeStage.dataset.homeTab && homeStage.dataset.homeTab !== "activity") {
        switchHomeTab(homeStage, "activity", { animate: true });
        return;
      }
      if (historyIdx > 0) {
        history.back();
        return;
      }
      const fallback = internalHref(backBtn);
      if (fallback) navigate(fallback, { push: true, direction: "backward" });
      return;
    }

    const spokeLink = event.target.closest?.(".fm-spokes__link");
    if (spokeLink && document.body.classList.contains("fm-appbar-open")) {
      setAppBarOpen(false);
    }

    const link = event.target.closest?.("a[href]");
    const href = internalHref(link);
    if (!href) return;

    event.preventDefault();
    navigate(href, { push: true, direction: "forward" });
  });

  window.addEventListener("popstate", (event) => {
    const prevIdx = historyIdx;
    const nextIdx = typeof event.state?.idx === "number" ? event.state.idx : Math.max(0, historyIdx - 1);
    const direction = nextIdx <= prevIdx ? "backward" : "forward";
    historyIdx = nextIdx;
    const nextPath = window.location.pathname + window.location.search;
    if (nextPath === currentPath) { syncBackButton(); return; }
    navigate(window.location.href, { push: false, direction });
  });

  window.FmTransitions = { syncBack: syncBackButton };

  window.addEventListener("pageshow", (event) => {
    if (!event.persisted) return;
    cleanupOverlays();
    const page = document.querySelector(".home:not(.fm-camera-out)");
    if (!page) return;
    page.classList.remove("is-leaving");
    root.dataset.ambient = ownAmbient;
    syncPanoramaSkyline(page);
    if (!reduceMotion.matches && page.classList.contains("fm-stage")) {
      runTurnstileIn(page, "backward", ++navGen);
    }
  });
})();
