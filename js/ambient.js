// Ambient orb entrance settle.
// The drift is a CSS compositor animation (transform/opacity only). On page
// load it starts fast and eases down to its slow ambient pace by the time the
// page's panels finish dealing in (~1.1s). This only ramps playbackRate during
// that entrance window, then hands back to pure CSS — no per-frame JS after.
(() => {
  const reduceMotion = window.matchMedia("(prefers-reduced-motion: reduce)");
  const orbs = [...document.querySelectorAll(".fm-ambient__orb")];
  if (!orbs.length) return;

  const START_RATE = 7;   // fast deal-in movement (× the authored pace)
  const RAMP_MS = 1100;   // settled by the end of the panel wave
  let raf = 0;

  // Only the drift keyframes — never the colour transitions on the same nodes.
  const driftAnimations = () =>
    orbs.flatMap((orb) =>
      orb.getAnimations().filter((a) => a.animationName?.startsWith("fm-ambient")));

  const settle = () => {
    if (reduceMotion.matches) return;
    const anims = driftAnimations();
    if (!anims.length) { raf = requestAnimationFrame(settle); return; }
    cancelAnimationFrame(raf);
    const t0 = performance.now();
    const tick = (now) => {
      const p = Math.min(1, (now - t0) / RAMP_MS);
      const eased = 1 - (1 - p) * (1 - p);   // ease-out quad: gradual deceleration
      const rate = START_RATE + (1 - START_RATE) * eased;
      for (const a of anims) a.playbackRate = rate;
      if (p < 1) raf = requestAnimationFrame(tick);
      else for (const a of anims) a.playbackRate = 1;
    };
    raf = requestAnimationFrame(tick);
  };

  requestAnimationFrame(settle);
  // Replay the settle when restored from the bfcache.
  window.addEventListener("pageshow", (event) => { if (event.persisted) settle(); });
})();