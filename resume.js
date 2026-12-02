// Résumé picker card.
// Opens in the same right-hand area as the contact form (an "app card"
// coordinated by cards.js). Offers role-tailored résumé downloads. The PDFs
// live in /resumes; until a file is added, the variant shows exactly what to
// drop in rather than a dead button.
(() => {
  const VARIANTS = [
    { slug: "fintech", role: "Fintech engineering", focus: "Payments, ledgers and risk systems", tags: ["TypeScript", "APIs", "data modelling", "fintech"] },
    { slug: "software", role: "Software engineering", focus: "Full-stack products and open source", tags: ["TypeScript", "Dart", "Shell", "APIs"] },
    { slug: "design", role: "Design engineering", focus: "UI systems, design tokens and prototyping", tags: ["CSS", "design systems", "UI", "prototyping"] },
    { slug: "general", role: "General / all-round", focus: "Broad CS foundation and project work", tags: ["CS fundamentals", "projects", "open source"] },
  ];
  const fileFor = (slug) => `resumes/daksh-shrivastav-${slug}.pdf`;

  const host = document.querySelector("[data-fm-resume-host]");
  if (!host) return;
  const reduceMotion = window.matchMedia("(prefers-reduced-motion: reduce)");

  const TEMPLATE = `
    <div class="fm-app-form fm-resume" id="resume-picker" role="dialog" aria-labelledby="resume-title" hidden>
      <div class="fm-app-form__head">
        <div>
          <h3 class="fm-app-form__title" id="resume-title">Choose a résumé</h3>
          <p class="fm-caption">Tailored to what you’re hiring for.</p>
        </div>
        <button class="fm-icon-btn" type="button" data-fm-resume-close aria-label="Close résumé picker">
          <svg viewBox="0 0 24 24" aria-hidden="true"><path d="m6 6 12 12M18 6 6 18"/></svg>
        </button>
      </div>
      <div class="fm-resume__list" data-fm-resume-list></div>
      <p class="fm-caption fm-resume__note">Not sure? Start with the general résumé.</p>
    </div>
  `;
  host.insertAdjacentHTML("beforeend", TEMPLATE);
  const card = host.querySelector(".fm-resume");
  const list = card.querySelector("[data-fm-resume-list]");

  const el = (tag, cls, text) => {
    const node = document.createElement(tag);
    if (cls) node.className = cls;
    if (text != null) node.textContent = text;
    return node;
  };

  // Build one row per variant; the action area is resolved on open.
  const items = VARIANTS.map((v) => {
    const item = el("div", "fm-resume__item");
    const copy = el("div", "fm-resume__copy");
    copy.append(el("span", "fm-resume__role", v.role), el("span", "fm-caption", v.focus));
    const tags = el("div", "fm-resume__tags");
    for (const t of v.tags) tags.append(el("span", "fm-tag", t));
    copy.append(tags);
    const action = el("div", "fm-resume__action");
    item.append(copy, action);
    list.append(item);
    return { v, action };
  });

  // Show a real download when the PDF exists, otherwise a clear instruction.
  const checkAvailability = async () => {
    await Promise.all(items.map(async ({ v, action }) => {
      const href = fileFor(v.slug);
      let ok = false;
      try { ok = (await fetch(href, { method: "HEAD" })).ok; } catch { ok = false; }
      action.replaceChildren();
      if (ok) {
        const a = el("a", "fm-btn fm-btn--primary fm-resume__dl", "Download");
        a.href = href;
        a.setAttribute("download", "");
        action.append(a);
      } else {
        const miss = el("span", "fm-resume__missing", `Add ${href}`);
        action.append(miss);
      }
    }));
  };

  let activeTrigger = null;
  const setExpanded = (value) => {
    if (activeTrigger?.hasAttribute("aria-expanded")) activeTrigger.setAttribute("aria-expanded", value);
  };
  const finishClose = () => {
    card.hidden = true;
    card.classList.remove("is-opening", "is-closing");
  };

  const open = (trigger) => {
    activeTrigger = trigger || null;
    card.hidden = false;
    card.classList.remove("is-closing", "is-opening");
    void card.offsetWidth; // reflow restarts the entrance cleanly
    card.classList.add("is-opening");
    window.FmCards?.open("resume");
    setExpanded("true");
    checkAvailability();
    card.querySelector("[data-fm-resume-close]")?.focus({ preventScroll: true });
  };

  const close = () => {
    setExpanded("false");
    activeTrigger?.focus({ preventScroll: true });
    if (card.hidden) return;
    window.FmCards?.close("resume");
    if (reduceMotion.matches) { finishClose(); return; }
    card.classList.remove("is-opening");
    card.classList.add("is-closing");
    const onEnd = (event) => {
      if (event.target !== card || event.animationName !== "fm-metro-app-close") return;
      card.removeEventListener("animationend", onEnd);
      finishClose();
    };
    card.addEventListener("animationend", onEnd);
  };

  card.querySelectorAll("[data-fm-resume-close]").forEach((b) => b.addEventListener("click", close));

  // Delegated so the launch button mounted later by dashboard.js still works.
  document.addEventListener("click", (event) => {
    const trigger = event.target.closest("[data-fm-resume-open]");
    if (trigger) { event.preventDefault(); open(trigger); }
  });
  document.addEventListener("fm-card-open", (event) => {
    if (event.detail.id !== "resume" && !card.hidden) close();
  });
  reduceMotion.addEventListener?.("change", (event) => {
    if (event.matches && card.classList.contains("is-closing")) finishClose();
  });

  window.FmResume = { open, close };
})();