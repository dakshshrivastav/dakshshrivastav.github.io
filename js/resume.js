// Résumé picker card.
// Opens in the right-hand area (an "app card" coordinated by cards.js). Each
// variant is a wide Metro tile button (.fm-tile.fm-resume__item). Clicking a
// tile slides the HTML résumé in as pure paper on the LEFT area
// (js/resume-view.js) and FLIP-expands the clicked tile to take over
// #resume-picker with Back/Close controls, Download / Open in new tab actions,
// and a compact "Contact me about this role" form.
(() => {
  const VARIANTS = [
    { slug: "fintech", role: "Fintech engineering", focus: "Payments, ledgers and risk systems", tags: ["TypeScript", "APIs", "data modelling", "fintech"] },
    { slug: "software", role: "Software engineering", focus: "Full-stack products and open source", tags: ["TypeScript", "Dart", "Shell", "APIs"] },
    { slug: "design", role: "Design engineering", focus: "UI systems, design tokens and prototyping", tags: ["CSS", "design systems", "UI", "prototyping"] },
    { slug: "general", role: "General / all-round", focus: "Broad CS foundation and project work", tags: ["CS fundamentals", "projects", "open source"] },
  ];

  const host = document.querySelector("[data-fm-resume-host]");
  if (!host) return;

  const reduceMotion = window.matchMedia("(prefers-reduced-motion: reduce)");

  const TEMPLATE = `
    <div class="fm-app-form fm-resume" id="resume-picker" role="dialog" aria-labelledby="resume-title" hidden>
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
            <a class="fm-btn fm-btn--primary" data-fm-resume-download download>Download</a>
            <a class="fm-btn" data-fm-resume-tab target="_blank" rel="noopener">Open in new tab</a>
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
          <div class="fm-row fm-resume__contact-actions">
            <button class="fm-btn fm-btn--primary" type="submit">Send</button>
          </div>
          <p class="fm-app-form__status" data-fm-resume-status role="status" aria-live="polite" hidden></p>
        </form>
      </div>
    </div>
  `;
  host.insertAdjacentHTML("beforeend", TEMPLATE);
  const card = host.querySelector(".fm-resume");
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
  const contactStatus = detail.querySelector("[data-fm-resume-status]");

  const el = window.FmEl;

  let activeVariant = null;
  let activeTile = null;
  let closingPicker = false;
  let flipGen = 0;
  let cancelFlip = null;

  const resetContact = () => {
    contactForm.reset();
    contactStatus.hidden = true;
    contactStatus.textContent = "";
    delete contactStatus.dataset.state;
  };

  const applyAvailability = (state, href) => {
    const missing = state === "missing";
    actionsEl.hidden = missing;
    missingEl.hidden = !missing;
    if (missing) {
      missingEl.textContent = `Add ${href} to preview and download this résumé.`;
    } else {
      dlEl.href = href;
      tabEl.href = href;
    }
  };

  const runFlip = (target, fromRect, duration, easing, extraZ = false) => {
    cancelFlip?.();
    cancelFlip = null;
    if (reduceMotion.matches || !fromRect || !fromRect.width || !fromRect.height) return;
    const toRect = target.getBoundingClientRect();
    if (!toRect.width || !toRect.height) return;
    const dx = fromRect.left - toRect.left;
    const dy = fromRect.top - toRect.top;
    const sx = fromRect.width / toRect.width;
    const sy = fromRect.height / toRect.height;
    const gen = ++flipGen;

    if (extraZ) target.style.zIndex = "2";
    target.style.transition = "none";
    target.style.transform = `translate3d(${dx}px, ${dy}px, 0) scale(${sx}, ${sy})`;
    void target.offsetWidth;
    target.style.transition = `transform ${duration}ms ${easing}`;
    target.style.transform = "";

    const clean = () => {
      target.removeEventListener("transitionend", onEnd);
      window.clearTimeout(timer);
      target.style.transition = "";
      target.style.transform = "";
      if (extraZ) target.style.zIndex = "";
      if (gen === flipGen) cancelFlip = null;
    };
    const onEnd = (e) => {
      if (e && (e.target !== target || e.propertyName !== "transform")) return;
      clean();
    };
    const timer = window.setTimeout(clean, duration + 120);
    target.addEventListener("transitionend", onEnd);
    cancelFlip = clean;
  };

  const expand = (variant, tile) => {
    cancelFlip?.();
    cancelFlip = null;
    const fromRect = tile.getBoundingClientRect();
    const href = window.FmResumeView?.fileFor
      ? window.FmResumeView.fileFor(variant.slug)
      : `resumes/daksh-shrivastav-${variant.slug}.html`;

    activeVariant = variant;
    activeTile = tile;
    roleEl.textContent = variant.role;
    focusEl.textContent = variant.focus;
    tagsEl.replaceChildren();
    for (const t of variant.tags) tagsEl.append(el("span", "fm-tag", t));
    applyAvailability("loading", href);
    resetContact();

    head.hidden = true;
    list.hidden = true;
    note.hidden = true;
    detail.hidden = false;
    card.classList.add("is-expanded");

    detail.classList.remove("is-detail-opening");
    if (!reduceMotion.matches) {
      runFlip(detail, fromRect, 320, "var(--ease-out)");
      void detail.offsetWidth;
      detail.classList.add("is-detail-opening");
    }

    window.FmResumeView?.open(variant, tile, {
      onStatus: (state, resolvedHref) => {
        if (activeVariant !== variant) return;
        applyAvailability(state, resolvedHref);
      },
    });
    backBtn.focus({ preventScroll: true });
  };

  const collapse = ({ closePaper = true, animate = true, restoreFocus = true } = {}) => {
    if (!activeVariant) return;
    cancelFlip?.();
    cancelFlip = null;
    const fromRect = animate ? detail.getBoundingClientRect() : null;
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
    if (animate && tile) runFlip(tile, fromRect, 260, "var(--ease-in-out)", true);
  };

  // One wide Metro tile button per variant.
  VARIANTS.forEach((v) => {
    const item = el("button", "fm-tile fm-resume__item");
    item.type = "button";
    item.setAttribute("aria-controls", "resume-view");
    item.setAttribute("aria-expanded", "false");
    const copy = el("span", "fm-resume__copy");
    copy.append(el("span", "fm-resume__role", v.role), el("span", "fm-caption", v.focus));
    const tags = el("span", "fm-resume__tags");
    for (const t of v.tags) tags.append(el("span", "fm-tag", t));
    copy.append(tags);
    const arrow = el("span", "fm-resume__arrow", "→");
    arrow.setAttribute("aria-hidden", "true");
    item.append(copy, arrow);
    item.addEventListener("click", () => expand(v, item));
    list.append(item);
  });

  backBtn.addEventListener("click", () => collapse({ closePaper: true, animate: true, restoreFocus: true }));

  // UI-only: validate and show a placeholder status naming the selected role.
  contactForm.addEventListener("submit", (event) => {
    event.preventDefault();
    if (!contactForm.reportValidity()) return;
    const role = activeVariant ? activeVariant.role : "this role";
    contactStatus.textContent = `Preview only (${role}) — the send handler isn’t connected yet.`;
    contactStatus.dataset.state = "sending";
    contactStatus.hidden = false;
  });

  // Shared card shell (cards.js) owns the turnstile choreography; this
  // component supplies the wide tiles and expanded role detail view.
  const picker = window.FmCards.create({
    id: "resume",
    node: card,
    closeSelector: "[data-fm-resume-close]",
    focusSelector: "[data-fm-resume-close]",
    onOpen: () => { closingPicker = false; },
    onClose: () => {
      closingPicker = false;
      collapse({ closePaper: false, animate: false, restoreFocus: false });
    },
    // Inline: open right after the panel holding the launch button, not at
    // the host slot below the whole dashboard.
    inlineAnchor: (trigger) => (trigger || document.querySelector("[data-fm-resume-open]"))?.closest(".fm-panel") || null,
  });

  document.addEventListener("fm-card-close", (event) => {
    const closedId = event.detail?.id;
    if (closedId === "resume") {
      closingPicker = true;
    } else if (closedId === "resume-view" && !closingPicker && activeVariant) {
      collapse({ closePaper: false, animate: true, restoreFocus: true });
    }
  });

  // Delegated so the launch button mounted later by dashboard.js still works.
  document.addEventListener("click", (event) => {
    const trigger = event.target.closest("[data-fm-resume-open]");
    if (trigger) { event.preventDefault(); picker.open(trigger); }
  });

  window.FmResume = { open: picker.open, close: picker.close };
})();
