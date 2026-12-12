const SITE = "https://dakshshrivastav.github.io";
const LOCAL = /^http:\/\/(localhost|127\.0\.0\.1)(:\d{1,5})?$/;
const limits = { name: 100, contact: 200, location: 120, role: 120, reason: 100, message: 1500 };

async function post(url, payload, headers = {}) {
  try {
    const response = await fetch(url, {
      method: "POST",
      headers: { "Content-Type": "application/json", ...headers },
      body: JSON.stringify(payload),
      redirect: "manual",
      signal: AbortSignal.timeout(10000),
    });
    return response.ok;
  } catch (error) {
    console.warn({ event: "notification_failed", type: error.name });
    return false;
  }
}

async function notifyEmail(env, embed) {
  const details = embed.fields.map(({ name, value }) => `${name}: ${value}`);
  const sent = await post("https://api.resend.com/emails", {
    from: env.EMAIL_FROM,
    to: [env.EMAIL_TO],
    subject: "Portfolio contact",
    text: [embed.title, ...details, "", embed.description].join("\n"),
  }, { Authorization: `Bearer ${env.RESEND_API_KEY}` });
  if (!sent) console.warn({ event: "contact_email_failed" });
}

export default {
  async fetch(request, env, ctx) {
    const origin = request.headers.get("Origin");
    if (origin !== SITE && !LOCAL.test(origin)) return new Response(null, { status: 403 });
    const headers = {
      "Access-Control-Allow-Origin": origin,
      "Access-Control-Allow-Methods": "POST, OPTIONS",
      "Access-Control-Allow-Headers": "Content-Type",
      "Vary": "Origin",
    };
    const reply = (status) => Response.json({ ok: status === 200 }, { status, headers });
    if (request.method === "OPTIONS") return new Response(null, { status: 204, headers });
    if (request.method !== "POST") return reply(405);
    if (request.headers.get("Content-Type")?.split(";")[0].trim().toLowerCase() !== "application/json") return reply(415);

    // Bound the body even when the sender omits Content-Length.
    if (!request.body) return reply(400);
    const bytes = new Uint8Array(16384);
    let size = 0;
    let data;
    try {
      for await (const chunk of request.body) {
        if (size + chunk.length > bytes.length) return reply(413);
        bytes.set(chunk, size);
        size += chunk.length;
      }
      data = JSON.parse(new TextDecoder().decode(bytes.subarray(0, size)));
    } catch {
      return reply(400);
    }
    if (!data || typeof data !== "object" || Array.isArray(data)) return reply(400);
    if (data.website) return reply(200);
    for (const [key, limit] of Object.entries(limits)) {
      const value = data[key] ?? "";
      if (typeof value !== "string" || value.length > limit) return reply(400);
      data[key] = value.trim();
    }
    if (!data.name || !data.reason || !data.message) return reply(400);
    if (!env.DISCORD_WEBHOOK_URL) return reply(503);

    const embed = {
      title: data.reason,
      description: data.message,
      fields: [
        { name: "Name", value: data.name },
        { name: "Contact", value: data.contact || "—" },
        { name: "Location", value: data.location || "—" },
        { name: "Role", value: data.role || "—" },
      ],
    };
    const webhook = new URL(env.DISCORD_WEBHOOK_URL);
    webhook.searchParams.set("wait", "true");
    const delivered = await post(webhook, { embeds: [embed], allowed_mentions: { parse: [] } });
    if (!delivered) return reply(502);
    if (env.RESEND_API_KEY && env.EMAIL_FROM && env.EMAIL_TO) {
      ctx.waitUntil(notifyEmail(env, embed));
    }
    return reply(200);
  },
};
