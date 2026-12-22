// Expandable Windows Photos-style immersive gallery for personal.html.
// Clicking the toggle or any photo tile pushes sibling columns off-stage to the
// right and FLIP-expands the photography contact sheet across the full canvas.
(() => {
  const EASE_OUT = "cubic-bezier(0.1, 0.9, 0.2, 1)";
  const reduceMotion = window.matchMedia("(prefers-reduced-motion: reduce)");
  const desktopStage = window.matchMedia("(min-width: 1024px)");

  let mountedStage = null;
  let cleanup = null;
  let closeGalleryFn = null;

  const unmount = () => {
    cleanup?.();
    cleanup = null;
    closeGalleryFn = null;
    mountedStage = null;
  };

  const mount = () => {
    const stage = document.querySelector(".fm-stage--personal");
    if (stage && stage === mountedStage && stage.isConnected) return;
    unmount();
    if (!stage) return;

    mountedStage = stage;
    const toggle = stage.querySelector("[data-fm-gallery-toggle]");
    const cards = [...stage.querySelectorAll("[data-fm-photo-card]")];
    const aside = stage.querySelector(".fm-personal-aside");
    const spokes = stage.querySelector(".fm-spokes");
    if (!toggle || !cards.length) return;

    window.FmReveal?.attachAll?.(".fm-photo-frame", stage, { surface: true });

    let isOpen = false;
    const setOpen = (next, { focusToggle = false } = {}) => {
      if (next === isOpen) return;
      isOpen = next;

      // Capture first rects of currently visible cards before layout swap.
      const firstRects = new Map();
      if (!reduceMotion.matches) {
        cards.forEach((card) => {
          const rect = card.getBoundingClientRect();
          if (rect.width > 0 && rect.height > 0) firstRects.set(card, rect);
        });
      }

      stage.classList.toggle("is-gallery-open", isOpen);
      toggle.setAttribute("aria-expanded", String(isOpen));
      toggle.textContent = isOpen ? "← Back to personal" : "Expand gallery →";
      if (aside) aside.inert = isOpen;
      if (spokes) spokes.inert = isOpen && desktopStage.matches;

      if (!reduceMotion.matches) {
        // Batch all post-swap layout reads before cancelling/starting animations.
        const lastRects = cards.map((card) => ({ card, last: card.getBoundingClientRect() }));
        let extraIndex = 0;
        lastRects.forEach(({ card, last }) => {
          if (last.width <= 0 || last.height <= 0) return;
          const first = firstRects.get(card);
          card.getAnimations().forEach((a) => a.cancel());
          if (first) {
            const dx = first.left - last.left;
            const dy = first.top - last.top;
            const sx = first.width / last.width;
            const sy = first.height / last.height;
            if (Math.abs(dx) > 0.5 || Math.abs(dy) > 0.5 || Math.abs(sx - 1) > 0.01 || Math.abs(sy - 1) > 0.01) {
              card.animate(
                [
                  { transformOrigin: "top left", transform: `translate3d(${dx}px, ${dy}px, 0) scale(${sx}, ${sy})` },
                  { transformOrigin: "top left", transform: "none" },
                ],
                { duration: 420, easing: EASE_OUT },
              );
            }
          } else if (isOpen) {
            card.animate(
              [
                { opacity: 0, transform: "translate3d(48px, 0, 0)" },
                { opacity: 1, transform: "none" },
              ],
              { duration: 380, delay: 70 + extraIndex * 50, easing: EASE_OUT, fill: "backwards" },
            );
            extraIndex += 1;
          }
        });
      }

      if (focusToggle) toggle.focus({ preventScroll: true });
      window.FmTransitions?.syncBack?.();
    };

    closeGalleryFn = () => setOpen(false);

    const onToggle = () => setOpen(!isOpen);
    const onCardClick = () => {
      if (!isOpen) setOpen(true);
    };
    const onKeyDown = (event) => {
      if (event.key === "Escape" && isOpen) {
        event.preventDefault();
        setOpen(false, { focusToggle: true });
      }
    };
    const onCardOpen = () => {
      if (isOpen) setOpen(false);
    };
    const onDesktopChange = () => {
      if (spokes) spokes.inert = isOpen && desktopStage.matches;
    };

    toggle.addEventListener("click", onToggle);
    cards.forEach((card) => card.addEventListener("click", onCardClick));
    document.addEventListener("keydown", onKeyDown);
    document.addEventListener("fm-card-open", onCardOpen);
    desktopStage.addEventListener?.("change", onDesktopChange);

    cleanup = () => {
      toggle.removeEventListener("click", onToggle);
      cards.forEach((card) => card.removeEventListener("click", onCardClick));
      document.removeEventListener("keydown", onKeyDown);
      document.removeEventListener("fm-card-open", onCardOpen);
      desktopStage.removeEventListener?.("change", onDesktopChange);
    };
  };

  window.FmPersonal = { mount, unmount, close: () => closeGalleryFn?.() };
  mount();
})();
