// Shared coordinator + shell for the "app cards" (contact form, résumé
// picker, résumé viewer). Cards belong to an area — the right-hand column
// (default) or the left one (the résumé viewer). Only one card occupies an
// area at a time; areas coordinate independently, so the picker can stay open
// on the right while the viewer reads on the left. While a card is open, the
// regions it covers (marked data-fm-card-obscure="<area>") are made inert so
// focus and screen readers skip what is hidden behind it, and recede
// (is-receded) so the open card reads as the layer above.
//
// create() wires the shared Metro turnstile choreography — entrance reflow,
// exit animationend, reduced-motion instant close, focus return and
// aria-expanded on the trigger, and cross-card coordination — so each card
// component only supplies its markup, its close/focus selectors and any
// per-open work. Loaded on every page that mounts a card.
(() => {
  window.FmEl ||= (tag, cls, text) => {
    const node = document.createElement(tag);
    if (cls) node.className = cls;
    if (text != null) node.textContent = text;
    return node;
  };
  const open = new Map(); // id -> { area, close } (insertion order = recency)
  const visibleIds = new Set(); // tracks cards visibly open until finishClose/forceClose
  const reduceMotion = window.matchMedia("(prefers-reduced-motion: reduce)");
  const inline = window.matchMedia("(max-width: 1023.98px)");
  const rootStyle = document.documentElement.style;
  const scriptBase = (() => {
    try { return new URL("./", document.currentScript?.src || window.location.href).href; }
    catch { return ""; }
  })();
  const scriptLoads = new Map();
  const canPrefetch = () => {
    const conn = navigator.connection;
    return !(conn && (conn.saveData || /(^|-)2g$/.test(conn.effectiveType || "")));
  };
  const loadScript = (filename) => {
    if (!scriptBase) return Promise.resolve();
    const url = new URL(filename, scriptBase).href;
    let pending = scriptLoads.get(url);
    if (!pending) {
      pending = new Promise((resolve, reject) => {
        const s = document.createElement("script");
        s.src = url;
        s.async = false;
        s.onload = () => resolve();
        s.onerror = () => { scriptLoads.delete(url); reject(new Error(url)); };
        document.body.append(s);
      });
      scriptLoads.set(url, pending);
    }
    return pending;
  };
  const syncBodyClasses = () => {
    document.body.classList.toggle("fm-resume-backdrop", open.has("resume-view"));
    document.body.classList.toggle("fm-resume-picker-open", visibleIds.has("resume"));
    document.body.classList.toggle("fm-resume-view-open", visibleIds.has("resume-view"));
    document.body.classList.toggle("fm-sheet-open", inline.matches && visibleIds.size > 0);
  };
  inline.addEventListener?.("change", syncBodyClasses);

  const clearAreaBounds = () => {
    rootStyle.removeProperty("--fm-card-top");
    rootStyle.removeProperty("--fm-card-right");
    rootStyle.removeProperty("--fm-card-width");
    rootStyle.removeProperty("--fm-card-height");
    rootStyle.removeProperty("--fm-picker-wide-width");
    rootStyle.removeProperty("--fm-left-left");
  };

  // Measure the exact union rect of displaced right-area elements inside
  // .fm-stage so #contact-form and #resume-picker match what they displace.
  // Also measures the wider work + activity + spokes span for #resume-picker
  // in list mode before a specific résumé is opened on the left.
  const syncAreaBounds = () => {
    if (inline.matches) { clearAreaBounds(); return; }
    const stage = document.querySelector(".fm-stage");
    if (!stage) { clearAreaBounds(); return; }
    const rightNodes = [...stage.querySelectorAll('[data-fm-card-obscure="right"]')]
      .filter((n) => !n.hidden && n.offsetParent !== null);
    if (!rightNodes.length) { clearAreaBounds(); return; }
    let left = Infinity, top = Infinity, right = -Infinity, bottom = -Infinity;
    for (const n of rightNodes) {
      const r = n.getBoundingClientRect();
      if (!r.width || !r.height) continue;
      if (r.left < left) left = r.left;
      if (r.top < top) top = r.top;
      if (r.right > right) right = r.right;
      if (r.bottom > bottom) bottom = r.bottom;
    }
    if (!Number.isFinite(left) || right <= left || bottom <= top) { clearAreaBounds(); return; }
    const padY = 16;
    const clampedTop = Math.max(padY, Math.round(top));
    const clampedHeight = Math.min(Math.round(bottom - top), window.innerHeight - clampedTop - padY);
    const clampedRight = Math.max(16, Math.round(window.innerWidth - right));
    const clampedWidth = Math.min(Math.round(right - left), window.innerWidth - clampedRight - 24);
    rootStyle.setProperty("--fm-card-top", `${clampedTop}px`);
    rootStyle.setProperty("--fm-card-right", `${clampedRight}px`);
    rootStyle.setProperty("--fm-card-height", `${clampedHeight}px`);
    // On full-width gallery stages (.fm-stage--folio), cap #contact-form at a
    // generous ~72% of the displaced span so the recessed gallery stays visible
    // at the left edge while the contact panel fills most of the canvas.
    const isFolio = stage.classList.contains("fm-stage--folio");
    if (isFolio && clampedWidth >= 600) {
      const folioCardWidth = Math.min(Math.round(clampedWidth * 0.72), 1180);
      rootStyle.setProperty("--fm-card-width", `${folioCardWidth}px`);
    } else if (clampedWidth >= 420) {
      rootStyle.setProperty("--fm-card-width", `${clampedWidth}px`);
    } else {
      rootStyle.removeProperty("--fm-card-width");
    }
    const workNode = stage.querySelector(".fm-stage__work");
    if (workNode) {
      const wr = workNode.getBoundingClientRect();
      if (wr.width && wr.left < left) {
        const wideWidth = Math.min(Math.round(right - wr.left), window.innerWidth - clampedRight - 24);
        rootStyle.setProperty("--fm-picker-wide-width", `${wideWidth}px`);
      }
    }
    const leftAnchor = stage.querySelector(".fm-stage__about, .fm-stage__main");
    if (leftAnchor) {
      rootStyle.setProperty("--fm-left-left", `${Math.max(24, Math.round(leftAnchor.getBoundingClientRect().left))}px`);
    }
  };
  window.addEventListener("resize", () => {
    if (open.size > 0) requestAnimationFrame(() => { if (open.size > 0) syncAreaBounds(); });
  }, { passive: true });

  const syncInert = () => {
    const areas = new Set([...open.values()].map((entry) => entry.area));
    // Inline, a left card sits in the same flow as the dashboard stack, so it
    // recedes it too (the established inline convention).
    if (areas.has("left") && inline.matches) areas.add("right");
    // When #resume-picker is open in wide list mode on desktop (no left paper
    // open yet), it also covers the work column; recede work alongside right.
    const wideResume = !inline.matches && open.has("resume") && !open.has("resume-view");
    document.querySelectorAll("[data-fm-card-obscure]").forEach((node) => {
      const area = node.getAttribute("data-fm-card-obscure");
      const coveredByWide = wideResume && node.classList.contains("fm-stage__work");
      const on = areas.has(area) || coveredByWide;
      node.inert = on;
      // The left column goes inert behind the paper but never sinks: the
      // sheet slides over it (owner override in docs/animations.md).
      node.classList.toggle("is-receded", (on && area !== "left") || coveredByWide);
    });
  };

  document.addEventListener("keydown", (event) => {
    if (event.key !== "Escape" || event.defaultPrevented || open.size === 0) return;
    const top = [...open.values()].at(-1);
    if (top) {
      event.preventDefault();
      top.close();
    }
  });

  const reset = () => {
    for (const entry of [...open.values()]) entry.forceClose?.();
    open.clear();
    visibleIds.clear();
    document.body.style.overflowAnchor = "";
    clearAreaBounds();
    syncBodyClasses();
    syncInert();
  };

  const create = ({ id, node, closeSelector, focusSelector, onOpen, onClose, inlineAnchor, area = "right", closeAnimation = "fm-metro-app-close" }) => {
    let activeTrigger = null;
    let flipGen = 0;
    let cancelPendingClose = null;
    // The card's resting slot (its mount host). While open below the split
    // layout, a card with an inlineAnchor is placed right after that anchor
    // instead — its host may sit far from the trigger in the inline flow (the
    // résumé host is after the whole dashboard). Closing restores the slot.
    const slot = { parent: node.parentNode, next: node.nextSibling };
    const isFixedSheet = () => Boolean(
      inline.matches && (node.closest(".fm-stage") || node.id === "resume-view"),
    );
    const place = () => {
      if (isFixedSheet()) {
        if (slot.parent?.isConnected && (node.parentNode !== slot.parent || node.nextSibling !== slot.next)) {
          slot.parent.insertBefore(node, slot.next);
        }
        return;
      }
      const anchor = open.has(id) && inline.matches ? inlineAnchor?.(activeTrigger) : null;
      if (anchor && anchor.parentNode) {
        if (node.parentNode !== anchor.parentNode || node.previousSibling !== anchor) anchor.after(node);
      } else if (slot.parent?.isConnected && (node.parentNode !== slot.parent || node.nextSibling !== slot.next)) {
        slot.parent.insertBefore(node, slot.next);
      }
    };
    const onInlineChange = () => {
      syncInert();
      if (!open.has(id)) return;
      place();
      // Crossing into the inline flow while open can leave the card off-screen.
      if (inline.matches && !isFixedSheet()) node.scrollIntoView({ block: "nearest" });
    };
    inline.addEventListener?.("change", onInlineChange);
    const setExpanded = (value) => {
      if (activeTrigger?.hasAttribute("aria-expanded")) activeTrigger.setAttribute("aria-expanded", value);
    };
    const forceClose = () => {
      cancelPendingClose?.();
      cancelPendingClose = null;
      open.delete(id);
      visibleIds.delete(id);
      setExpanded("false");
      node.hidden = true;
      node.classList.remove("is-opening", "is-closing");
      syncBodyClasses();
      place();
      onClose?.();
    };
    const finishClose = () => {
      cancelPendingClose?.();
      cancelPendingClose = null;
      const collapse = () => {
        visibleIds.delete(id);
        node.hidden = true;
        node.classList.remove("is-opening", "is-closing");
        syncBodyClasses();
        place();
        onClose?.();
      };
      // Inline close: hiding the card collapses its box in one frame, jerking
      // everything below upward. FLIP the movers (transform only, compositor):
      // pin them at their old position, then glide to the new layout on the
      // floaty token. Panels compose with their mid-flight recede transform
      // and keep their CSS transition, so the recovery rides the depth wave.
      if (!inline.matches || isFixedSheet() || reduceMotion.matches) { collapse(); return; }
      // Scroll anchoring would compensate the collapse on its own and fight
      // the FLIP; the glide is the only recovery mechanism for this window.
      document.body.style.overflowAnchor = "none";
      const movers = [];
      for (let el = node; el && el.parentElement !== document.body; el = el.parentElement) {
        for (let sib = el.nextElementSibling; sib; sib = sib.nextElementSibling) movers.push(sib);
      }
      const before = movers.map((m) => m.getBoundingClientRect().top);
      collapse();
      // Batch all post-collapse layout/style reads before writing inline styles.
      const pinned = [];
      movers.forEach((m, i) => {
        const d = before[i] - m.getBoundingClientRect().top;
        if (Math.abs(d) < 1) return;
        const style = getComputedStyle(m);
        pinned.push({
          node: m,
          d,
          mid: style.transform,
          hadTransformTransition: style.transitionProperty.includes("transform"),
        });
      });
      if (pinned.length === 0) { document.body.style.overflowAnchor = ""; return; }
      pinned.forEach(({ node: m, d, mid }) => {
        m.style.transition = "none";
        m.style.transform = `translateY(${d}px)` + (mid !== "none" ? ` ${mid}` : "");
      });
      void document.body.offsetWidth;
      const gen = ++flipGen;
      pinned.forEach(({ node: m, hadTransformTransition }) => {
        // Movers with a CSS transform transition (panels, receding left-column
        // blocks) keep it, so the recovery rides their wave; the rest glide inline.
        m.style.transition = hadTransformTransition ? "" : "transform 420ms var(--ease-in-out)";
        m.style.transform = "";
      });
      const clean = (m) => { m.style.transition = ""; m.style.transform = ""; };
      const cleanups = pinned.map(({ node: m }) => {
        const done = (e) => {
          if (e && e.propertyName !== "transform") return;
          m.removeEventListener("transitionend", done);
          if (gen === flipGen) clean(m);
        };
        m.addEventListener("transitionend", done);
        return () => { m.removeEventListener("transitionend", done); clean(m); };
      });
      window.setTimeout(() => {
        if (gen !== flipGen) return;
        cleanups.forEach((fn) => fn());
        document.body.style.overflowAnchor = "";
      }, 700);
    };

    const openCard = (trigger) => {
      cancelPendingClose?.();
      cancelPendingClose = null;
      const nextTrigger = trigger || null;
      if (activeTrigger && activeTrigger !== nextTrigger) setExpanded("false");
      activeTrigger = nextTrigger;
      // Snapshot the displaced region's exact geometry before receding it.
      if (![...open.values()].some((e) => e.area === "right")) syncAreaBounds();
      open.delete(id);
      open.set(id, { area, close: closeCard, forceClose });
      visibleIds.add(id);
      place();
      node.hidden = false;
      node.classList.remove("is-closing", "is-opening");
      // Reflow restarts the entrance cleanly when the card is opened again.
      void node.offsetWidth;
      node.classList.add("is-opening");
      // Ask any other open card in the SAME area to close before this one
      // takes it; other areas keep their card.
      document.dispatchEvent(new CustomEvent("fm-card-open", { detail: { id, area } }));
      syncBodyClasses();
      syncInert();
      setExpanded("true");
      onOpen?.();
      node.querySelector(focusSelector)?.focus({ preventScroll: true });
      // Below the split-layout breakpoint the card expands inline and can sit
      // off-screen; bring it into view. Fixed-area cards are always visible.
      // (scroll-behavior: smooth comes from the base CSS; the reduced-motion
      // block flattens it.)
      if (inline.matches && !isFixedSheet()) {
        node.scrollIntoView({ block: "nearest" });
      }
    };

    const closeCard = () => {
      if (node.hidden || node.classList.contains("is-closing")) {
        setExpanded("false");
        return;
      }
      open.delete(id);
      syncBodyClasses();
      syncInert();
      document.dispatchEvent(new CustomEvent("fm-card-close", { detail: { id, area } }));
      setExpanded("false");
      activeTrigger?.focus({ preventScroll: true });
      if (reduceMotion.matches) { finishClose(); return; }
      node.classList.remove("is-opening");
      node.classList.add("is-closing");
      const expectedClose = typeof closeAnimation === "function" ? closeAnimation() : closeAnimation;
      const onEnd = (event) => {
        if (event.target !== node || event.animationName !== expectedClose) return;
        finishClose();
      };
      const timer = window.setTimeout(finishClose, 600);
      cancelPendingClose = () => {
        node.removeEventListener("animationend", onEnd);
        window.clearTimeout(timer);
      };
      node.addEventListener("animationend", onEnd);
    };

    const onOtherOpen = (event) => {
      if (event.detail.area === area && event.detail.id !== id && !node.hidden) closeCard();
    };
    const onReduceChange = (event) => {
      if (event.matches && node.classList.contains("is-closing")) finishClose();
    };
    if (closeSelector) {
      node.querySelectorAll(closeSelector).forEach((button) => button.addEventListener("click", closeCard));
    }
    document.addEventListener("fm-card-open", onOtherOpen);
    reduceMotion.addEventListener?.("change", onReduceChange);

    const destroy = () => {
      forceClose();
      syncInert();
      inline.removeEventListener?.("change", onInlineChange);
      document.removeEventListener("fm-card-open", onOtherOpen);
      reduceMotion.removeEventListener?.("change", onReduceChange);
    };

    return { open: openCard, close: closeCard, destroy };
  };

  // Lazy stubs keep cold load light: modal scripts download only when hovered,
  // focused, or clicked, while SPA mount() calls stay strict no-ops until loaded.
  if (!window.FmContactForm?.__loaded) {
    window.FmContactForm = {
      __loaded: false,
      mount() {},
      close() {},
      open(trigger) {
        return loadScript("contact-form.js")
          .then(() => { if (window.FmContactForm?.__loaded) return window.FmContactForm.open(trigger); })
          .catch(() => {});
      },
      send(payload) {
        return loadScript("contact-form.js").then(() => window.FmContactForm.send(payload));
      },
    };
  }
  if (!window.FmResume?.__loaded) {
    window.FmResume = {
      __loaded: false,
      mount() {},
      close() {},
      open(trigger) {
        return loadScript("resume.js")
          .then(() => { if (window.FmResume?.__loaded) return window.FmResume.open(trigger); })
          .catch(() => {});
      },
    };
  }
  if (!window.FmResumeView?.__loaded) {
    window.FmResumeView = {
      __loaded: false,
      mount() {},
      close() {},
      fileFor: (slug) => `resumes/daksh-shrivastav-${slug}.html`,
      pdfFor: (slug) => `resumes/daksh-shrivastav-${slug}.pdf`,
      prefetch(slug) {
        if (!canPrefetch()) return;
        loadScript("resume-view.js")
          .then(() => { if (window.FmResumeView?.__loaded) window.FmResumeView.prefetch(slug); })
          .catch(() => {});
      },
      open(variant, trigger) {
        return loadScript("resume-view.js")
          .then(() => { if (window.FmResumeView?.__loaded) return window.FmResumeView.open(variant, trigger); })
          .catch(() => {});
      },
    };
  }

  const preloadForTarget = (target) => {
    if (!canPrefetch() || !target?.closest) return;
    if (!window.FmContactForm?.__loaded && target.closest('[data-fm-app-open="contact-form"], [data-fm-contact-link]')) {
      loadScript("contact-form.js").catch(() => {});
    }
    if (!window.FmResume?.__loaded && target.closest("[data-fm-resume-open]")) {
      loadScript("resume.js").catch(() => {});
    }
  };
  document.addEventListener("pointerover", (event) => preloadForTarget(event.target), { passive: true });
  document.addEventListener("focusin", (event) => preloadForTarget(event.target));
  document.addEventListener("click", (event) => {
    const target = event.target;
    if (!target?.closest) return;
    if (!window.FmContactForm?.__loaded) {
      const btn = target.closest('[data-fm-app-open="contact-form"]');
      if (btn) { window.FmContactForm.open(btn); return; }
      const link = target.closest("[data-fm-contact-link]");
      if (link) { event.preventDefault(); window.FmContactForm.open(link); return; }
    }
    if (!window.FmResume?.__loaded) {
      const resumeTrigger = target.closest("[data-fm-resume-open]");
      if (resumeTrigger) { event.preventDefault(); window.FmResume.open(resumeTrigger); }
    }
  });

  // Lightweight 1-node placeholder shells keep aria-controls targets present
  // on cold load and SPA swaps without downloading or hydrating modal scripts.
  const ensureShells = () => {
    const contactHost = document.querySelector("[data-fm-contact-host]");
    if (contactHost && !contactHost.querySelector("#contact-form")) {
      const form = document.createElement("form");
      form.className = "fm-app-form";
      form.id = "contact-form";
      form.action = "#";
      form.method = "post";
      form.hidden = true;
      contactHost.append(form);
    }
    const resumeHost = document.querySelector("[data-fm-resume-host]");
    if (resumeHost && !resumeHost.querySelector("#resume-picker")) {
      const picker = document.createElement("div");
      picker.className = "fm-app-form fm-resume";
      picker.id = "resume-picker";
      picker.hidden = true;
      resumeHost.append(picker);
    }
  };
  ensureShells();

  window.FmCards = { create, reset, loadScript, ensureShells };
})();