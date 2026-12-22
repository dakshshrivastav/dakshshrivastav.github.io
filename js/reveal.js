// Cursor-following reveal highlight (Metro/Fluent) for panels and tiles.
// The edge lights up only near the pointer, not all at once; tiles also get a
// surface spotlight so the hover tint's brightness rides the pointer too.
// Compositor only: masked ring + soft blobs ride the edge/face by transform and
// fade by opacity, set directly on the blobs — no CSS vars on the host, so dense
// children (the heatmap cells) don't recalc on every pointer move. Fine pointers
// with motion allowed only; reduced motion and touch keep the components' flat
// hover and crisp :active press scale treatments.
window.FmReveal = (() => {
  const fine = window.matchMedia("(hover: hover) and (pointer: fine)");
  const reduce = window.matchMedia("(prefers-reduced-motion: reduce)");
  const EDGE_HALF = 110;   // half the 220px edge blob
  const FACE_HALF = 150;   // half the 300px surface blob
  const invalidators = new Set();
  let geometryBound = false;

  // Invalidate cached host rects on scroll/resize so pointermove never forces
  // synchronous layout reads during normal hover motion.
  const invalidateRects = () => { invalidators.forEach((fn) => fn()); };
  const bindGeometry = () => {
    if (geometryBound) return;
    geometryBound = true;
    window.addEventListener("scroll", invalidateRects, { capture: true, passive: true });
    window.addEventListener("resize", invalidateRects, { passive: true });
  };

  const attach = (host, { surface = false } = {}) => {
    if (!fine.matches || reduce.matches) return;
    if (host.dataset.fmReveal === "1" || host.querySelector(":scope > .fm-reveal")) return;
    host.dataset.fmReveal = "1";

    // Defer creating reveal overlay DOM nodes and binding move/leave listeners
    // until the user actually hovers this element for the first time.
    let glow = null;
    let blob = null;
    let face = null;
    let faceBlob = null;
    let rect = null;
    let raf = 0;
    let px = 0;
    let py = 0;

    const clearRect = () => {
      if (!host.isConnected) invalidators.delete(clearRect);
      rect = null;
    };
    const paint = () => {
      raf = 0;
      if (reduce.matches || !blob) return;
      if (!rect) rect = host.getBoundingClientRect();
      const x = px - rect.left;
      const y = py - rect.top;
      blob.style.transform = `translate3d(${x - EDGE_HALF}px, ${y - EDGE_HALF}px, 0)`;
      if (faceBlob) faceBlob.style.transform = `translate3d(${x - FACE_HALF}px, ${y - FACE_HALF}px, 0)`;
    };
    const move = (event) => {
      if (reduce.matches) return;
      px = event.clientX;
      py = event.clientY;
      if (!raf) raf = requestAnimationFrame(paint);
    };
    const lit = (on) => {
      if (glow) glow.classList.toggle("is-lit", on);
      if (face) face.classList.toggle("is-lit", on);
    };
    const ensureDom = () => {
      if (glow) return;
      bindGeometry();
      host.classList.add("fm-reveal-host");
      glow = document.createElement("span");
      glow.className = "fm-reveal";
      glow.setAttribute("aria-hidden", "true");
      blob = document.createElement("span");
      blob.className = "fm-reveal__blob";
      glow.append(blob);
      host.append(glow);

      if (surface) {
        face = document.createElement("span");
        face.className = "fm-reveal-surface";
        face.setAttribute("aria-hidden", "true");
        faceBlob = document.createElement("span");
        faceBlob.className = "fm-reveal-surface__blob";
        face.append(faceBlob);
        host.append(face);
      }

      host.addEventListener("pointermove", move, { passive: true });
      host.addEventListener("pointerleave", () => {
        invalidators.delete(clearRect);
        rect = null;
        if (raf) { cancelAnimationFrame(raf); raf = 0; }
        lit(false);
      });
    };

    host.addEventListener("pointerenter", (event) => {
      if (reduce.matches) return;
      ensureDom();
      rect = host.getBoundingClientRect();
      invalidators.add(clearRect);
      lit(true);
      px = event.clientX;
      py = event.clientY;
      if (raf) cancelAnimationFrame(raf);
      paint();
    });
  };

  const attachAll = (selector, scope = document, opts) => {
    if (!fine.matches || reduce.matches) return;
    scope.querySelectorAll(selector).forEach((el) => attach(el, opts));
  };

  return { attach, attachAll };
})();

// Static tiles (home portfolios, selected work cards) enhance on load with the
// surface spotlight; résumé picker tiles keep a flat hover treatment, and
// dashboard.js attaches its panels (edge only) after mount.
window.FmReveal.attachAll(".fm-tile:not(.fm-resume__item), .fm-sel-card", document, { surface: true });
