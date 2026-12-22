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
  let activeCameraOut = null;
  let activeMidStage = null;
  let activeStageCleanup = null;
  let settleTimer = 0;
  let historyIdx = typeof history.state?.idx === "number" ? history.state.idx : 0;

  // Sanitized stage snapshots keyed by page name ("index.html", "lab.html", "personal.html")
  // so persistent left-edge peeks (and 2-step 0 <-> 2 pans) reflect live content.
  const panoSnapCache = new Map();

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
  // --stage-pad-l while the previous heading peeks into the left margin by --pano-peek.
  const syncPanoramaSkyline = (stage) => {
    const sky = stage?.querySelector(".fm-stage__skyline[data-pano-idx]");
    if (!sky) return 0;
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
    const entry = { clone, laneWidth, fullMainWidth, height };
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
    const hasSubView =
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
    if (panoSnapCache.has(pageName)) return panoSnapCache.get(pageName);
    const fetched = await fetchPage(pageName).catch(() => null);
    if (!fetched) return null;
    const doc = new DOMParser().parseFromString(fetched.html, "text/html");
    const main = doc.querySelector("main.home.fm-stage");
    if (!main) return null;
    recordStageSnapshot(pageName, main);
    return panoSnapCache.get(pageName) || null;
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
    if (panoSnapCache.has(prevName)) {
      return mountPanoramaPeekSync(stageEl, prevName, panoSnapCache.get(prevName), { hiddenDuringPan });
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
    const spokeItems = rail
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
    const skyShiftRaw = parseFloat(stage.querySelector(".fm-stage__skyline[data-pano-idx]")?.style.getPropertyValue("--sky-shift")) || 0;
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
    const DURATION = count === 2 ? 560 : 480;

    if (newMain.offsetHeight <= window.innerHeight + 1) {
      root.classList.add("is-turning");
    }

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
    const oldStride = oldGeom ? oldGeom.stride : Math.round(window.innerWidth * 0.88);
    const newStride = newGeom ? newGeom.stride : oldStride;
    const midEntry = panoSnapCache.get("lab.html");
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
      if (first && fromChild && toChild) {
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
    const isDesktop = desktopStage.matches;

    if (steps === 1) {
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
      oldCols.forEach((col) => {
        activeAnims.push(col.animate(
          [
            { opacity: 1, transform: "translate3d(0, 0, 0)" },
            { opacity: 1, transform: `translate3d(${newStride}px, 0, 0)` },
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

    // On a 2-step jump (0 <-> 2), sweep the intermediate pane 1 (lab.html) across
    // the camera lens too so all 3 worlds behave as one connected physical sheet!
    if (count === 2 && newGeom && midEntry?.clone) {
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
      if (Math.abs(motion.steps) === 2 && !panoSnapCache.has("lab.html")) {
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

    if (usePanorama) {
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
    syncPanoramaSkyline(newMain);
    const newGeom = recordStageSnapshot(toName, newMain);
    syncBackButton();

    const toIdx = PANORAMA_STRIP.indexOf(toName);
    const prevName = toIdx > 0 ? PANORAMA_STRIP[toIdx - 1] : null;
    const peekEl = (prevName && desktopStage.matches && panoSnapCache.has(prevName))
      ? mountPanoramaPeekSync(newMain, prevName, panoSnapCache.get(prevName), { hiddenDuringPan: usePanorama, geom: newGeom })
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

  // Initial setup on cold load: align Panorama skyline, mount persistent left-edge
  // peek if starting on lab.html / personal.html, and warm sibling Panorama worlds.
  const initialStage = document.querySelector(".home.fm-stage");
  if (initialStage) {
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
      if (historyIdx > 0) {
        history.back();
        return;
      }
      const fallback = internalHref(backBtn);
      if (fallback) navigate(fallback, { push: true, direction: "backward" });
      return;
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
