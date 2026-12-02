// Modular theme control component.
// Mounts the System/Light/Dark switcher into any [data-fm-theme-host].
// Persists to localStorage, follows the OS on System, and keeps the
// theme-color meta in sync. Exposes window.FmTheme { set, get }.

(() => {
  const TEMPLATE = `
    <div class="theme-control" role="radiogroup" aria-label="Colour theme">
      <label><input type="radio" name="fm-theme" id="fm-theme-system" checked><span>System</span></label>
      <label><input type="radio" name="fm-theme" id="fm-theme-light"><span>Light</span></label>
      <label><input type="radio" name="fm-theme" id="fm-theme-dark"><span>Dark</span></label>
    </div>
  `;

  const host = document.querySelector("[data-fm-theme-host]");
  if (!host) return;
  host.insertAdjacentHTML("beforeend", TEMPLATE);

  const root = document.documentElement;
  const prefersDark = window.matchMedia("(prefers-color-scheme: dark)");
  const controls = [...host.querySelectorAll('input[name="fm-theme"]')];
  // theme-init.js already resolved and validated the saved theme before
  // first paint; read its result instead of touching storage again.
  const initial = root.dataset.theme || "system";

  const sync = (theme) => {
    root.dataset.theme = theme;
    const radio = host.querySelector(`#fm-theme-${theme}`);
    if (radio) radio.checked = true;
    const meta = document.querySelector('meta[name="theme-color"]');
    if (meta) meta.content = theme === "dark" || (theme === "system" && prefersDark.matches) ? "#1a1a1a" : "#fafafa";
    try { localStorage.setItem("fm-theme", theme); } catch { /* Storage may be unavailable. */ }
  };

  controls.forEach((control) => control.addEventListener("change", () => sync(control.id.replace("fm-theme-", ""))));
  prefersDark.addEventListener?.("change", () => { if (root.dataset.theme === "system") sync("system"); });
  sync(initial);

  window.FmTheme = {
    set: (theme) => { if (["system", "light", "dark"].includes(theme)) sync(theme); },
    get: () => root.dataset.theme || "system",
  };
})();