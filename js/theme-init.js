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
  if (meta) meta.content = theme === "dark" || (theme === "system" && prefersDark.matches) ? "#1a1a1a" : "#fafafa";
})();