// Applies the saved theme before first paint to avoid a flash of the wrong
// theme. Loaded blocking in <head> (no defer/async) so it runs before the body
// renders. The interactive switcher in theme-control.js reads the data-theme
// value set here instead of re-reading storage.
(() => {
  let saved = null;
  try { saved = localStorage.getItem("fm-theme"); } catch { /* Storage may be unavailable. */ }
  const theme = ["system", "light", "dark"].includes(saved) ? saved : "system";
  document.documentElement.dataset.theme = theme;

  const prefersDark = window.matchMedia("(prefers-color-scheme: dark)");
  const meta = document.querySelector('meta[name="theme-color"]');
  if (meta) meta.content = theme === "dark" || (theme === "system" && prefersDark.matches) ? "#13141a" : "#f1f2f4";

  // Carry the previous page's ambient palette so the orbs morph from it on
  // arrival (a smooth, longer colour transition between pages). Set before the
  // body parses so the first paint shows the previous colours, not a flash.
  try {
    const own = document.documentElement.dataset.ambient;
    if (own) document.documentElement.dataset.ambientTarget = own;
    const from = sessionStorage.getItem("fm-ambient-from");
    if (from && own && from !== own) document.documentElement.dataset.ambient = from;
  } catch { /* storage unavailable */ }
})();