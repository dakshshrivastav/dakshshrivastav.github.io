// Modular theme control component.
// Mounts a minimalist single-button System → Light → Dark switcher into any
// [data-fm-theme-host]. Persists to localStorage, follows the OS on System,
// crossfades via View Transitions, and keeps the theme-color meta in sync.
// Exposes window.FmTheme { set, get, mount }.
(() => {
  const ORDER = ["system", "light", "dark"];
  const LABELS = { system: "System", light: "Light", dark: "Dark" };
  const ICONS = {
    system: '<svg viewBox="0 0 16 16" aria-hidden="true"><circle cx="8" cy="8" r="5.5" fill="none" stroke="currentColor" stroke-width="1.3"/><path d="M8 2.5a5.5 5.5 0 0 1 0 11z" fill="currentColor"/></svg>',
    light: '<svg viewBox="0 0 16 16" aria-hidden="true"><circle cx="8" cy="8" r="3" fill="none" stroke="currentColor" stroke-width="1.3"/><path d="M8 1.5v1.6M8 12.9v1.6M1.5 8h1.6M12.9 8h1.6M3.4 3.4l1.1 1.1M11.5 11.5l1.1 1.1M12.6 3.4l-1.1 1.1M4.5 11.5l-1.1 1.1" stroke="currentColor" stroke-width="1.3" stroke-linecap="square"/></svg>',
    dark: '<svg viewBox="0 0 16 16" aria-hidden="true"><path d="M12.6 10.2A5.2 5.2 0 0 1 5.8 3.4a5.4 5.4 0 1 0 6.8 6.8Z" fill="none" stroke="currentColor" stroke-width="1.3" stroke-linejoin="round"/></svg>',
  };

  const root = document.documentElement;
  const prefersDark = window.matchMedia("(prefers-color-scheme: dark)");
  const reduceMotion = window.matchMedia("(prefers-reduced-motion: reduce)");
  const meta = document.querySelector('meta[name="theme-color"]');
  let mountedHost = null;

  const syncButton = (btn, theme) => {
    const valid = ORDER.includes(theme) ? theme : "system";
    const next = ORDER[(ORDER.indexOf(valid) + 1) % ORDER.length];
    const prefix = btn.dataset.fmThemePrefix || "";
    btn.dataset.mode = valid;
    btn.setAttribute("aria-label", `Colour theme: ${LABELS[valid]}. Switch to ${LABELS[next]}.`);
    btn.title = `Theme: ${LABELS[valid]} (click for ${LABELS[next]})`;
    const iconEl = btn.querySelector("[data-fm-theme-icon]");
    const labelEl = btn.querySelector("[data-fm-theme-label]");
    if (iconEl) iconEl.innerHTML = ICONS[valid];
    if (labelEl) labelEl.textContent = prefix ? `${prefix}${LABELS[valid]}` : LABELS[valid];
  };

  const syncButtons = (theme = root.dataset.theme || "system") => {
    document.querySelectorAll("[data-fm-theme-toggle]").forEach((btn) => syncButton(btn, theme));
  };

  const apply = (theme) => {
    const valid = ORDER.includes(theme) ? theme : "system";
    root.dataset.theme = valid;
    syncButtons(valid);
    if (meta) meta.content = valid === "dark" || (valid === "system" && prefersDark.matches) ? "#0a0a0c" : "#f7f7f8";
  };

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

  const cycle = () => {
    const cur = ORDER.includes(root.dataset.theme) ? root.dataset.theme : "system";
    const next = ORDER[(ORDER.indexOf(cur) + 1) % ORDER.length];
    sync(next);
  };

  const mount = () => {
    const host = document.querySelector("[data-fm-theme-host]");
    if (!host) {
      mountedHost = null;
      syncButtons(root.dataset.theme || "system");
      return;
    }
    if (host === mountedHost && host.isConnected) {
      syncButtons(root.dataset.theme || "system");
      return;
    }
    mountedHost = host;
    host.innerHTML = `
      <button class="theme-toggle" type="button" data-fm-theme-toggle>
        <span class="theme-toggle__icon" data-fm-theme-icon aria-hidden="true"></span>
        <span class="theme-toggle__label" data-fm-theme-label></span>
      </button>
    `;
    apply(root.dataset.theme || "system");
  };

  document.addEventListener("click", (event) => {
    const btn = event.target.closest?.("[data-fm-theme-toggle]");
    if (!btn) return;
    cycle();
  });

  prefersDark.addEventListener?.("change", () => { if (root.dataset.theme === "system") transitionApply("system"); });
  mount();
  if (!mountedHost) apply(root.dataset.theme || "system");
  ready = true;

  window.FmTheme = {
    set: (theme) => { if (ORDER.includes(theme)) sync(theme); },
    get: () => root.dataset.theme || "system",
    cycle,
    syncButtons,
    mount,
  };
})();
