// Shared coordinator + shell for the right-hand "app cards" (contact form,
// résumé picker). Only one card occupies the area at a time; while any card is
// open, the regions it covers (marked data-fm-card-obscure, e.g. the home
// dashboard) are made inert so focus and screen readers skip what is hidden
// behind it, and recede (is-receded) so the open card reads as the layer above.
//
// create() wires the shared Metro turnstile choreography — entrance reflow,
// exit animationend, reduced-motion instant close, focus return and
// aria-expanded on the trigger, and cross-card coordination — so each card
// component only supplies its markup, its close/focus selectors and any
// per-open work. Loaded on every page that mounts a card.
(() => {
  const open = new Set();
  const reduceMotion = window.matchMedia("(prefers-reduced-motion: reduce)");

  const syncInert = () => {
    const any = open.size > 0;
    document.querySelectorAll("[data-fm-card-obscure]").forEach((node) => {
      node.inert = any;
      node.classList.toggle("is-receded", any);
    });
  };

  const create = ({ id, node, closeSelector, focusSelector, onOpen }) => {
    let activeTrigger = null;
    const setExpanded = (value) => {
      if (activeTrigger?.hasAttribute("aria-expanded")) activeTrigger.setAttribute("aria-expanded", value);
    };
    const finishClose = () => {
      node.hidden = true;
      node.classList.remove("is-opening", "is-closing");
    };

    const openCard = (trigger) => {
      activeTrigger = trigger || null;
      node.hidden = false;
      node.classList.remove("is-closing", "is-opening");
      // Reflow restarts the entrance cleanly when the card is opened again.
      void node.offsetWidth;
      node.classList.add("is-opening");
      // Ask any other open card to close before this one takes the area.
      document.dispatchEvent(new CustomEvent("fm-card-open", { detail: { id } }));
      open.add(id);
      syncInert();
      setExpanded("true");
      onOpen?.();
      node.querySelector(focusSelector)?.focus({ preventScroll: true });
    };

    const closeCard = () => {
      setExpanded("false");
      activeTrigger?.focus({ preventScroll: true });
      if (node.hidden) return;
      open.delete(id);
      syncInert();
      if (reduceMotion.matches) { finishClose(); return; }
      node.classList.remove("is-opening");
      node.classList.add("is-closing");
      const onEnd = (event) => {
        if (event.target !== node || event.animationName !== "fm-metro-app-close") return;
        node.removeEventListener("animationend", onEnd);
        finishClose();
      };
      node.addEventListener("animationend", onEnd);
    };

    node.querySelectorAll(closeSelector).forEach((button) => button.addEventListener("click", closeCard));
    document.addEventListener("fm-card-open", (event) => {
      if (event.detail.id !== id && !node.hidden) closeCard();
    });
    reduceMotion.addEventListener?.("change", (event) => {
      if (event.matches && node.classList.contains("is-closing")) finishClose();
    });

    return { open: openCard, close: closeCard };
  };

  window.FmCards = { create };
})();