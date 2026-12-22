// Résumé viewer — the LEFT-area pure paper sheet.
// A picker tile slides the chosen résumé in over the left column like a sheet
// of paper over a desk (cards.js, area "left": the column goes inert but does
// not recede). No toolbar chrome lives on the sheet — Download, Open in new
// tab, Back and Close live in the expanded right-hand picker (js/resume.js).
// The paper keeps its authored A4 proportion: the fixed 210mm × 297mm canvas
// is zoomed uniformly to the sheet width, and "scrolling" translates the paper
// upward (wheel / drag / keys) — everything else stays put. Narrow windows
// (<520px) switch the saved page to a stacked fluid layout instead, still
// translated the same way.
// Content is the HTML original (resumes/daksh-shrivastav-<slug>.html) via
// srcdoc where fetchable (surround normalized to paper, <base> for the saved
// asset folder); file:// blocks fetch → plain src. A definite 404 shows what
// to drop in and reports "missing" back to the picker.
(() => {
  const inline = window.matchMedia("(max-width: 1023.98px)");
  const finePointer = window.matchMedia("(pointer: fine)");
  const reduceMotion = window.matchMedia("(prefers-reduced-motion: reduce)");

  const fileFor = (slug) => `resumes/daksh-shrivastav-${slug}.html`;
  const pdfFor = (slug) => `resumes/daksh-shrivastav-${slug}.pdf`;
  const GOOGLE_INTER_LINK = '<link href="https://fonts.googleapis.com/css2?family=Inter:opsz,wght@14..32,200..600&display=swap" rel="stylesheet">';
  const htmlCache = new Map(); // href -> Promise<{ state, text? }>
  // Single cached GET: distinguishes a definite 404 ("missing"), fetchable HTML
  // ("html"), and blocked/file:// requests ("opaque" — fall back to plain src).
  const fetchResume = (href) => {
    let pending = htmlCache.get(href);
    if (!pending) {
      pending = (async () => {
        try {
          const res = await fetch(href);
          if (!res.ok) return { state: "missing" };
          return { state: "html", text: await res.text() };
        } catch {
          return { state: "opaque" };
        }
      })();
      htmlCache.set(href, pending);
    }
    return pending;
  };
  const prefetch = (slug) => {
    const conn = navigator.connection;
    if (conn && (conn.saveData || /(^|-)2g$/.test(conn.effectiveType || ""))) return;
    fetchResume(fileFor(slug));
  };

  const PAPER_CSS = `<style>
    html { overscroll-behavior: contain; touch-action: none; overflow: hidden !important; }
    html, body { background: #fff !important; margin: 0 !important; padding: 0 !important; min-width: 0 !important; display: block !important; }
    .a4-container { box-shadow: none !important; }
    @media (max-width: 1023.98px) {
      html { touch-action: pan-y !important; overflow-y: auto !important; }
    }
    @media (max-width: 520px) {
      .a4-container { width: 100% !important; height: auto !important; padding: 24px 20px !important; }
      .resume-body { grid-template-columns: 1fr !important; gap: 24px !important; }
      .left-col { border-right: 0 !important; padding-right: 0 !important; }
    }
  </style>`;

  const TEMPLATE = `
    <div class="fm-app-form fm-resume-view" id="resume-view" role="dialog" aria-label="Résumé" hidden>
      <div class="fm-resume-view__bar">
        <button class="fm-back fm-resume__back" type="button" data-fm-view-back>← All résumés</button>
        <div class="fm-resume-view__bar-actions">
          <a class="fm-btn fm-btn--primary fm-resume-view__dl" href="#" data-fm-view-download download hidden>Download PDF</a>
          <button class="fm-icon-btn" type="button" data-fm-view-close aria-label="Close résumé">
            <svg viewBox="0 0 24 24" aria-hidden="true"><path d="m6 6 12 12M18 6 6 18"/></svg>
          </button>
        </div>
      </div>
      <div class="fm-resume-view__sheet" data-fm-view-sheet tabindex="0" role="document"></div>
    </div>
  `;

  const el = window.FmEl;

  // ---- paper geometry + translate-scroll ----
  // The paper is a full-height A4 element: at rest it runs past the screen's
  // bottom edge; scrolling translates it up until its end meets the bottom
  // inset, its top running past the screen's top edge. The screen is the only
  // clip — no window, no scrollbar.
  const A4_W = 794;  // 210mm @96dpi
  const A4_H = 1123; // 297mm @96dpi
  const NARROW = 520;
  const OVERSCROLL_MAX = 44;
  const scroll = { t: 0, target: 0, max: 0 };
  const wiredWindows = new WeakSet();
  let mountedHost = null;
  let card = null;
  let sheet = null;
  let shell = null;
  let teardownMount = null;
  let frame = null;
  let observer = null;
  let layoutRaf = 0;
  let glideRaf = 0;
  let settleTimer = 0;
  let seq = 0;

  const useResistance = () => !inline.matches && finePointer.matches && !reduceMotion.matches;

  const stopGlide = () => {
    if (glideRaf) { cancelAnimationFrame(glideRaf); glideRaf = 0; }
    if (settleTimer) { window.clearTimeout(settleTimer); settleTimer = 0; }
  };

  const cleanup = () => {
    stopGlide();
    if (layoutRaf) { cancelAnimationFrame(layoutRaf); layoutRaf = 0; }
    observer?.disconnect();
    observer = null;
    if (sheet) sheet.style.transform = "";
    if (frame) frame.style.transform = "";
    frame = null;
    scroll.t = 0;
    scroll.target = 0;
    scroll.max = 0;
  };

  const paint = () => {
    // Split: the whole paper (border included) moves, clipped only by the
    // screen. Inline: the sheet is a pinned clipped window, so the frame
    // moves inside it.
    const target = inline.matches ? frame : sheet;
    const other = inline.matches ? sheet : frame;
    if (other) other.style.transform = "";
    if (target) target.style.transform = `translate3d(0, ${scroll.t.toFixed(2)}px, 0)`;
  };
  const clampBound = (v) => Math.min(0, Math.max(-scroll.max, v));
  const stepGlide = () => {
    glideRaf = 0;
    const diff = scroll.target - scroll.t;
    if (Math.abs(diff) < 0.25) {
      scroll.t = scroll.target;
      paint();
      return;
    }
    scroll.t += diff * 0.16;
    paint();
    glideRaf = requestAnimationFrame(stepGlide);
  };
  const startGlide = () => {
    if (!glideRaf) glideRaf = requestAnimationFrame(stepGlide);
  };
  const snapBackBounds = () => {
    const clamped = clampBound(scroll.target);
    if (clamped !== scroll.target) {
      scroll.target = clamped;
      startGlide();
    }
  };
  const setT = (t, { resist = false } = {}) => {
    if (!resist || !useResistance()) {
      stopGlide();
      scroll.t = clampBound(t);
      scroll.target = scroll.t;
      paint();
      return;
    }
    // Gentle boundary resistance when pulling past top or bottom on desktop.
    let next = t;
    if (next > 0) next = Math.min(OVERSCROLL_MAX, next * 0.22);
    else if (next < -scroll.max) next = -scroll.max - Math.min(OVERSCROLL_MAX, (-scroll.max - next) * 0.22);
    scroll.target = next;
    startGlide();
  };
  const nudgeWheel = (rawDy) => {
    if (!useResistance()) {
      setT(scroll.t - rawDy);
      return;
    }
    // Weighted paper feel on desktop: slightly damped wheel delta + boundary
    // resistance that settles smoothly back to the paper edges.
    const weighted = rawDy * 0.68;
    const atTop = scroll.target >= 0 && weighted < 0;
    const atBottom = scroll.target <= -scroll.max && weighted > 0;
    const delta = atTop || atBottom ? weighted * 0.22 : weighted;
    scroll.target = Math.min(OVERSCROLL_MAX, Math.max(-scroll.max - OVERSCROLL_MAX, scroll.target - delta));
    startGlide();
    if (settleTimer) window.clearTimeout(settleTimer);
    settleTimer = window.setTimeout(snapBackBounds, 110);
  };
  const handleKey = (e) => {
    if (e.key === "Escape") {
      e.preventDefault();
      shell.close();
      return;
    }
    const h = window.innerHeight;
    const step = { ArrowDown: 48, ArrowUp: -48, PageDown: h * 0.9, PageUp: -h * 0.9, " ": h * 0.9 }[e.key];
    if (step !== undefined) {
      e.preventDefault();
      if (useResistance()) {
        scroll.target = clampBound(scroll.target - step);
        startGlide();
      } else {
        setT(scroll.t - step);
      }
    }
    else if (e.key === "Home") { e.preventDefault(); if (useResistance()) { scroll.target = 0; startGlide(); } else setT(0); }
    else if (e.key === "End") { e.preventDefault(); if (useResistance()) { scroll.target = -scroll.max; startGlide(); } else setT(-scroll.max); }
  };

  // Forward wheel/drag/keys from same-origin srcdoc windows directly without
  // injecting inline scripts or polluting window globals; links stay clickable.
  const wireFrameInput = (targetFrame) => {
    let cw = null;
    try { cw = targetFrame.contentWindow; void cw?.document; } catch { return; }
    if (!cw || wiredWindows.has(cw)) return;
    wiredWindows.add(cw);
    let innerDrag = null;
    cw.addEventListener("wheel", (e) => {
      e.preventDefault();
      nudgeWheel(e.deltaMode === 1 ? e.deltaY * 16 : e.deltaY);
    }, { passive: false });
    cw.addEventListener("pointerdown", (e) => {
      if (inline.matches || !e.isPrimary || (e.pointerType === "mouse" && e.button !== 0)) return;
      innerDrag = { y: e.screenY, t: scroll.target };
    });
    cw.addEventListener("pointermove", (e) => {
      if (!innerDrag) return;
      if (e.pointerType === "mouse" && (e.buttons & 1) === 0) { innerDrag = null; snapBackBounds(); return; }
      setT(innerDrag.t + (e.screenY - innerDrag.y), { resist: true });
    });
    const endInnerDrag = () => { if (innerDrag) { innerDrag = null; snapBackBounds(); } };
    cw.addEventListener("pointerup", endInnerDrag);
    cw.addEventListener("pointercancel", endInnerDrag);
    cw.addEventListener("blur", endInnerDrag);
    cw.addEventListener("keydown", handleKey);
  };

  const layout = () => {
    const w = sheet.clientWidth;
    if (!w || !frame || card.hidden) return;
    let doc = null;
    try { doc = frame.contentDocument; } catch { /* opaque */ }
    if (w < NARROW) {
      // Stacked fluid layout: measure the document, no zoom.
      frame.style.zoom = "";
      if (doc?.documentElement) doc.documentElement.style.zoom = "";
      frame.style.width = "100%";
      let dh = 0;
      if (doc?.documentElement) {
        frame.style.height = "1px";
        dh = doc.documentElement.scrollHeight || 0;
      }
      frame.style.height = dh ? `${dh}px` : "";
    } else {
      // Authored A4 canvas, zoomed uniformly to the paper width. Apply zoom
      // inside the same-origin document so the iframe box itself has real
      // scaled dimensions across Chromium, Firefox and Safari; fall back to
      // element zoom only for opaque file:// frames.
      const scale = w / A4_W;
      if (doc?.documentElement) {
        frame.style.zoom = "";
        frame.style.width = `${w}px`;
        frame.style.height = `${Math.round(A4_H * scale)}px`;
        doc.documentElement.style.zoom = `${scale}`;
      } else {
        frame.style.width = `${A4_W}px`;
        frame.style.height = `${A4_H}px`;
        frame.style.zoom = `${scale}`;
      }
    }
    if (inline.matches) {
      scroll.max = 0;
      setT(0);
      return;
    }
    const paperH = frame.getBoundingClientRect().height;
    const restTop = card.getBoundingClientRect().top;
    const room = window.innerHeight - parseFloat(getComputedStyle(card).top) - restTop;
    scroll.max = Math.max(0, paperH - room);
    setT(scroll.t);
  };

  const scheduleLayout = () => {
    if (!card || card.hidden || layoutRaf) return;
    layoutRaf = requestAnimationFrame(() => {
      layoutRaf = 0;
      layout();
    });
  };

  const mount = () => {
    const host = document.querySelector("[data-fm-resume-view-host]");
    if (host && host === mountedHost && host.isConnected) return;
    teardownMount?.();
    teardownMount = null;
    mountedHost = null;
    if (!host) return;

    mountedHost = host;
    host.innerHTML = TEMPLATE;
    card = host.querySelector(".fm-resume-view");
    sheet = card.querySelector("[data-fm-view-sheet]");
    shell = window.FmCards.create({
      id: "resume-view",
      area: "left",
      node: card,
      focusSelector: "[data-fm-view-sheet]",
      closeAnimation: () => (inline.matches ? "fm-metro-app-close" : "fm-paper-out"),
      onClose: cleanup,
      // Inline: the sheet unfolds right below the picker card it came from.
      inlineAnchor: (trigger) => trigger?.closest(".fm-app-form") || document.getElementById("resume-picker"),
    });

    const viewBack = card.querySelector("[data-fm-view-back]");
    const viewClose = card.querySelector("[data-fm-view-close]");
    viewBack?.addEventListener("click", () => shell?.close?.());
    viewClose?.addEventListener("click", () => {
      shell?.close?.();
      window.FmResume?.close?.();
    });

    const onWheel = (e) => {
      if (inline.matches) return;
      e.preventDefault();
      const dy = e.deltaMode === 1 ? e.deltaY * 16 : e.deltaY;
      nudgeWheel(dy);
    };
    let drag = null;
    const onPointerDown = (e) => {
      if (inline.matches || !e.isPrimary || (e.pointerType === "mouse" && e.button !== 0)) return;
      drag = { y: e.clientY, t: scroll.target };
      sheet.setPointerCapture(e.pointerId);
    };
    const onPointerMove = (e) => {
      if (drag) setT(drag.t + (e.clientY - drag.y), { resist: true });
    };
    const endDrag = () => { if (drag) { drag = null; snapBackBounds(); } };

    card.addEventListener("wheel", onWheel, { passive: false });
    sheet.addEventListener("pointerdown", onPointerDown);
    sheet.addEventListener("pointermove", onPointerMove);
    sheet.addEventListener("pointerup", endDrag);
    sheet.addEventListener("pointercancel", endDrag);
    sheet.addEventListener("keydown", handleKey);
    window.addEventListener("resize", scheduleLayout, { passive: true });

    const localCard = card;
    const localSheet = sheet;
    const localShell = shell;
    teardownMount = () => {
      seq++;
      cleanup();
      localCard.removeEventListener("wheel", onWheel);
      localSheet.removeEventListener("pointerdown", onPointerDown);
      localSheet.removeEventListener("pointermove", onPointerMove);
      localSheet.removeEventListener("pointerup", endDrag);
      localSheet.removeEventListener("pointercancel", endDrag);
      localSheet.removeEventListener("keydown", handleKey);
      window.removeEventListener("resize", scheduleLayout);
      localShell.destroy?.();
      card = null;
      sheet = null;
      shell = null;
    };
  };

  // Closing the right-hand picker (via [×] or another right card opening)
  // must also close the chrome-free paper so it is never stranded.
  document.addEventListener("fm-card-close", (event) => {
    if (event.detail?.id === "resume" && card && !card.hidden) shell?.close?.();
  });

  const openView = async (variant, trigger) => {
    if (!card || !card.isConnected) mount();
    if (!card || !sheet || !shell) return;
    const gen = ++seq;
    cleanup();
    card.setAttribute("aria-label", `${variant.role} résumé`);
    sheet.setAttribute("aria-label", `${variant.role} résumé`);
    sheet.replaceChildren();
    const dlLink = card.querySelector("[data-fm-view-download]");
    if (dlLink) {
      dlLink.hidden = true;
      const pdfHref = pdfFor(variant.slug);
      fetch(pdfHref, { method: "HEAD" })
        .then((res) => {
          if (gen !== seq || !res.ok || !dlLink.isConnected) return;
          dlLink.href = pdfHref;
          dlLink.download = pdfHref.slice(pdfHref.lastIndexOf("/") + 1);
          dlLink.hidden = false;
        })
        .catch(() => {});
    }
    shell.open(trigger);

    const href = fileFor(variant.slug);
    const result = await fetchResume(href);
    if (gen !== seq) return; // a newer row took the sheet
    if (result.state === "missing") {
      sheet.append(el("p", "fm-note fm-resume-view__note", `Add ${href} to preview this résumé.`));
      return;
    }

    frame = el("iframe", "fm-resume-view__frame");
    frame.title = `${variant.role} résumé`;
    sheet.append(frame);
    observer = new ResizeObserver(scheduleLayout);
    observer.observe(sheet);
    frame.addEventListener("load", () => {
      if (gen !== seq) return;
      wireFrameInput(frame);
      layout();
    });
    if (result.state === "html") {
      const base = href.slice(0, href.lastIndexOf("/") + 1);
      const inject = `<base href="${base}">${PAPER_CSS}`;
      const cleanHtml = result.text.replace(
        /<link\b[^>]*href=["']\.\/[^"']*Resume_files\/css2["'][^>]*>/i,
        GOOGLE_INTER_LINK,
      );
      const text = /<head[^>]*>/i.test(cleanHtml)
        ? cleanHtml.replace(/<head[^>]*>/i, (m) => m + inject)
        : inject + cleanHtml;
      frame.srcdoc = text;
      frame.style.pointerEvents = "";
    } else {
      frame.src = href;
      // Opaque frame: gestures can't be forwarded, so let them fall through
      // to the window (résumé links stay live in the srcdoc mode above).
      frame.style.pointerEvents = "none";
    }
    layout();
  };

  // Mount lazily on first openView() rather than at initial page load; keep
  // teardown on SPA mount() when leaving a host.
  const resetHost = () => {
    const host = document.querySelector("[data-fm-resume-view-host]");
    if (!host || (mountedHost && host !== mountedHost)) {
      teardownMount?.();
      teardownMount = null;
      mountedHost = null;
    }
  };

  window.FmResumeView = {
    __loaded: true,
    open: openView,
    close: () => shell?.close?.(),
    fileFor,
    pdfFor,
    prefetch,
    mount: resetHost,
  };
})();
