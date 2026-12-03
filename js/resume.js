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

  const el = window.FmEl;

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

  // Shared card shell (cards.js) owns the turnstile choreography; this
  // component supplies the rows and re-checks PDF availability on each open.
  const picker = window.FmCards.create({
    id: "resume",
    node: card,
    closeSelector: "[data-fm-resume-close]",
    focusSelector: "[data-fm-resume-close]",
    onOpen: checkAvailability,
    // Inline: open right after the panel holding the launch button, not at
    // the host slot below the whole dashboard.
    inlineAnchor: (trigger) => (trigger || document.querySelector("[data-fm-resume-open]"))?.closest(".fm-panel") || null,
  });

  // Delegated so the launch button mounted later by dashboard.js still works.
  document.addEventListener("click", (event) => {
    const trigger = event.target.closest("[data-fm-resume-open]");
    if (trigger) { event.preventDefault(); picker.open(trigger); }
  });

  window.FmResume = { open: picker.open, close: picker.close };
})();