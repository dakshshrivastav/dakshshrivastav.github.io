// Cursor-following reveal highlight (Metro/Fluent) for panels and tiles.
// The edge lights up only near the pointer, not all at once; tiles also get a
// surface spotlight so the hover tint's brightness rides the pointer too.
// Compositor only: masked ring + soft blobs ride the edge/face by transform and
// fade by opacity, set directly on the blobs — no CSS vars on the host, so dense
// children (the heatmap cells) don't recalc on every pointer move. Fine pointers
// with motion allowed only; reduced motion and touch keep the components' flat
// hover treatments. Loaded before dashboard.js, which attaches its panels after
// mount; static tiles enhance on load.
window.FmReveal = (() => {
  const fine = window.matchMedia("(hover: hover) and (pointer: fine)");
  const reduce = window.matchMedia("(prefers-reduced-motion: reduce)");
  const EDGE_HALF = 110;   // half the 220px edge blob
  const FACE_HALF = 150;   // half the 300px surface blob

  const attach = (host, { surface = false } = {}) => {
    if (!fine.matches || reduce.matches) return;
    if (host.querySelector(":scope > .fm-reveal")) return; // already enhanced
    host.classList.add("fm-reveal-host");

    const glow = document.createElement("span");
    glow.className = "fm-reveal";
    glow.setAttribute("aria-hidden", "true");
    const blob = document.createElement("span");
    blob.className = "fm-reveal__blob";
    glow.append(blob);
    host.append(glow);

    let face = null;
    let faceBlob = null;
    if (surface) {
      face = document.createElement("span");
      face.className = "fm-reveal-surface";
      face.setAttribute("aria-hidden", "true");
      faceBlob = document.createElement("span");
      faceBlob.className = "fm-reveal-surface__blob";
      face.append(faceBlob);
      host.append(face);
    }

    const move = (event) => {
      if (reduce.matches) return;
      const rect = host.getBoundingClientRect();
      const x = event.clientX - rect.left;
      const y = event.clientY - rect.top;
      blob.style.transform = `translate3d(${x - EDGE_HALF}px, ${y - EDGE_HALF}px, 0)`;
      if (faceBlob) faceBlob.style.transform = `translate3d(${x - FACE_HALF}px, ${y - FACE_HALF}px, 0)`;
    };
    const lit = (on) => {
      glow.classList.toggle("is-lit", on);
      if (face) face.classList.toggle("is-lit", on);
    };
    host.addEventListener("pointerenter", (event) => {
      if (reduce.matches) return;
      lit(true);
      move(event);
    });
    host.addEventListener("pointermove", move);
    host.addEventListener("pointerleave", () => lit(false));
  };

  const attachAll = (selector, scope = document, opts) => {
    if (!fine.matches || reduce.matches) return;
    scope.querySelectorAll(selector).forEach((el) => attach(el, opts));
  };

  return { attach, attachAll };
})();

// Static tiles (home portfolios, software links) enhance on load, with the
// surface spotlight; dashboard.js attaches its panels (edge only) after mount.
window.FmReveal.attachAll(".fm-tile", document, { surface: true });