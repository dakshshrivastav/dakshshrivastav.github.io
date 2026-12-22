// Modular contact form component.
// Delivery is handled by the standalone contact relay.
//
// One source of truth for the markup. It mounts into any [data-fm-contact-host]
// and can be opened independently on any page via:
//   • a [data-fm-app-open="contact-form"] button
//   • a [data-fm-contact-link] link
//   • window.FmContactForm.open()
// Reveal/hide uses the Metro turnstile (fm-metro-app-open / fm-metro-app-close).

(() => {
  // Paste the public Worker URL here after deployment, never the Discord webhook.
  const CONTACT_ENDPOINT = "https://portfolio-contact-relay.daksh8sh.workers.dev"; // https://portfolio-contact-relay.YOUR-SUBDOMAIN.workers.dev
  const TOPIC_TEMPLATES = {
    "Hiring or working together": "Hi Daksh — reaching out about a role on our team. Here's a quick overview of what we're building and what we're looking for:\n\n",
    "Project or collaboration": "Hi Daksh — I'm working on a project and thought you might be interested in collaborating. Here's the idea:\n\n",
    "Feedback": "Hi Daksh — wanted to share some quick feedback on your site and work:\n\n",
    "Just saying hi": "Hi Daksh — just wanted to say hi and connect!\n\n",
  };
  const TWITTER_BIRD_D = "M23.953 4.57a10 10 0 0 1-2.825.775 4.958 4.958 0 0 0 2.163-2.723c-.951.555-2.005.959-3.127 1.184a4.92 4.92 0 0 0-8.384 4.482C7.69 8.095 4.067 6.13 1.64 3.162a4.822 4.822 0 0 0-.666 2.475c0 1.71.87 3.213 2.188 4.096a4.904 4.904 0 0 1-2.228-.616v.06a4.923 4.923 0 0 0 3.946 4.827 4.996 4.996 0 0 1-2.212.085 4.936 4.936 0 0 0 4.604 3.417 9.867 9.867 0 0 1-6.102 2.105c-.39 0-.779-.023-1.17-.067a13.995 13.995 0 0 0 7.557 2.209c9.053 0 13.998-7.496 13.998-13.985 0-.21 0-.42-.015-.63A9.935 9.935 0 0 0 24 4.59z";
  const BLUESKY_D = "M12 10.8c-1.087-2.114-4.046-6.053-6.798-7.995C2.566.944 1.561 1.266.902 1.565.139 1.908 0 3.08 0 3.768c0 .69.378 5.65.624 6.479.815 2.736 3.713 3.66 6.383 3.364.136-.02.275-.039.415-.056-.138.022-.276.04-.415.056-3.912.58-7.387 2.005-2.83 7.078 5.013 5.19 6.87-1.113 7.823-4.308.953 3.195 2.05 9.271 7.733 4.308 4.267-4.308 1.172-6.498-2.74-7.078a8.741 8.741 0 0 1-.415-.056c.14.017.279.036.415.056 2.67.297 5.568-.628 6.383-3.364.246-.828.624-5.79.624-6.478 0-.69-.139-1.861-.902-2.206-.659-.298-1.664-.62-4.3 1.24C16.046 4.748 13.087 8.687 12 10.8Z";
  const SOCIAL_ICONS = {
    github: '<svg viewBox="0 0 24 24" aria-hidden="true"><path d="M12 .297c-6.63 0-12 5.373-12 12 0 5.303 3.438 9.8 8.205 11.385.6.113.82-.258.82-.577 0-.285-.01-1.04-.015-2.04-3.338.724-4.042-1.61-4.042-1.61C4.422 18.07 3.633 17.7 3.633 17.7c-1.087-.744.084-.729.084-.729 1.205.084 1.838 1.236 1.838 1.236 1.07 1.835 2.809 1.305 3.495.998.108-.776.417-1.305.76-1.605-2.665-.3-5.466-1.332-5.466-5.93 0-1.31.465-2.38 1.235-3.22-.135-.303-.54-1.523.105-3.176 0 0 1.005-.322 3.3 1.23.96-.267 1.98-.399 3-.405 1.02.006 2.04.138 3 .405 2.28-1.552 3.285-1.23 3.285-1.23.645 1.653.24 2.873.12 3.176.765.84 1.23 1.91 1.23 3.22 0 4.61-2.805 5.625-5.475 5.92.42.36.81 1.096.81 2.22 0 1.606-.015 2.896-.015 3.286 0 .315.21.69.825.57C20.565 22.092 24 17.592 24 12.297c0-6.627-5.373-12-12-12"/></svg>',
    linkedin: '<svg viewBox="0 0 24 24" aria-hidden="true"><path d="M20.447 20.452h-3.554v-5.569c0-1.328-.027-3.037-1.852-3.037-1.853 0-2.136 1.445-2.136 2.939v5.667H9.351V9h3.414v1.561h.046c.477-.9 1.637-1.85 3.37-1.85 3.601 0 4.267 2.37 4.267 5.455v6.286zM5.337 7.433c-1.144 0-2.063-.926-2.063-2.065 0-1.138.92-2.063 2.063-2.063 1.14 0 2.064.925 2.064 2.063 0 1.139-.925 2.065-2.064 2.065zm1.782 13.019H3.555V9h3.564v11.452zM22.225 0H1.771C.792 0 0 .774 0 1.729v20.542C0 23.227.792 24 1.771 24h20.451C23.2 24 24 23.227 24 22.271V1.729C24 .774 23.2 0 22.225 0z"/></svg>',
    twitterBlueskyOverlap: `<svg class="fm-social__icon-overlap" viewBox="0 0 36 36" aria-hidden="true"><path d="${TWITTER_BIRD_D}" transform="scale(0.9167)"/><path class="fm-overlap-outline" d="${TWITTER_BIRD_D}" transform="scale(0.9167)"/><path class="fm-overlap-halo" d="${BLUESKY_D}" transform="translate(9 9) scale(0.9167)"/><path d="${BLUESKY_D}" transform="translate(9 9) scale(0.9167)"/><path class="fm-overlap-outline" d="${BLUESKY_D}" transform="translate(9 9) scale(0.9167)"/></svg>`,
  };
  const TEMPLATE = `
      <div class="fm-app-form__head">
        <div>
          <h3 class="fm-app-form__title">Send a message</h3>
          <p class="fm-caption">Leave a way to reach you and I’ll reply.</p>
        </div>
        <button class="fm-icon-btn" type="button" data-fm-app-form-close aria-label="Close contact form">
          <svg viewBox="0 0 24 24" aria-hidden="true"><path d="m6 6 12 12M18 6 6 18"/></svg>
        </button>
      </div>

      <div class="fm-app-form__body">
        <div class="fm-app-form__fields">
          <label class="fm-field">
            <span class="fm-label">Name</span>
            <input class="fm-input" id="contact-name" name="name" type="text" placeholder="Name" autocomplete="name" required maxlength="100">
          </label>
          <label class="fm-field">
            <span class="fm-label">How should I reach you? <span class="fm-muted">(optional)</span></span>
            <input class="fm-input" id="contact-method" name="contact" type="text" placeholder="Email, Discord, …" maxlength="200">
          </label>
          <label class="fm-field">
            <span class="fm-label">Where are you from? <span class="fm-muted">(optional)</span></span>
            <input class="fm-input" id="contact-location" name="location" type="text" placeholder="City, country" maxlength="120">
          </label>
          <label class="fm-field">
            <span class="fm-label">What do you do? <span class="fm-muted">(optional)</span></span>
            <input class="fm-input" id="contact-role" name="role" type="text" placeholder="Student, engineer, designer…" maxlength="120">
          </label>
          <label class="fm-field fm-app-form__wide">
            <span class="fm-label">What’s this about?</span>
            <span class="fm-select-wrap">
              <select class="fm-select" id="contact-reason" name="reason" required>
                <option value="" selected disabled>Choose a reason</option>
                <option>Hiring or working together</option>
                <option>Project or collaboration</option>
                <option>Question</option>
                <option>Feedback</option>
                <option>Just saying hi</option>
                <option>Other</option>
              </select>
            </span>
          </label>
          <label class="fm-field fm-app-form__wide fm-app-form__message">
            <span class="fm-label">Message</span>
            <textarea class="fm-textarea" id="contact-message" name="message" placeholder="Message" required maxlength="1500" rows="4"></textarea>
          </label>
        </div>

        <aside class="fm-contact-aside" aria-label="Direct details">
          <div class="fm-contact-aside__block">
            <span class="fm-contact-aside__kicker">Quick topics</span>
            <div class="fm-contact-chips">
              <button class="fm-contact-chip" type="button" data-fm-reason="Hiring or working together" aria-pressed="false">Hiring / role</button>
              <button class="fm-contact-chip" type="button" data-fm-reason="Project or collaboration" aria-pressed="false">Project collab</button>
              <button class="fm-contact-chip" type="button" data-fm-reason="Feedback" aria-pressed="false">Feedback</button>
              <button class="fm-contact-chip" type="button" data-fm-reason="Just saying hi" aria-pressed="false">Saying hi</button>
            </div>
          </div>
          <div class="fm-contact-aside__block">
            <span class="fm-contact-aside__kicker">Open to</span>
            <ul class="fm-contact-aside__list">
              <li>Fintech, backend &amp; systems internships</li>
              <li>Design engineering &amp; UI systems work</li>
              <li>Hardware, embedded &amp; open-source builds</li>
            </ul>
          </div>
          <div class="fm-contact-aside__block">
            <span class="fm-contact-aside__kicker">Direct links</span>
            <div class="fm-contact-aside__links">
              <a class="fm-social" href="https://github.com/dakshshrivastav" target="_blank" rel="noopener">
                <span class="fm-social__icon" aria-hidden="true">${SOCIAL_ICONS.github}</span>
                <span class="fm-social__name">GitHub</span>
                <span class="fm-social__handle">@dakshshrivastav</span>
                <span class="fm-social__arrow" aria-hidden="true">→</span>
              </a>
              <a class="fm-social" href="https://linkedin.com/in/dakshshrivastav" target="_blank" rel="noopener">
                <span class="fm-social__icon" aria-hidden="true">${SOCIAL_ICONS.linkedin}</span>
                <span class="fm-social__name">LinkedIn</span>
                <span class="fm-social__handle">in/dakshshrivastav</span>
                <span class="fm-social__arrow" aria-hidden="true">→</span>
              </a>
              <div class="fm-social fm-social--split">
                <span class="fm-social__icon fm-social__icon--overlap" aria-hidden="true">${SOCIAL_ICONS.twitterBlueskyOverlap}</span>
                <span class="fm-social__name">Twitter</span>
                <span class="fm-social__handle fm-social__handles">
                  <a class="fm-social__handle-link" href="https://x.com/dakshrivastav" target="_blank" rel="noopener">@dakshrivastav</a>
                  <span aria-hidden="true">·</span>
                  <a class="fm-social__handle-link" href="https://bsky.app/profile/dakshrivastav.bsky.social" target="_blank" rel="noopener">@dakshrivastav.bsky.social</a>
                </span>
                <span class="fm-social__arrow" aria-hidden="true">→</span>
              </div>
            </div>
            <p class="fm-caption fm-contact-aside__note">New Delhi (IST) · usually reply within 24 hours.</p>
          </div>
        </aside>
      </div>

      <input class="fm-app-form__trap" type="text" name="website" tabindex="-1" autocomplete="off" aria-hidden="true">
      <div class="fm-row fm-app-form__actions">
        <button class="fm-btn fm-btn--primary" type="submit">Send</button>
        <button class="fm-btn" type="button" data-fm-app-form-close>Cancel</button>
      </div>
      <p class="fm-app-form__status" data-fm-app-status role="status" aria-live="polite" hidden></p>
  `;

  let mountedHost = null;
  let form = null;
  let card = null;
  let hydrated = false;

  const hydrate = () => {
    if (hydrated || !form || !form.isConnected) return;
    hydrated = true;
    form.innerHTML = TEMPLATE;
    const submit = form.querySelector('[type="submit"]');
    const status = form.querySelector("[data-fm-app-status]");
    const reasonSelect = form.querySelector('select[name="reason"]');
    const messageInput = form.querySelector('textarea[name="message"]');
    const chips = [...form.querySelectorAll("[data-fm-reason]")];
    let lastTemplate = "";
    const syncChips = () => {
      const val = reasonSelect?.value || "";
      chips.forEach((chip) => {
        const active = chip.dataset.fmReason === val;
        chip.classList.toggle("is-active", active);
        chip.setAttribute("aria-pressed", String(active));
      });
    };
    chips.forEach((chip) => {
      chip.addEventListener("click", () => {
        if (!reasonSelect) return;
        const nextReason = reasonSelect.value === chip.dataset.fmReason ? "" : chip.dataset.fmReason;
        reasonSelect.value = nextReason;
        syncChips();
        if (messageInput) {
          const cur = messageInput.value;
          const canReplace = cur.trim() === "" || cur === lastTemplate;
          if (canReplace) {
            const nextText = nextReason ? (TOPIC_TEMPLATES[nextReason] || "") : "";
            messageInput.value = nextText;
            lastTemplate = nextText;
          }
          messageInput.focus({ preventScroll: true });
          const len = messageInput.value.length;
          try { messageInput.setSelectionRange(len, len); } catch { /* ignore */ }
        }
      });
    });
    reasonSelect?.addEventListener("change", syncChips);

    // The shared card shell (cards.js) owns the turnstile open/close, focus
    // return, aria-expanded and cross-card coordination; this component only
    // supplies its markup and the per-open status reset.
    card = window.FmCards.create({
      id: "contact",
      node: form,
      closeSelector: "[data-fm-app-form-close]",
      focusSelector: "input, select, textarea",
      onOpen: () => {
        if (!submit.disabled) {
          status.hidden = true;
          status.textContent = "";
          delete status.dataset.state;
        }
        syncChips();
      },
      inlineAnchor: (trigger) =>
        (trigger || document.querySelector('[data-fm-app-open="contact-form"]'))
          ?.closest(".fm-intro, .fm-panel, .fm-section") || null,
    });

    const showStatus = (state, text) => {
      status.dataset.state = state;
      status.textContent = text;
      status.hidden = false;
    };

    form.addEventListener("submit", async (event) => {
      event.preventDefault();
      const current = event.currentTarget;
      if (submit.disabled || !current.reportValidity()) return;
      const payload = Object.fromEntries(new FormData(current));
      if (!payload.name.trim() || !payload.message.trim()) {
        showStatus("error", "Enter your name and a message.");
        return;
      }
      if (!CONTACT_ENDPOINT) {
        showStatus("error", "Messaging isn’t available yet.");
        return;
      }
      submit.disabled = true;
      showStatus("sending", "Sending…");
      try {
        await send(payload);
        current.reset();
        lastTemplate = "";
        syncChips();
        showStatus("success", "Message sent. Thank you!");
      } catch {
        showStatus("error", "Couldn’t confirm delivery. Please try again.");
      } finally {
        submit.disabled = false;
      }
    });
  };

  const mount = () => {
    const host = document.querySelector("[data-fm-contact-host]");
    if (host && host === mountedHost && host.isConnected) return;
    card?.destroy?.();
    card = null;
    form = null;
    hydrated = false;
    mountedHost = null;
    if (!host) return;

    mountedHost = host;
    // Lightweight 1-node shell keeps #contact-form present for aria-controls
    // while deferring hidden form DOM nodes until first open.
    const shell = document.createElement("form");
    shell.className = "fm-app-form";
    shell.id = "contact-form";
    shell.action = "#";
    shell.method = "post";
    shell.hidden = true;
    host.replaceChildren(shell);
    form = shell;
  };

  const openForm = (trigger) => {
    if (!form || !form.isConnected) mount();
    hydrate();
    card?.open(trigger);
  };

  const send = async (payload) => {
    if (!CONTACT_ENDPOINT) throw new Error("not-configured");
    const response = await fetch(CONTACT_ENDPOINT, {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify(payload),
      signal: AbortSignal.timeout(15000),
    });
    if (!response.ok || (await response.json()).ok !== true) throw new Error("Delivery failed");
  };

  // Delegated triggers so SPA-swapped pages work without rebinding listeners.
  document.addEventListener("click", (event) => {
    const btn = event.target.closest?.('[data-fm-app-open="contact-form"]');
    if (btn) { openForm(btn); return; }
    const link = event.target.closest?.("[data-fm-contact-link]");
    if (link) { event.preventDefault(); openForm(link); }
  });

  mount();

  // Public API so the component can be opened independently from anywhere.
  window.FmContactForm = {
    __loaded: true,
    open: openForm,
    close: () => card?.close(),
    mount,
    send,
    get form() { return form; },
  };
})();
