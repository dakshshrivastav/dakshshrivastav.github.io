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

  const root = document.documentElement;
  const prefersDark = window.matchMedia("(prefers-color-scheme: dark)");
  const reduceMotion = window.matchMedia("(prefers-reduced-motion: reduce)");
  const meta = document.querySelector('meta[name="theme-color"]');
  let mountedHost = null;

  const apply = (theme) => {
    root.dataset.theme = theme;
    const radio = mountedHost?.querySelector(`#fm-theme-${theme}`);
    if (radio) radio.checked = true;
    if (meta) meta.content = theme === "dark" || (theme === "system" && prefersDark.matches) ? "#13141a" : "#f1f2f4";
  };

  // Crossfade the whole page between schemes via View Transitions (compositor
  // opacity), so the flip glides instead of snapping every light-dark() colour
  // at once. Instant on the first resolve, where unsupported, or reduced motion.
  let ready = false;
  const transitionApply = (theme) => {
    if (ready && document.startViewTransition && !reduceMotion.matches) {
      document.startViewTransition(() => apply(theme));
    } else {
      apply(theme);
    }
  };
  const sync = (theme) => {
    try { localStorage.setItem("fm-theme", theme); } catch { /* Storage may be unavailable. */ }
    transitionApply(theme);
  };

  const mount = () => {
    const host = document.querySelector("[data-fm-theme-host]");
    if (!host) { mountedHost = null; return; }
    if (host === mountedHost && host.isConnected) return;
    mountedHost = host;
    host.innerHTML = TEMPLATE;
    host.querySelectorAll('input[name="fm-theme"]').forEach((control) => {
      control.addEventListener("change", () => sync(control.id.replace("fm-theme-", "")));
    });
    apply(root.dataset.theme || "system");
  };

  prefersDark.addEventListener?.("change", () => { if (root.dataset.theme === "system") transitionApply("system"); });
  mount();
  if (!mountedHost) apply(root.dataset.theme || "system");
  ready = true;

  window.FmTheme = {
    set: (theme) => { if (["system", "light", "dark"].includes(theme)) sync(theme); },
    get: () => root.dataset.theme || "system",
    mount,
  };
})();