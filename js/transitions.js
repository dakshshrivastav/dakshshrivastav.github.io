// Metro turnstile page transitions for internal navigation.
// Sibling modules: contact-form.js (contact form), theme-control.js (theme).
(() => {
  const reduceMotion = window.matchMedia("(prefers-reduced-motion: reduce)");
  const page = document.querySelector(".home");
  if (!page) return;

  const root = document.documentElement;
  // theme-init may have swapped data-ambient to the previous page's palette for
  // the arrival morph; ambientTarget holds this page's own scheme.
  const ownAmbient = root.dataset.ambientTarget || root.dataset.ambient || "home";

  let leaving = false;

  const leave = (href) => {
    if (leaving) return;
    if (reduceMotion.matches) {
      window.location.href = href;
      return;
    }
    leaving = true;
    page.classList.add("is-leaving");
    // Hand this page's palette to the next one. It morphs from these colours to
    // its own on arrival — a longer, smoother transition than the turnstile.
    try { sessionStorage.setItem("fm-ambient-from", ownAmbient); } catch { /* storage unavailable */ }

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
    const link = event.target.closest("a[href]");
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
    root.dataset.ambient = ownAmbient;
    leaving = false;
    if (event.persisted && !reduceMotion.matches) {
      page.style.animation = "none";
      void page.offsetWidth;
      page.style.animation = "";
    }
  });
})();
