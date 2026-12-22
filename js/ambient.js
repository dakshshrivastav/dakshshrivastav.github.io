// Ambient bokeh motion — an out-of-focus night ride.
// Colour: morph from the previous page's palette (placed before first paint by
//   theme-init.js) to this page's own scheme — a long, smooth transition.
// Motion: soft bokeh discs that float. Each carries a calm CSS drift
//   (compositor). On arrival / colour shift it gets a fresh translational
//   surge — a random drift offset and focus-breathe that sheds energy under
//   heavy damping (expo-out) back into the float. No spinning: bokeh just
//   drifts. The surge is additive WAAPI (transform only) and randomised, so
//   every page gets a new trajectory, never a canned replay. No per-frame JS.
(() => {
  const reduceMotion = window.matchMedia("(prefers-reduced-motion: reduce)");
  const root = document.documentElement;
  const orbs = [...document.querySelectorAll(".fm-ambient__orb")];
  if (!orbs.length) return;

  // --- Colour morph from the previous page -------------------------------
  let target = root.dataset.ambientTarget || root.dataset.ambient;
  try { sessionStorage.removeItem("fm-ambient-from"); } catch { /* storage unavailable */ }
  if (target && root.dataset.ambient !== target) {
    // Previous palette is the first-paint style; switching to our own on the
    // next frame starts the (700ms) CSS colour transition from it.
    requestAnimationFrame(() => { root.dataset.ambient = target; });
  }

  const rand = (min, max) => min + Math.random() * (max - min);
  const sign = () => (Math.random() < 0.5 ? -1 : 1);

  // --- Fresh horizon drift surge ------------------------------------------
  // Wide, low-amplitude horizontal settle with heavy damping so each arrival
  // feels like headlights / tail-lights easing across wet glass — never frantic.
  const impulse = (orb, i) => {
    const dx = rand(2, 3.75) * sign();
    const dy = rand(0.75, 1.5) * sign();
    const scale = rand(0.95, 1.07);
    orb.animate([
      { transform: `translate3d(${dx}vw, ${dy}vh, 0) scale(${scale})` },
      { transform: "translate3d(0, 0, 0) scale(1)" },
    ], {
      duration: rand(1700, 2200),
      delay: i * rand(40, 110),
      easing: "cubic-bezier(0.16, 1, 0.3, 1)",
      composite: "add",
      fill: "none",
    });
  };

  const settle = () => {
    if (reduceMotion.matches || document.hidden) return;
    orbs.forEach(impulse);
  };

  requestAnimationFrame(settle);
  // bfcache: hold this page's palette and throw a fresh surge.
  window.addEventListener("pageshow", (event) => {
    if (!event.persisted) return;
    if (target) root.dataset.ambient = target;
    settle();
  });
  // SPA page swap: morph seamlessly to the next palette and throw a fresh surge
  // without interrupting the continuous CSS orb drift.
  const transition = (nextAmbient) => {
    if (!nextAmbient) return;
    target = nextAmbient;
    root.dataset.ambientTarget = nextAmbient;
    root.dataset.ambient = nextAmbient;
    settle();
  };

  window.FmAmbient = { transition };
})();