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
  const TEMPLATE = `
    <form class="fm-app-form" id="contact-form" action="#" method="post" hidden>
      <div class="fm-app-form__head">
        <div>
          <h3 class="fm-app-form__title">Send a message</h3>
          <p class="fm-caption">Leave a way to reach you and I’ll reply.</p>
        </div>
        <button class="fm-icon-btn" type="button" data-fm-app-form-close aria-label="Close contact form">
          <svg viewBox="0 0 24 24" aria-hidden="true"><path d="m6 6 12 12M18 6 6 18"/></svg>
        </button>
      </div>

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

      <input class="fm-app-form__trap" type="text" name="website" tabindex="-1" autocomplete="off" aria-hidden="true">
      <div class="fm-row fm-app-form__actions">
        <button class="fm-btn fm-btn--primary" type="submit">Send</button>
        <button class="fm-btn" type="button" data-fm-app-form-close>Cancel</button>
      </div>
      <p class="fm-app-form__status" data-fm-app-status role="status" aria-live="polite" hidden></p>
    </form>
  `;

  let mountedHost = null;
  let form = null;
  let card = null;

  const mount = () => {
    const host = document.querySelector("[data-fm-contact-host]");
    if (host && host === mountedHost && host.isConnected) return;
    card?.destroy?.();
    card = null;
    form = null;
    mountedHost = null;
    if (!host) return;

    mountedHost = host;
    host.innerHTML = TEMPLATE;
    form = host.querySelector(".fm-app-form");
    const submit = form.querySelector('[type="submit"]');
    const status = form.querySelector("[data-fm-app-status]");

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
      },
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
        const response = await fetch(CONTACT_ENDPOINT, {
          method: "POST",
          headers: { "Content-Type": "application/json" },
          body: JSON.stringify(payload),
          signal: AbortSignal.timeout(15000),
        });
        if (!response.ok || (await response.json()).ok !== true) throw new Error("Delivery failed");
        current.reset();
        showStatus("success", "Message sent. Thank you!");
      } catch {
        showStatus("error", "Couldn’t confirm delivery. Please try again.");
      } finally {
        submit.disabled = false;
      }
    });
  };

  // Delegated triggers so SPA-swapped pages work without rebinding listeners.
  document.addEventListener("click", (event) => {
    const btn = event.target.closest?.('[data-fm-app-open="contact-form"]');
    if (btn) { card?.open(btn); return; }
    const link = event.target.closest?.("[data-fm-contact-link]");
    if (link) { event.preventDefault(); card?.open(link); }
  });

  mount();

  // Public API so the component can be opened independently from anywhere.
  window.FmContactForm = {
    open: (trigger) => card?.open(trigger),
    close: () => card?.close(),
    mount,
    get form() { return form; },
  };
})();
