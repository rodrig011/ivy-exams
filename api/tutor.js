// Vercel serverless function: POST /api/tutor
// Body: { ref: "courseId/examId/index", selected: number|null, chat: [{role:"user"|"assistant", text}] }
// The question, answer and solution are loaded from data.js on the server, so the browser
// cannot turn this endpoint into a general-purpose chatbot. Set ANTHROPIC_API_KEY in Vercel.
const fs = require("fs");
const path = require("path");
const vm = require("vm");
const Anthropic = require("@anthropic-ai/sdk");
const T = require("../tutor-prompt.js");

const sandbox = { window: {} };
vm.runInNewContext(fs.readFileSync(path.join(process.cwd(), "data.js"), "utf8"), sandbox);
const DATA = sandbox.window.IVY_DATA;

const client = new Anthropic(); // reads ANTHROPIC_API_KEY from the environment

// Very small per-instance limit; put Vercel Firewall rate limiting in front for real traffic.
const hits = new Map();
function limited(ip) {
  const now = Date.now();
  const list = (hits.get(ip) || []).filter((t) => now - t < 60_000);
  list.push(now);
  hits.set(ip, list);
  return list.length > 10;
}

module.exports = async (req, res) => {
  if (req.method === "GET") return res.status(200).json({ ok: true });
  if (req.method !== "POST") return res.status(405).json({ error: "method_not_allowed" });
  const ip = String(req.headers["x-forwarded-for"] || "").split(",")[0] || "unknown";
  if (limited(ip)) return res.status(429).json({ error: "rate_limited" });

  const body = typeof req.body === "string" ? JSON.parse(req.body || "{}") : req.body || {};
  const found = T.find(DATA, body.ref);
  const chat = Array.isArray(body.chat) ? body.chat.slice(-T.MAX_TURNS) : [];
  if (!found || !chat.length || chat[chat.length - 1].role !== "user" || chat[0].role !== "user")
    return res.status(400).json({ error: "bad_request" });
  if (chat.some((m) => typeof m.text !== "string" || m.text.length > T.MAX_CHARS * 3))
    return res.status(400).json({ error: "too_long" });

  try {
    const response = await client.beta.messages.create({
      model: "claude-opus-5-5",
      max_tokens: 2000,
      betas: ["server-side-fallback-2026-07-01"],
      fallbacks: "default", // if the model declines, the API retries on its fallback model
      output_config: { effort: "low" }, // short tutoring replies; keeps answers fast and cheap
      system: T.SYSTEM,
      messages: T.messages(found.course, found.q, body.selected, chat),
    });
    if (response.stop_reason === "refusal")
      return res.status(200).json({ text: "I can't help with that one. Let's get back to this question: what part is giving you trouble?" });
    const text = response.content.filter((b) => b.type === "text").map((b) => b.text).join("").trim();
    return res.status(200).json({ text });
  } catch (err) {
    console.error("tutor error", err && err.status, err && err.message);
    return res.status(502).json({ error: "tutor_unavailable" });
  }
};
