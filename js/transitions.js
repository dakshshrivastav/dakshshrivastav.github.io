// Metro turnstile page transitions with no-reload SPA swaps for internal
// navigation. Keeps CSS, fonts, scripts and the ambient bokeh layer alive
// across page switches, prefetching target HTML on hover/focus and falling
// back cleanly to a full navigation on file:// or fetch failure.
(() => {
  const reduceMotion = window.matchMedia("(prefers-reduced-motion: reduce)");
  const root = document.documentElement;
  if (!document.querySelector(".home")) return;

  // theme-init may have swapped data-ambient to the previous page's palette for
  // the arrival morph; ambientTarget holds this page's own scheme.
  const EASE_OUT = "cubic-bezier(0.1, 0.9, 0.2, 1)";
  const EASE_IN_OUT = "cubic-bezier(0.2, 0, 0, 1)";
  let ownAmbient = root.dataset.ambientTarget || root.dataset.ambient || "home";
  let currentPath = window.location.pathname + window.location.search;
  let navGen = 0;
  let turnGen = 0;
  let cancelTurn = null;
  let activeCameraOut = null;
  let historyIdx = typeof history.state?.idx === "number" ? history.state.idx : 0;

  const cleanupCameraOut = () => {
    if (activeCameraOut) {
      activeCameraOut.remove();
      activeCameraOut = null;
    }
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

  const unlockScroll = () => {
    cancelTurn?.();
    cancelTurn = null;
    root.classList.remove("is-turning");
  };

  // Clip 3D perspective overhang during fm-page-in on pages that fit the
  // viewport, so rotateY() never flashes a vertical scrollbar and snaps layout.
  const clipEntrance = (page) => {
    cancelTurn?.();
    cancelTurn = null;
    if (reduceMotion.matches || !page || page.offsetHeight > window.innerHeight + 1) {
      root.classList.remove("is-turning");
      return;
    }
    const gen = ++turnGen;
    root.classList.add("is-turning");
    const done = () => {
      if (gen === turnGen) unlockScroll();
    };
    const onEnd = (event) => {
      const t = event.target;
      const isStagePart = t === page || t.classList?.contains("fm-stage__skyline") || t.parentElement?.classList?.contains("fm-stage__main") || t.classList?.contains("fm-spokes__link");
      if (isStagePart && /^fm-(page|pan|sky|turnstile|spoke-turn)-.*in/.test(event.animationName)) done();
    };
    const timer = window.setTimeout(done, 640);
    page.addEventListener("animationend", onEnd);
    cancelTurn = () => {
      page.removeEventListener("animationend", onEnd);
      window.clearTimeout(timer);
    };
  };

  // Track already-loaded scripts by normalized pathname so cross-directory
  // navigations (e.g. blog.html <-> blog/post.html) never load duplicates.
  const loadedScripts = new Set();
  document.querySelectorAll("script[src]").forEach((s) => {
    try { loadedScripts.add(new URL(s.src, window.location.href).pathname); } catch { /* ignore */ }
  });

  const pageCache = new Map(); // normalized href (no hash) -> Promise<{ html, url }>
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
    if (url.origin !== window.location.origin) return null; // external (e.g. GitHub) navigates normally
    if (url.pathname === window.location.pathname && url.search === window.location.search) return null; // same page / anchor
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
    fetchPage(href).catch(() => { /* ignore speculative prefetch failure */ });
  };

  // Load any scripts required by the target page that aren't already in the VM.
  // async = false downloads them in parallel while executing in exact order.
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
    try { sessionStorage.setItem("fm-ambient-from", ownAmbient); } catch { /* storage unavailable */ }
    window.location.href = href;
  };

  const PAGE_NAME = (href) => {
    try {
      const p = new URL(href, window.location.href).pathname.split("/").pop() || "index.html";
      return p === "" ? "index.html" : p;
    } catch { return "index.html"; }
  };
  // Spatial Metro motion grammar:
  //   - Horizontal skyline worlds (daksh shrivastav <-> lab <-> personal):
  //     Metro Panorama horizontal parallax pan (pan-left / pan-right).
  //   - WP7 right spoke rail & tile/gallery launches:
  //     Windows Phone Metro Turnstile (turn).
  const HORIZ_AXIS = ["index.html", "lab.html", "personal.html"];

  const resolveMotion = (fromHref, toHref, linkEl) => {
    const from = PAGE_NAME(fromHref);
    const to = PAGE_NAME(toHref);
    const fromSkyline = Boolean(linkEl?.closest?.(".fm-stage__skyline"));
    const fromSpokes = Boolean(linkEl?.closest?.(".fm-spokes"));
    if (fromSpokes) return "turn";
    if (fromSkyline) {
      const titleEl = linkEl.closest(".fm-stage__skyline")?.querySelector(".fm-stage__title");
      if (titleEl) {
        return linkEl.getBoundingClientRect().left >= titleEl.getBoundingClientRect().left ? "pan-left" : "pan-right";
      }
      return "pan-left";
    }
    const hiFrom = HORIZ_AXIS.indexOf(from);
    const hiTo = HORIZ_AXIS.indexOf(to);
    if (hiFrom !== -1 && hiTo !== -1 && hiFrom !== hiTo) {
      return hiTo > hiFrom ? "pan-left" : "pan-right";
    }
    return "turn";
  };

  const MOTION_CLASSES = ["is-pan-left", "is-pan-right"];
  const applyMotionClass = (el, motion) => {
    if (!el) return;
    el.classList.remove(...MOTION_CLASSES);
    if (motion && motion !== "turn") el.classList.add(`is-${motion}`);
  };

  const waitForExit = (page, motion = "turn") => {
    if (reduceMotion.matches || page.classList.contains("is-leaving")) return Promise.resolve();
    if (page.offsetHeight <= window.innerHeight + 1) {
      cancelTurn?.();
      cancelTurn = null;
      root.classList.add("is-turning");
    }
    const side = document.querySelector(".fm-dashboard");
    applyMotionClass(page, motion);
    page.classList.add("is-leaving");
    if (side && !page.contains(side)) {
      applyMotionClass(side, motion);
      side.classList.add("is-leaving");
    }
    const isStage = page.classList.contains("fm-stage");
    const watchTarget = isStage
      ? (motion === "turn"
        ? (page.querySelector(".fm-spokes__link:last-child") || page.querySelector(".fm-stage__main > :last-child") || page.querySelector(".fm-stage__skyline"))
        : (page.querySelector(".fm-stage__main > :last-child") || page.querySelector(".fm-stage__skyline")))
      : page;
    const fallbackMs = motion === "turn" ? 360 : 270;
    return new Promise((resolve) => {
      let done = false;
      const finish = () => {
        if (done) return;
        done = true;
        watchTarget.removeEventListener("animationend", onEnd);
        resolve();
      };
      const onEnd = (event) => {
        if (event.target === watchTarget && /^fm-(page|pan|sky|turnstile|spoke-turn)-.*out/.test(event.animationName)) finish();
      };
      watchTarget.addEventListener("animationend", onEnd);
      window.setTimeout(finish, fallbackMs);
    });
  };

  const navigate = async (href, { push = true, link = null } = {}) => {
    const page = document.querySelector(".home");
    if (!page) { hardNavigate(href); return; }
    const fromHref = new URL(currentPath, window.location.origin).href;
    const motion = resolveMotion(fromHref, href, link);
    // file:// blocks fetch(), so fall back to the classic exit + navigation.
    if (!/^https?:/i.test(href)) {
      await waitForExit(page, motion);
      hardNavigate(href);
      return;
    }

    const gen = ++navGen;
    cleanupCameraOut();
    window.FmCards?.reset?.();
    const isPan = (motion === "pan-left" || motion === "pan-right") && page.classList.contains("fm-stage");
    const clickedSkyLeft = isPan && link?.closest?.(".fm-stage__skyline")
      ? link.getBoundingClientRect().left
      : null;

    let fetched;
    if (isPan && !reduceMotion.matches) {
      // Simultaneous Panorama Camera Pan: fetch first while keeping oldPage
      // live on screen, then glide oldPage and newMain side-by-side together.
      fetched = await fetchPage(href).catch(() => null);
    } else {
      const fetchPromise = fetchPage(href).catch(() => null);
      const exitPromise = waitForExit(page, motion);
      [fetched] = await Promise.all([fetchPromise, exitPromise]);
    }
    if (gen !== navGen) return;

    if (!fetched) { hardNavigate(href); return; }

    const doc = new DOMParser().parseFromString(fetched.html, "text/html");
    const incomingMain = doc.querySelector("main.home");
    if (!incomingMain) { hardNavigate(href); return; }

    const targetUrl = new URL(href, window.location.href);
    const finalUrl = targetUrl.hash ? `${fetched.url.split("#")[0]}${targetUrl.hash}` : fetched.url;
    const nextAmbient = doc.documentElement.dataset.ambient || "home";
    const scriptUrls = [...doc.querySelectorAll("script[src]")].map((s) =>
      new URL(s.getAttribute("src"), finalUrl).href,
    );
    const needsResumeViewHost = Boolean(doc.querySelector("[data-fm-resume-view-host]"));

    // Unmount desktop side areas before swapping <main>.
    window.FmDashboard?.unmount?.();
    window.FmShowcase?.unmount?.();
    window.FmPersonal?.unmount?.();

    // Push URL before mounting so relative links & fetches resolve cleanly.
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
    const useCameraPan = isPan && !reduceMotion.matches && newMain.classList.contains("fm-stage");

    if (useCameraPan) {
      // Pin outgoing stage in place as a live camera layer while inserting newMain.
      page.inert = true;
      page.classList.add("fm-camera-out");
      activeCameraOut = page;
      newMain.classList.add("is-camera-pan");
      page.after(newMain);
      root.classList.add("is-turning");
    } else {
      applyMotionClass(newMain, motion);
      page.replaceWith(newMain);
    }

    if (needsResumeViewHost && !document.querySelector("[data-fm-resume-view-host]")) {
      const host = document.createElement("div");
      host.setAttribute("data-fm-resume-view-host", "");
      document.body.append(host);
    }

    // Morph ambient palette smoothly without interrupting the continuous drift.
    if (window.FmAmbient?.transition) window.FmAmbient.transition(nextAmbient);
    else root.dataset.ambient = nextAmbient;

    if (targetUrl.hash) {
      const targetEl = document.getElementById(targetUrl.hash.slice(1));
      if (targetEl) targetEl.scrollIntoView({ behavior: "instant" });
      else window.scrollTo({ top: 0, left: 0, behavior: "instant" });
    } else {
      window.scrollTo({ top: 0, left: 0, behavior: "instant" });
    }

    const mountAll = () => {
      window.FmTheme?.mount?.();
      window.FmContactForm?.mount?.();
      window.FmResume?.mount?.();
      window.FmBlog?.mount?.();
      window.FmDashboard?.mount?.();
      window.FmShowcase?.mount?.();
      window.FmPersonal?.mount?.();
      window.FmReveal?.attachAll?.(".fm-tile:not(.fm-resume__item), .fm-sel-card", newMain, { surface: true });
      syncBackButton();
    };

    mountAll();

    if (useCameraPan) {
      const sign = motion === "pan-left" ? 1 : -1;
      const DURATION = 540;
      const oldSky = page.querySelector(".fm-stage__skyline");
      const newSky = newMain.querySelector(".fm-stage__skyline");
      const newTitle = newSky?.querySelector(".fm-stage__title");
      const oldBody = page.querySelector(".fm-stage__main");
      const newBody = newMain.querySelector(".fm-stage__main");
      const oldChrome = page.querySelectorAll(".fm-stage__top, .fm-stage__foot");
      const newChrome = newMain.querySelectorAll(".fm-stage__top, .fm-stage__foot");

      const rawDx = clickedSkyLeft !== null && newTitle
        ? clickedSkyLeft - newTitle.getBoundingClientRect().left
        : sign * Math.round(window.innerWidth * 0.42);
      const maxShift = Math.round(window.innerWidth * 0.72);
      const skyDx = Math.max(-maxShift, Math.min(maxShift, rawDx));

      // Pixel-exact skyline camera handoff: hide old hints (now seamlessly owned
      // by newSky at the exact same pixel coordinates) while the previous active
      // title dims and glides off to the side at the exact same camera speed.
      if (oldSky) {
        oldSky.querySelectorAll(".fm-stage__title-hint").forEach((el) => { el.style.opacity = "0"; });
        oldSky.animate(
          [
            { opacity: 1, transform: "translate3d(0, 0, 0)" },
            { opacity: 0.24, offset: 0.35 },
            { opacity: 0, transform: `translate3d(${-skyDx}px, 0, 0)` },
          ],
          { duration: DURATION, easing: EASE_OUT, fill: "forwards" },
        );
      }
      if (newSky) {
        newSky.animate(
          [
            { transform: `translate3d(${skyDx}px, 0, 0)` },
            { transform: "translate3d(0, 0, 0)" },
          ],
          { duration: DURATION, easing: EASE_OUT },
        );
        if (newTitle) {
          newTitle.animate(
            [{ opacity: 0.28 }, { opacity: 1 }],
            { duration: 360, easing: EASE_OUT },
          );
        }
      }
      if (oldBody) {
        oldBody.animate(
          [
            { transform: "translate3d(0, 0, 0)", opacity: 1 },
            { transform: `translate3d(${-sign * 100}vw, 0, 0)`, opacity: 0.15 },
          ],
          { duration: DURATION, easing: EASE_OUT, fill: "forwards" },
        );
      }
      if (newBody) {
        newBody.animate(
          [
            { transform: `translate3d(${sign * 100}vw, 0, 0)`, opacity: 0.35 },
            { transform: "translate3d(0, 0, 0)", opacity: 1 },
          ],
          { duration: DURATION, easing: EASE_OUT },
        );
      }
      oldChrome.forEach((el) => el.animate([{ opacity: 1 }, { opacity: 0 }], { duration: 220, easing: EASE_IN_OUT, fill: "forwards" }));
      newChrome.forEach((el) => el.animate([{ opacity: 0 }, { opacity: 1 }], { duration: 320, easing: EASE_OUT }));

      window.setTimeout(() => {
        if (gen !== navGen) return;
        cleanupCameraOut();
        newMain.classList.remove("is-camera-pan");
        unlockScroll();
      }, DURATION + 30);
    } else {
      clipEntrance(newMain);
    }

    try {
      await ensureScripts(scriptUrls);
    } catch {
      if (gen === navGen) hardNavigate(finalUrl);
      return;
    }
    if (gen !== navGen) return;
    mountAll();
    if (!useCameraPan && newMain.offsetHeight > window.innerHeight + 1) unlockScroll();
  };

  if (!history.state?.fm) {
    try { history.replaceState({ fm: true, idx: historyIdx }, "", window.location.href); } catch { /* ignore */ }
  }
  syncBackButton();
  clipEntrance(document.querySelector(".home"));

  const warmFromEvent = (event) => {
    const href = internalHref(event.target.closest?.("a[href]"));
    if (href) prefetch(href);
  };
  document.addEventListener("pointerover", warmFromEvent, { passive: true });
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
      if (fallback) navigate(fallback, { push: true, link: backBtn });
      return;
    }

    const link = event.target.closest?.("a[href]");
    const href = internalHref(link);
    if (!href) return;

    event.preventDefault();
    navigate(href, { push: true, link });
  });

  window.addEventListener("popstate", (event) => {
    const nextIdx = typeof event.state?.idx === "number" ? event.state.idx : Math.max(0, historyIdx - 1);
    historyIdx = nextIdx;
    const nextPath = window.location.pathname + window.location.search;
    if (nextPath === currentPath) { syncBackButton(); return; } // in-page hash navigation
    navigate(window.location.href, { push: false });
  });

  window.FmTransitions = { syncBack: syncBackButton };

  // Clear the exit state and replay the entrance when restored from the bfcache.
  window.addEventListener("pageshow", (event) => {
    const page = document.querySelector(".home");
    if (!page) return;
    page.classList.remove("is-leaving");
    document.querySelector(".fm-dashboard")?.classList.remove("is-leaving");
    root.dataset.ambient = ownAmbient;
    if (event.persisted && !reduceMotion.matches) {
      page.style.animation = "none";
      void page.offsetWidth;
      page.style.animation = "";
      clipEntrance(page);
    }
  });
})();
