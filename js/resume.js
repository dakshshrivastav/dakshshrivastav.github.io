// Résumé picker card.
// Opens in the right-hand area (coordinated by cards.js). On wide desktop
// stages, list mode spans across work + activity + spokes in a 2×2 grid of
// detailed role tiles; clicking a tile slides the HTML résumé in as pure paper
// on the LEFT area (js/resume-view.js) and FLIP-morphs the clicked tile into
// the right-hand detail workspace with Back/Close controls, Download / Open in
// new tab actions, and a compact "Contact me about this role" form.
(() => {
  const VARIANTS = [
    {
      slug: "fintech",
      role: "Fintech engineering",
      focus: "Payments, ledgers and risk systems",
      highlights: [
        "Data modelling for deterministic state, audit trails, and clean API contracts",
        "Systems-minded CS foundation focused on reliability, latency, and clear UX",
      ],
      tags: ["TypeScript", "APIs", "data modelling", "fintech"],
    },
    {
      slug: "software",
      role: "Software engineering",
      focus: "Full-stack products, CLI tooling and open source",
      highlights: [
        "End-to-end builds across web, desktop, and backend APIs (Python, TypeScript, Dart)",
        "Active open-source contributor with lean, zero-bloat engineering habits",
      ],
      tags: ["TypeScript", "Dart", "Shell", "APIs"],
    },
    {
      slug: "design",
      role: "Design engineering",
      focus: "UI systems, design tokens and interactive prototyping",
      highlights: [
        "Design-to-code craft: Metro-inspired typography, motion choreography, and accessible CSS",
        "Bridging visual systems, component architecture, and responsive web performance",
      ],
      tags: ["CSS", "design systems", "UI", "prototyping"],
    },
    {
      slug: "general",
      role: "General / all-round",
      focus: "Broad CS foundation, hardware & multidisciplinary builds",
      highlights: [
        "Cross-disciplinary projects spanning embedded hardware, robotics, and full-stack software",
        "Best starting point if the role spans product, systems, and hands-on prototyping",
      ],
      tags: ["CS fundamentals", "projects", "open source"],
    },
  ];

  const reduceMotion = window.matchMedia("(prefers-reduced-motion: reduce)");

  const TEMPLATE = `
      <span class="fm-resume__morph" data-fm-resume-morph aria-hidden="true" hidden></span>
      <div class="fm-app-form__head" data-fm-resume-head>
        <div>
          <h3 class="fm-app-form__title" id="resume-title">Choose a résumé</h3>
          <p class="fm-caption">Tailored to what you’re hiring for.</p>
        </div>
        <button class="fm-icon-btn" type="button" data-fm-resume-close aria-label="Close résumé picker">
          <svg viewBox="0 0 24 24" aria-hidden="true"><path d="m6 6 12 12M18 6 6 18"/></svg>
        </button>
      </div>
      <div class="fm-resume__list" data-fm-resume-list></div>
      <p class="fm-caption fm-resume__note" data-fm-resume-note>Not sure? Start with the general résumé.</p>

      <div class="fm-resume__detail" data-fm-resume-detail hidden>
        <div class="fm-resume__detail-bar">
          <button class="fm-back fm-resume__back" type="button" data-fm-resume-back>← All résumés</button>
          <button class="fm-icon-btn" type="button" data-fm-resume-close aria-label="Close résumé picker">
            <svg viewBox="0 0 24 24" aria-hidden="true"><path d="m6 6 12 12M18 6 6 18"/></svg>
          </button>
        </div>
        <div class="fm-resume__detail-head">
          <h3 class="fm-app-form__title" data-fm-resume-role></h3>
          <p class="fm-caption" data-fm-resume-focus></p>
          <div class="fm-resume__tags" data-fm-resume-tags></div>
        </div>
        <div class="fm-resume__detail-actions">
          <div class="fm-row fm-resume__actions" data-fm-resume-actions>
            <a class="fm-btn fm-btn--primary" href="resumes/daksh-shrivastav-general.pdf" data-fm-resume-download download>Download</a>
            <a class="fm-btn" href="resumes/daksh-shrivastav-general.pdf" data-fm-resume-tab target="_blank" rel="noopener">Open in new tab</a>
          </div>
          <p class="fm-note fm-resume__missing" data-fm-resume-missing hidden></p>
        </div>
        <form class="fm-resume__contact" data-fm-resume-contact action="#" method="post">
          <h4 class="fm-panel__title">Contact me about this role</h4>
          <div class="fm-resume__contact-fields">
            <label class="fm-field">
              <span class="fm-label">Name</span>
              <input class="fm-input" name="name" type="text" placeholder="Name" autocomplete="name" required maxlength="100">
            </label>
            <label class="fm-field">
              <span class="fm-label">How should I reach you? <span class="fm-muted">(optional)</span></span>
              <input class="fm-input" name="contact" type="text" placeholder="Email, LinkedIn, …" maxlength="200">
            </label>
            <label class="fm-field fm-resume__contact-wide">
              <span class="fm-label">Message</span>
              <textarea class="fm-textarea" name="message" placeholder="Message about this role" required maxlength="1500" rows="3"></textarea>
            </label>
          </div>
          <input class="fm-app-form__trap" type="text" name="website" tabindex="-1" autocomplete="off" aria-hidden="true">
          <div class="fm-row fm-resume__contact-actions">
            <button class="fm-btn fm-btn--primary" type="submit">Send</button>
          </div>
          <p class="fm-app-form__status" data-fm-resume-status role="status" aria-live="polite" hidden></p>
        </form>
      </div>
  `;
  const el = window.FmEl || ((tag, cls, text) => {
    const node = document.createElement(tag);
    if (cls) node.className = cls;
    if (text != null) node.textContent = text;
    return node;
  });
  const pdfCache = new Map();
  const pdfHrefFor = (slug) =>
    window.FmResumeView?.pdfFor
      ? window.FmResumeView.pdfFor(slug)
      : `resumes/daksh-shrivastav-${slug}.pdf`;

  const pdfState = (href) => {
    let pending = pdfCache.get(href);
    if (!pending) {
      pending = (async () => {
        try { return (await fetch(href, { method: "HEAD" })).ok ? "available" : "missing"; }
        catch { return "unknown"; }
      })();
      pdfCache.set(href, pending);
    }
    return pending;
  };

  let mountedHost = null;
  let cardNode = null;
  let hydrated = false;
  let picker = null;
  let activeVariant = null;
  let closingPicker = false;
  let collapseCurrent = null;
  let cancelMorph = null;

  const hydrate = () => {
    if (hydrated || !cardNode || !cardNode.isConnected) return;
    hydrated = true;
    cardNode.setAttribute("role", "dialog");
    cardNode.setAttribute("aria-labelledby", "resume-title");
    cardNode.innerHTML = TEMPLATE;
    const card = cardNode;
    const morph = card.querySelector("[data-fm-resume-morph]");
    const head = card.querySelector("[data-fm-resume-head]");
    const list = card.querySelector("[data-fm-resume-list]");
    const note = card.querySelector("[data-fm-resume-note]");
    const detail = card.querySelector("[data-fm-resume-detail]");
    const backBtn = detail.querySelector("[data-fm-resume-back]");
    const roleEl = detail.querySelector("[data-fm-resume-role]");
    const focusEl = detail.querySelector("[data-fm-resume-focus]");
    const tagsEl = detail.querySelector("[data-fm-resume-tags]");
    const actionsEl = detail.querySelector("[data-fm-resume-actions]");
    const dlEl = detail.querySelector("[data-fm-resume-download]");
    const tabEl = detail.querySelector("[data-fm-resume-tab]");
    const missingEl = detail.querySelector("[data-fm-resume-missing]");
    const contactForm = detail.querySelector("[data-fm-resume-contact]");
    const contactSubmit = contactForm.querySelector('[type="submit"]');
    const contactStatus = detail.querySelector("[data-fm-resume-status]");

    let activeTile = null;
    let morphGen = 0;
    let pdfSeq = 0;
    let contactSeq = 0;

    const showContactStatus = (state, text) => {
      contactStatus.dataset.state = state;
      contactStatus.textContent = text;
      contactStatus.hidden = false;
    };

    const resetContact = () => {
      contactSeq++;
      contactForm.reset();
      contactSubmit.disabled = false;
      contactStatus.hidden = true;
      contactStatus.textContent = "";
      delete contactStatus.dataset.state;
    };

    const applyAvailability = (state, href) => {
      const missing = state === "missing";
      actionsEl.hidden = missing;
      missingEl.hidden = !missing;
      if (missing) {
        missingEl.textContent = `Add ${href} to download or open this résumé as a PDF.`;
      } else {
        dlEl.href = href;
        dlEl.download = href.slice(href.lastIndexOf("/") + 1);
        tabEl.href = href;
      }
    };

    const paddingBox = (node) => {
      const r = node.getBoundingClientRect();
      return {
        left: r.left + node.clientLeft,
        top: r.top + node.clientTop,
        width: node.clientWidth,
        height: node.clientHeight,
      };
    };

    // FLIP a pure flat --tile surface instead of scaling the detail or tile
    // directly, so neither the detail content nor the button text/tags distort
    // and no scrollbars flash mid-transition.
    const runMorph = ({ fromRect, toRect, duration, easing, collapsing = false }) => {
      cancelMorph?.();
      cancelMorph = null;
      if (reduceMotion.matches || !fromRect || !toRect || !fromRect.width || !fromRect.height || !toRect.width || !toRect.height) return;
      const pad = paddingBox(card);
      const dx = fromRect.left - toRect.left;
      const dy = fromRect.top - toRect.top;
      const sx = fromRect.width / toRect.width;
      const sy = fromRect.height / toRect.height;
      const gen = ++morphGen;

      card.classList.add("is-morphing");
      morph.classList.toggle("is-collapsing", collapsing);
      morph.style.transition = "none";
      morph.style.left = `${toRect.left - pad.left}px`;
      morph.style.top = `${toRect.top - pad.top}px`;
      morph.style.width = `${toRect.width}px`;
      morph.style.height = `${toRect.height}px`;
      morph.style.opacity = "1";
      morph.style.transform = `translate3d(${dx}px, ${dy}px, 0) scale(${sx}, ${sy})`;
      morph.hidden = false;
      void morph.offsetWidth;

      if (collapsing) {
        const fadeDelay = Math.round(duration * 0.55);
        const fadeDur = duration - fadeDelay;
        morph.style.transition = `transform ${duration}ms ${easing}, opacity ${fadeDur}ms ${easing} ${fadeDelay}ms`;
        morph.style.opacity = "0";
      } else {
        morph.style.transition = `transform ${duration}ms ${easing}`;
      }
      morph.style.transform = "";

      const clean = () => {
        morph.removeEventListener("transitionend", onEnd);
        window.clearTimeout(timer);
        morph.hidden = true;
        morph.classList.remove("is-collapsing");
        morph.style.transition = "";
        morph.style.transform = "";
        morph.style.opacity = "";
        morph.style.left = "";
        morph.style.top = "";
        morph.style.width = "";
        morph.style.height = "";
        card.classList.remove("is-morphing");
        if (gen === morphGen) cancelMorph = null;
      };
      const onEnd = (e) => {
        if (e && (e.target !== morph || e.propertyName !== "transform")) return;
        clean();
      };
      const timer = window.setTimeout(clean, duration + 120);
      morph.addEventListener("transitionend", onEnd);
      cancelMorph = clean;
    };

    const expand = (variant, tile) => {
      cancelMorph?.();
      cancelMorph = null;
      const fromRect = tile.getBoundingClientRect();
      const pdfHref = pdfHrefFor(variant.slug);
      const checkGen = ++pdfSeq;

      activeVariant = variant;
      activeTile = tile;
      roleEl.textContent = variant.role;
      focusEl.textContent = variant.focus;
      const tagsFrag = document.createDocumentFragment();
      for (const t of variant.tags) tagsFrag.append(el("span", "fm-tag", t));
      tagsEl.replaceChildren(tagsFrag);
      applyAvailability("loading", pdfHref);
      resetContact();

      head.hidden = true;
      list.hidden = true;
      note.hidden = true;
      detail.hidden = false;
      detail.scrollTop = 0;
      card.classList.add("is-expanded");

      detail.classList.remove("is-detail-opening");
      if (!reduceMotion.matches) {
        runMorph({ fromRect, toRect: paddingBox(card), duration: 320, easing: "var(--ease-out)" });
        void detail.offsetWidth;
        detail.classList.add("is-detail-opening");
      }

      window.FmResumeView?.open(variant, tile);
      pdfState(pdfHref).then((state) => {
        if (checkGen !== pdfSeq || activeVariant !== variant) return;
        applyAvailability(state, pdfHref);
      });
      backBtn.focus({ preventScroll: true });
    };

    const collapse = ({ closePaper = true, animate = true, restoreFocus = true } = {}) => {
      if (!activeVariant) return;
      cancelMorph?.();
      cancelMorph = null;
      const fromRect = animate ? paddingBox(card) : null;
      const tile = activeTile;

      activeVariant = null;
      activeTile = null;
      detail.classList.remove("is-detail-opening");
      detail.hidden = true;
      head.hidden = false;
      list.hidden = false;
      note.hidden = false;
      card.classList.remove("is-expanded");
      resetContact();

      if (closePaper) window.FmResumeView?.close();
      if (restoreFocus) tile?.focus({ preventScroll: true });
      if (animate && tile) {
        runMorph({ fromRect, toRect: tile.getBoundingClientRect(), duration: 260, easing: "var(--ease-in-out)", collapsing: true });
      }
    };
    collapseCurrent = collapse;

    // Rich Metro role tiles: role, focus, concrete highlights, and tags.
    const listFrag = document.createDocumentFragment();
    VARIANTS.forEach((v) => {
      const item = el("button", "fm-tile fm-resume__item");
      item.type = "button";
      item.setAttribute("aria-controls", "resume-view");
      item.setAttribute("aria-expanded", "false");

      const top = el("span", "fm-resume__item-top");
      const titleGroup = el("span", "fm-resume__title-group");
      titleGroup.append(el("span", "fm-resume__role", v.role), el("span", "fm-caption fm-resume__focus", v.focus));
      const arrow = el("span", "fm-resume__arrow", "→");
      arrow.setAttribute("aria-hidden", "true");
      top.append(titleGroup, arrow);

      const bullets = el("ul", "fm-resume__highlights");
      for (const h of v.highlights || []) bullets.append(el("li", null, h));

      const tags = el("span", "fm-resume__tags");
      for (const t of v.tags) tags.append(el("span", "fm-tag", t));

      item.append(top, bullets, tags);
      const warm = () => {
        const conn = navigator.connection;
        if (conn && (conn.saveData || /(^|-)2g$/.test(conn.effectiveType || ""))) return;
        window.FmResumeView?.prefetch?.(v.slug);
        pdfState(pdfHrefFor(v.slug));
      };
      item.addEventListener("pointerenter", warm, { once: true, passive: true });
      item.addEventListener("focus", warm, { once: true });
      item.addEventListener("click", () => expand(v, item));
      listFrag.append(item);
    });
    list.append(listFrag);

    backBtn.addEventListener("click", () => collapse({ closePaper: true, animate: true, restoreFocus: true }));

    // Deliver role-specific enquiries via the shared contact relay.
    contactForm.addEventListener("submit", async (event) => {
      event.preventDefault();
      if (contactSubmit.disabled || !contactForm.reportValidity()) return;
      const raw = Object.fromEntries(new FormData(contactForm));
      if (!raw.name.trim() || !raw.message.trim()) {
        showContactStatus("error", "Enter your name and a message.");
        return;
      }
      if (!window.FmContactForm?.send) {
        showContactStatus("error", "Messaging isn’t available yet.");
        return;
      }
      const seq = ++contactSeq;
      const role = activeVariant ? activeVariant.role : "";
      contactSubmit.disabled = true;
      showContactStatus("sending", "Sending…");
      try {
        await window.FmContactForm.send({
          name: raw.name,
          contact: raw.contact || "",
          role,
          reason: "Hiring or working together",
          message: raw.message,
          website: raw.website || "",
        });
        if (seq !== contactSeq) return;
        contactForm.reset();
        showContactStatus("success", "Message sent. Thank you!");
      } catch (err) {
        if (seq !== contactSeq) return;
        showContactStatus("error", err?.message === "not-configured"
          ? "Messaging isn’t available yet."
          : "Couldn’t confirm delivery. Please try again.");
      } finally {
        if (seq === contactSeq) contactSubmit.disabled = false;
      }
    });

    picker = window.FmCards.create({
      id: "resume",
      node: card,
      closeSelector: "[data-fm-resume-close]",
      focusSelector: "[data-fm-resume-close]",
      onOpen: () => {
        closingPicker = false;
        window.FmCards?.loadScript?.("resume-view.js").catch(() => {});
      },
      onClose: () => {
        closingPicker = false;
        collapse({ closePaper: false, animate: false, restoreFocus: false });
      },
      inlineAnchor: (trigger) => (trigger || document.querySelector("[data-fm-resume-open]"))?.closest(".fm-intro, .fm-panel, .fm-section") || null,
    });
  };

  const mount = () => {
    const host = document.querySelector("[data-fm-resume-host]");
    if (host && host === mountedHost && host.isConnected) return;
    cancelMorph?.();
    cancelMorph = null;
    picker?.destroy?.();
    picker = null;
    cardNode = null;
    hydrated = false;
    activeVariant = null;
    closingPicker = false;
    collapseCurrent = null;
    mountedHost = null;
    if (!host) return;

    mountedHost = host;
    // Lightweight 1-node shell keeps #resume-picker present for aria-controls
    // while deferring hidden picker DOM nodes until first open.
    const shell = document.createElement("div");
    shell.className = "fm-app-form fm-resume";
    shell.id = "resume-picker";
    shell.hidden = true;
    host.replaceChildren(shell);
    cardNode = shell;
  };

  const openPicker = (trigger) => {
    if (!cardNode || !cardNode.isConnected) mount();
    hydrate();
    picker?.open(trigger);
  };

  document.addEventListener("fm-card-close", (event) => {
    const closedId = event.detail?.id;
    if (closedId === "resume") {
      closingPicker = true;
    } else if (closedId === "resume-view" && !closingPicker && activeVariant) {
      collapseCurrent?.({ closePaper: false, animate: true, restoreFocus: true });
    }
  });

  document.addEventListener("click", (event) => {
    const trigger = event.target.closest?.("[data-fm-resume-open]");
    if (trigger) { event.preventDefault(); openPicker(trigger); }
  });

  mount();

  window.FmResume = {
    __loaded: true,
    open: openPicker,
    close: () => picker?.close(),
    mount,
  };
})();
