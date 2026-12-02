// no backend yet LMAOOOO
// 1. App-launch contact form: reveal/hide with the Metro turnstile.
// 2. Theme switcher

(() => {
  const reduceMotion = window.matchMedia("(prefers-reduced-motion: reduce)");

  document.querySelectorAll("[data-fm-app-open]").forEach((trigger) => {
    const form = document.getElementById(trigger.dataset.fmAppOpen);
    if (!form) return;

    const status = form.querySelector("[data-fm-app-status]");
    const closeButtons = form.querySelectorAll("[data-fm-app-form-close]");

    const finishClose = () => {
      form.hidden = true;
      form.classList.remove("is-opening", "is-closing");
    };

    const openForm = () => {
      form.hidden = false;
      form.classList.remove("is-closing", "is-opening");
      // Reflow restarts the entrance cleanly when the form is opened again.
      void form.offsetWidth;
      form.classList.add("is-opening");
      trigger.setAttribute("aria-expanded", "true");
      if (status) {
        status.hidden = true;
        status.textContent = "";
        delete status.dataset.state;
      }
      const firstField = form.querySelector("input, select, textarea");
      firstField?.focus({ preventScroll: true });
    };

    const closeForm = () => {
      trigger.setAttribute("aria-expanded", "false");
      trigger.focus({ preventScroll: true });
      if (form.hidden) return;

      if (reduceMotion.matches) {
        finishClose();
        return;
      }

      form.classList.remove("is-opening");
      form.classList.add("is-closing");
      const onCloseEnd = (event) => {
        if (event.target !== form || event.animationName !== "fm-metro-app-close") return;
        form.removeEventListener("animationend", onCloseEnd);
        finishClose();
      };
      form.addEventListener("animationend", onCloseEnd);
    };

    trigger.addEventListener("click", openForm);
    closeButtons.forEach((button) => button.addEventListener("click", closeForm));

    // UI-only: validate and show a placeholder status. No network request.
    form.addEventListener("submit", (event) => {
      event.preventDefault();
      if (!form.reportValidity()) return;
      if (status) {
        status.textContent = "Preview only — the send handler isn’t connected yet.";
        status.dataset.state = "sending";
        status.hidden = false;
      }
    });

    reduceMotion.addEventListener?.("change", (event) => {
      if (event.matches && form.classList.contains("is-closing")) finishClose();
    });
  });
})();

(() => {
  const root = document.documentElement;
  const prefersDark = window.matchMedia("(prefers-color-scheme: dark)");
  const controls = [...document.querySelectorAll('input[name="fm-theme"]')];
  const saved = (() => { try { return localStorage.getItem("fm-theme"); } catch { return null; } })();
  const initial = ["system", "light", "dark"].includes(saved) ? saved : "system";

  const sync = (theme) => {
    root.dataset.theme = theme;
    const radio = document.getElementById(`fm-theme-${theme}`);
    if (radio) radio.checked = true;
    const meta = document.querySelector('meta[name="theme-color"]');
    if (meta) meta.content = theme === "dark" || (theme === "system" && prefersDark.matches) ? "#1a1a1a" : "#fafafa";
    try { localStorage.setItem("fm-theme", theme); } catch { /* Storage may be unavailable. */ }
  };

  controls.forEach((control) => control.addEventListener("change", () => sync(control.id.replace("fm-theme-", ""))));
  prefersDark.addEventListener?.("change", () => { if (root.dataset.theme === "system") sync("system"); });
  sync(initial);
})();

// 3. Metro turnstile page transitions for internal navigation.
(() => {
  const reduceMotion = window.matchMedia("(prefers-reduced-motion: reduce)");
  const page = document.querySelector(".home");
  if (!page) return;

  let leaving = false;

  const leave = (href) => {
    if (leaving) return;
    if (reduceMotion.matches) {
      window.location.href = href;
      return;
    }
    leaving = true;
    page.classList.add("is-leaving");

    let done = false;
    const finish = () => {
      if (done) return;
      done = true;
      page.removeEventListener("animationend", onEnd);
      window.location.href = href;
    };
    const onEnd = (event) => {
      if (event.target === page && event.animationName === "fm-page-out") finish();
    };
    page.addEventListener("animationend", onEnd);
    window.setTimeout(finish, 420); // safety net if animationend never fires
  };

  document.addEventListener("click", (event) => {
    if (event.defaultPrevented || event.button !== 0 ||
        event.metaKey || event.ctrlKey || event.shiftKey || event.altKey) return;
    const link = event.target.closest("a.fm-tile, a.fm-back");
    if (!link || link.target === "_blank" || link.hasAttribute("download")) return;

    let url;
    try {
      url = new URL(link.href, window.location.href);
    } catch {
      return;
    }
    if (url.origin !== window.location.origin) return; // external (e.g. GitHub) navigates normally
    if (url.pathname === window.location.pathname && url.hash) return; // in-page anchor

    event.preventDefault();
    leave(url.href);
  });

  // Clear the exit state and replay the entrance when restored from the bfcache.
  window.addEventListener("pageshow", (event) => {
    page.classList.remove("is-leaving");
    leaving = false;
    if (event.persisted && !reduceMotion.matches) {
      page.style.animation = "none";
      void page.offsetWidth;
      page.style.animation = "";
    }
  });
})();
