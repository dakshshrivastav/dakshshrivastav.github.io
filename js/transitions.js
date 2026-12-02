// Metro turnstile page transitions for internal navigation.
// Sibling modules: contact-form.js (contact form), theme-control.js (theme).
(() => {
  const reduceMotion = window.matchMedia("(prefers-reduced-motion: reduce)");
  const page = document.querySelector(".home");
  if (!page) return;

  const root = document.documentElement;
  const ownAmbient = root.dataset.ambient || "home";
  // Map a destination pathname to its night-drive palette so the background
  // morphs toward the next page's colours during the turnstile exit.
  const ambientFor = (pathname) => {
    if (/(^|\/)blog(\/|\.html|$)/.test(pathname)) return "writing";
    const name = (pathname.split("/").pop() || "").replace(/\.html$/, "");
    return { design: "design", software: "software", hardware: "hardware" }[name] || "home";
  };

  let leaving = false;

  const leave = (href) => {
    if (leaving) return;
    if (reduceMotion.matches) {
      window.location.href = href;
      return;
    }
    leaving = true;
    page.classList.add("is-leaving");
    // Retarget the ambient palette to the destination. The registered orb
    // colours transition over the same 280ms as the turnstile, landing on the
    // next page's palette so the colour change reads as one continuous move.
    try {
      root.dataset.ambient = ambientFor(new URL(href, window.location.href).pathname);
    } catch { /* keep the current palette if the URL is unexpected */ }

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
