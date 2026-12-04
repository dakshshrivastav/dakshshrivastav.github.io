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
  const host = document.querySelector("[data-fm-resume-view-host]");
  if (!host) return;
  const inline = window.matchMedia("(max-width: 1099.98px)");

  const fileFor = (slug) => `resumes/daksh-shrivastav-${slug}.html`;
  // yes / no / unknown — fetch() to file:// is blocked, so a rejected check
  // must not read as "missing".
  const headState = async (href) => {
    try { return (await fetch(href, { method: "HEAD" })).ok ? "yes" : "no"; }
    catch { return "unknown"; }
  };

  const PAPER_CSS = `<style>
    html { overscroll-behavior: contain; touch-action: none; }
    html, body { background: #fff !important; margin: 0 !important; padding: 0 !important; min-width: 0 !important; display: block !important; }
    .a4-container { box-shadow: none !important; }
    @media (max-width: 520px) {
      .a4-container { width: 100% !important; height: auto !important; padding: 24px 20px !important; }
      .resume-body { grid-template-columns: 1fr !important; gap: 24px !important; }
      .left-col { border-right: 0 !important; padding-right: 0 !important; }
    }
  </style>`;
  // Wheel/drag/keys inside the paper must drive the parent's translate (events
  // don't cross frame boundaries). srcdoc is same-origin, so forward them;
  // links inside the résumé stay clickable.
  const PAPER_JS = `<script>
    (function () {
      var p = window.parent, drag = null;
      window.addEventListener("wheel", function (e) {
        e.preventDefault();
        if (p.__fmPaperWheel) p.__fmPaperWheel(e.deltaMode === 1 ? e.deltaY * 16 : e.deltaY);
      }, { passive: false });
      window.addEventListener("pointerdown", function (e) { drag = { y: e.clientY }; });
      window.addEventListener("pointermove", function (e) {
        if (drag && p.__fmPaperDrag) { p.__fmPaperDrag(e.clientY - drag.y); drag.y = e.clientY; }
      });
      window.addEventListener("pointerup", function () { drag = null; });
      window.addEventListener("pointercancel", function () { drag = null; });
      window.addEventListener("keydown", function (e) {
        if (p.__fmPaperKey) p.__fmPaperKey(e);
      });
    })();
  <\/script>`;

  const TEMPLATE = `
    <div class="fm-app-form fm-resume-view" id="resume-view" role="dialog" aria-label="Résumé" hidden>
      <div class="fm-resume-view__sheet" data-fm-view-sheet tabindex="0" role="document"></div>
    </div>
  `;
  host.insertAdjacentHTML("beforeend", TEMPLATE);
  const card = host.querySelector(".fm-resume-view");
  const sheet = card.querySelector("[data-fm-view-sheet]");

  const el = window.FmEl;

  // ---- paper geometry + translate-scroll ----
  // The paper is a full-height A4 element: at rest it runs past the screen's
  // bottom edge; scrolling translates it up until its end meets the bottom
  // inset, its top running past the screen's top edge. The screen is the only
  // clip — no window, no scrollbar.
  const A4_W = 794;  // 210mm @96dpi
  const A4_H = 1123; // 297mm @96dpi
  const NARROW = 520;
  const scroll = { t: 0, max: 0 };
  let frame = null;
  let observer = null;

  const cleanup = () => {
    observer?.disconnect();
    observer = null;
    sheet.style.transform = "";
    if (frame) frame.style.transform = "";
    frame = null;
    scroll.t = 0;
    scroll.max = 0;
  };

  const shell = window.FmCards.create({
    id: "resume-view",
    area: "left",
    node: card,
    closeSelector: "[data-fm-view-close]",
    focusSelector: "[data-fm-view-sheet]",
    closeAnimation: "fm-paper-out",
    onClose: cleanup,
    // Inline: the sheet unfolds right below the picker card it came from.
    inlineAnchor: (trigger) => trigger?.closest(".fm-app-form") || document.getElementById("resume-picker"),
  });

  const loadFrame = async (targetFrame, href) => {
    try {
      const res = await fetch(href);
      if (!res.ok) throw new Error("missing");
      let text = await res.text();
      const base = href.slice(0, href.lastIndexOf("/") + 1);
      const inject = `<base href="${base}">${PAPER_CSS}${PAPER_JS}`;
      text = /<head[^>]*>/i.test(text) ? text.replace(/<head[^>]*>/i, (m) => m + inject) : inject + text;
      targetFrame.srcdoc = text;
      targetFrame.style.pointerEvents = "";
    } catch {
      targetFrame.src = href;
      // Opaque frame: gestures can't be forwarded, so let them fall through
      // to the window (résumé links stay live in the srcdoc mode above).
      targetFrame.style.pointerEvents = "none";
    }
  };

  const paint = () => {
    // Split: the whole paper (border included) moves, clipped only by the
    // screen. Inline: the sheet is a pinned clipped window, so the frame
    // moves inside it.
    const target = inline.matches ? frame : sheet;
    const other = inline.matches ? sheet : frame;
    if (other) other.style.transform = "";
    if (target) target.style.transform = `translate3d(0, ${scroll.t}px, 0)`;
  };
  const setT = (t) => {
    scroll.t = Math.min(0, Math.max(-scroll.max, t));
    paint();
  };
  const handleKey = (e) => {
    if (e.key === "Escape") {
      e.preventDefault();
      shell.close();
      return;
    }
    const h = window.innerHeight;
    const step = { ArrowDown: 48, ArrowUp: -48, PageDown: h * 0.9, PageUp: -h * 0.9, " ": h * 0.9 }[e.key];
    if (step !== undefined) { e.preventDefault(); setT(scroll.t - step); }
    else if (e.key === "Home") { e.preventDefault(); setT(0); }
    else if (e.key === "End") { e.preventDefault(); setT(-scroll.max); }
  };
  // Hooks for the in-paper forwarding script (same-origin srcdoc): events
  // inside the iframe don't cross the frame boundary.
  window.__fmPaperWheel = (dy) => setT(scroll.t - dy);
  window.__fmPaperDrag = (dy) => setT(scroll.t + dy);
  window.__fmPaperKey = handleKey;

  const layout = () => {
    const w = sheet.clientWidth;
    if (!w || !frame || card.hidden) return;
    if (w < NARROW) {
      // Stacked fluid layout: measure the document, no zoom.
      frame.style.zoom = "";
      frame.style.width = "100%";
      let dh = 0;
      try { dh = frame.contentDocument?.documentElement.scrollHeight || 0; } catch { /* opaque */ }
      frame.style.height = dh ? `${dh}px` : "";
    } else {
      // Authored A4 canvas, zoomed uniformly to the paper width: proportion
      // preserved, crisp (zoom re-lays-out, unlike transform scaling).
      frame.style.width = `${A4_W}px`;
      frame.style.height = `${A4_H}px`;
      frame.style.zoom = `${w / A4_W}`;
    }
    const paperH = frame.getBoundingClientRect().height;
    const restTop = card.getBoundingClientRect().top;
    const room = inline.matches
      ? sheet.clientHeight
      : window.innerHeight - parseFloat(getComputedStyle(card).top) - restTop;
    scroll.max = Math.max(0, paperH - room);
    setT(scroll.t);
  };

  card.addEventListener("wheel", (e) => {
    e.preventDefault();
    const dy = e.deltaMode === 1 ? e.deltaY * 16 : e.deltaY;
    setT(scroll.t - dy);
  }, { passive: false });
  let drag = null;
  sheet.addEventListener("pointerdown", (e) => {
    drag = { y: e.clientY, t: scroll.t };
    sheet.setPointerCapture(e.pointerId);
  });
  sheet.addEventListener("pointermove", (e) => {
    if (drag) setT(drag.t + (e.clientY - drag.y));
  });
  const endDrag = () => { drag = null; };
  sheet.addEventListener("pointerup", endDrag);
  sheet.addEventListener("pointercancel", endDrag);
  sheet.addEventListener("keydown", handleKey);
  window.addEventListener("resize", layout);

  // Closing the right-hand picker (via [×] or another right card opening)
  // must also close the chrome-free paper so it is never stranded.
  document.addEventListener("fm-card-close", (event) => {
    if (event.detail?.id === "resume" && !card.hidden) shell.close();
  });

  let seq = 0;
  const openView = async (variant, trigger, { onStatus } = {}) => {
    const gen = ++seq;
    cleanup();
    card.setAttribute("aria-label", `${variant.role} résumé`);
    sheet.setAttribute("aria-label", `${variant.role} résumé`);
    sheet.replaceChildren();
    shell.open(trigger);

    const href = fileFor(variant.slug);
    onStatus?.("loading", href);
    if ((await headState(href)) === "no") {
      if (gen !== seq) return;
      sheet.append(el("p", "fm-note fm-resume-view__note", `Add ${href} to preview and download this résumé.`));
      onStatus?.("missing", href);
      return;
    }
    if (gen !== seq) return; // a newer row took the sheet
    frame = el("iframe", "fm-resume-view__frame");
    frame.title = `${variant.role} résumé`;
    sheet.append(frame);
    observer = new ResizeObserver(layout);
    observer.observe(sheet);
    frame.addEventListener("load", layout);
    onStatus?.("available", href);
    layout();
    await loadFrame(frame, href);
    if (gen !== seq) return;
    layout();
  };

  window.FmResumeView = { open: openView, close: shell.close, fileFor };
})();
