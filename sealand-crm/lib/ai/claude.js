// The connection to Claude, the AI model behind the assistant.
//
// Needs ANTHROPIC_API_KEY in .env (from the Claude Console, platform.claude.com,
// under Settings → API keys). Without it
// the assistant page says it isn't set up and nothing is sent anywhere.
//
// If Claude declines a request, the API passes it to a fallback model in
// the same call ("server-side fallbacks"); AI_FALLBACKS=off turns that off.

const AnthropicSDK = require("@anthropic-ai/sdk");
const usage = require("./usage");

const Anthropic = AnthropicSDK.default || AnthropicSDK;
const MODEL = process.env.AI_MODEL || "claude-opus-5-5";

let client = null;

function configured() {
  return Boolean(process.env.ANTHROPIC_API_KEY);
}

function get() {
  if (!client) client = new Anthropic({ maxRetries: 2, timeout: 3 * 60 * 1000 });
  return client;
}

async function send({ system, tools, messages }) {
  const params = {
    model: MODEL,
    max_tokens: 16000,
    output_config: { effort: "medium" },
    // Caches the conversation so far, so each new message only pays for what's new.
    cache_control: { type: "ephemeral" },
    system,
    tools,
    messages,
  };
  if (String(process.env.AI_FALLBACKS || "").toLowerCase() !== "off") {
    params.betas = ["server-side-fallback-2026-07-01"];
    params.fallbacks = "default";
  }
  return get().beta.messages.create(params);
}

// Plain-language messages for the person using the CRM; details go to the server log.
function friendlyError(err, user) {
  if (usage.isBillingError(err)) {
    return user && user.role === "admin"
      ? "The assistant is paused: the company's AI account is out of credit or has reached its spend limit. Open Services & billing (in the menu) to see where to top it up."
      : "The assistant is paused: the company's AI account needs topping up. An owner can do this from Services & billing in the CRM.";
  }
  if (err instanceof Anthropic.AuthenticationError || err instanceof Anthropic.PermissionDeniedError) {
    return "The assistant's API key isn't working. Ask the owner to check it in the server settings.";
  }
  if (err instanceof Anthropic.RateLimitError) {
    return "The assistant is busy right now. Wait a minute and try again.";
  }
  if (err instanceof Anthropic.BadRequestError) {
    return "The assistant couldn't read that request. If you attached a photo or PDF, try a smaller or clearer one, or start a new chat.";
  }
  if (err instanceof Anthropic.APIConnectionError) {
    return "Couldn't reach the AI service. Check the internet connection and try again.";
  }
  if (err instanceof Anthropic.APIError && err.status >= 500) {
    return "The AI service had a problem. Try again in a moment.";
  }
  return "Something went wrong with the assistant. Try again.";
}

module.exports = { configured, send, friendlyError, MODEL, Anthropic };
