// Shared coordinator for the right-hand "app cards" (contact form, résumé
// picker). Only one card occupies the area at a time; while any card is open,
// the regions it covers (marked data-fm-card-obscure, e.g. the home dashboard)
// are made inert so focus and screen readers skip what is hidden behind it.
(() => {
  const open = new Set();
  const syncInert = () => {
    const any = open.size > 0;
    document.querySelectorAll("[data-fm-card-obscure]").forEach((node) => { node.inert = any; });
  };
  window.FmCards = {
    open(id) {
      // Ask any other open card to close before this one takes the area.
      document.dispatchEvent(new CustomEvent("fm-card-open", { detail: { id } }));
      open.add(id);
      syncInert();
    },
    close(id) {
      open.delete(id);
      syncInert();
    },
    isOpen: (id) => open.has(id),
  };
})();