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
  let ownAmbient = root.dataset.ambientTarget || root.dataset.ambient || "home";
  let currentPath = window.location.pathname + window.location.search;
  let navGen = 0;
  let turnGen = 0;
  let cancelTurn = null;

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
      if (event.target === page && event.animationName === "fm-page-in") done();
    };
    const timer = window.setTimeout(done, 520);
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

  const waitForExit = (page) => {
    if (reduceMotion.matches || page.classList.contains("is-leaving")) return Promise.resolve();
    if (page.offsetHeight <= window.innerHeight + 1) {
      cancelTurn?.();
      cancelTurn = null;
      root.classList.add("is-turning");
    }
    const side = document.querySelector(".fm-dashboard, .fm-showcase");
    page.classList.add("is-leaving");
    if (side && !page.contains(side)) side.classList.add("is-leaving");
    return new Promise((resolve) => {
      let done = false;
      const finish = () => {
        if (done) return;
        done = true;
        page.removeEventListener("animationend", onEnd);
        resolve();
      };
      const onEnd = (event) => {
        if (event.target === page && event.animationName === "fm-page-out") finish();
      };
      page.addEventListener("animationend", onEnd);
      window.setTimeout(finish, 420); // safety net if animationend never fires
    });
  };

  const navigate = async (href, { push = true } = {}) => {
    const page = document.querySelector(".home");
    if (!page) { hardNavigate(href); return; }
    // file:// blocks fetch(), so fall back to the classic exit + navigation.
    if (!/^https?:/i.test(href)) {
      await waitForExit(page);
      hardNavigate(href);
      return;
    }

    const gen = ++navGen;
    window.FmCards?.reset?.();
    const fetchPromise = fetchPage(href).catch(() => null);
    const exitPromise = waitForExit(page);
    const [fetched] = await Promise.all([fetchPromise, exitPromise]);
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

    // Unmount fixed desktop side areas before swapping <main>.
    window.FmDashboard?.unmount?.();
    window.FmShowcase?.unmount?.();

    // Push URL before mounting so relative links & fetches resolve cleanly.
    if (push) history.pushState({ fm: true }, "", finalUrl);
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
    page.replaceWith(newMain);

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
      window.FmReveal?.attachAll?.(".fm-tile:not(.fm-resume__item)", newMain, { surface: true });
    };

    // Mount already-loaded components on the first frame so there is no flicker,
    // then clip 3D perspective overhang against the real mounted height.
    mountAll();
    clipEntrance(newMain);
    try {
      await ensureScripts(scriptUrls);
    } catch {
      if (gen === navGen) hardNavigate(finalUrl);
      return;
    }
    if (gen !== navGen) return;
    mountAll();
    if (newMain.offsetHeight > window.innerHeight + 1) unlockScroll();
  };

  if (!history.state?.fm) {
    try { history.replaceState({ fm: true }, "", window.location.href); } catch { /* ignore */ }
  }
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
    const href = internalHref(event.target.closest?.("a[href]"));
    if (!href) return;

    event.preventDefault();
    navigate(href, { push: true });
  });

  window.addEventListener("popstate", () => {
    const nextPath = window.location.pathname + window.location.search;
    if (nextPath === currentPath) return; // in-page hash navigation
    navigate(window.location.href, { push: false });
  });

  // Clear the exit state and replay the entrance when restored from the bfcache.
  window.addEventListener("pageshow", (event) => {
    const page = document.querySelector(".home");
    if (!page) return;
    page.classList.remove("is-leaving");
    document.querySelector(".fm-dashboard")?.classList.remove("is-leaving");
    document.querySelector(".fm-showcase")?.classList.remove("is-leaving");
    root.dataset.ambient = ownAmbient;
    if (event.persisted && !reduceMotion.matches) {
      page.style.animation = "none";
      void page.offsetWidth;
      page.style.animation = "";
      clipEntrance(page);
    }
  });
})();
