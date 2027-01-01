// @Helm - the AI provider, swappable with one setting (docs/HELM-SETUP.md).
//   HELM_PROVIDER = demo (default) | xai | claude   ("anthropic" is still read as "claude")
//   HELM_MODEL    = the model id from your provider's paid plan (no default: the owner fills it in)
//   ANTHROPIC_API_KEY / XAI_API_KEY   set with `supabase secrets set`, never in the app or the repository.
//   REAL_DATA_ATTORNEY_APPROVED = true   only once the Jamaican attorney has approved sending real
//                                        school data to a provider (Stage 1, Checkpoint 4; 1 January 2027).
// Hard switches, in code, before anything is sent anywhere:
//   - Unless REAL_DATA_ATTORNEY_APPROVED is exactly "true", @Helm answers from the rules only (demo),
//     whatever HELM_PROVIDER says. No request leaves the server.
//   - Under-13s never reach @Helm at all: public.helm_begin refuses them (reason under_13), and a
//     student with no date of birth counts as under 13.
//   - Without a model or a key there is nothing to call: demo answers instead.
// Plain fetch, no outside packages (as every other Edge Function here). The key is read on the
// server and never sent back. Use a paid plan that does not train on your data.

export type HelmProvider = 'xai' | 'claude';
/** The provider in use: "demo" (rules only, no outside call), or the one HELM_PROVIDER names. */
export type ProviderName = 'demo' | 'anthropic' | 'xai';

export interface ProviderConfig { name: ProviderName; model: string; key: string; off?: 'not_approved' | 'no_model_or_key' }

/** HELM_PROVIDER as written by the owner: "claude" (or the older "anthropic"), "xai", or anything else (demo). */
export function helmProvider(raw: string): HelmProvider | null {
  const v = raw.trim().toLowerCase();
  if (v === 'claude' || v === 'anthropic') return 'claude';
  if (v === 'xai') return 'xai';
  return null;
}

/** Is the attorney's approval for real data set? Only the exact word "true" counts. */
export function attorneyApproved(env: (k: string) => string): boolean {
  return env('REAL_DATA_ATTORNEY_APPROVED').trim() === 'true';
}

export function providerConfig(env: (k: string) => string): ProviderConfig {
  const chosen = helmProvider(env('HELM_PROVIDER'));
  if (!chosen) return { name: 'demo', model: '', key: '' };
  if (!attorneyApproved(env)) return { name: 'demo', model: '', key: '', off: 'not_approved' };
  const name: ProviderName = chosen === 'claude' ? 'anthropic' : 'xai';
  const key = name === 'anthropic' ? env('ANTHROPIC_API_KEY') : env('XAI_API_KEY');
  const model = env('HELM_MODEL').trim();
  if (!model || !key) return { name: 'demo', model: '', key: '', off: 'no_model_or_key' };
  return { name, model, key };
}

/** The rules every provider is given. The facts come only from the person's own session. */
export function systemPrompt(role: string, tutor: boolean): string {
  return [
    'You are @Helm, the assistant inside ScholarHelm JA, a school app for Jamaican schools.',
    `You are answering a ${role.replace('_', ' ')}.`,
    'Answer in short, plain British English, with the key number first.',
    'Use ONLY the facts in the JSON the server gives you. Never invent grades, attendance, names, dates or numbers. If a fact is not there, say you do not have it.',
    'Never discuss any student, family, class or school that is not in the facts. Refuse anything unsafe or not about school.',
    'You cannot save or send anything. If asked to write a message, note or comment, write it as a draft for the person to check and send themselves.',
    tutor ? 'Tutor mode: guide the student step by step with questions. Never give the final answer.' : '',
    'Reply with JSON only: {"answer": string, "key": {"text": string, "percent": number|null} | null, "draft": string|null}.',
  ].filter(Boolean).join('\n');
}

export interface ProviderReply { answer: string; keyText?: string; keyPercent?: number | null; draft?: string | null }

function parseReply(text: string): ProviderReply | null {
  const m = /\{[\s\S]*\}/.exec(text);
  if (!m) return null;
  try {
    const v = JSON.parse(m[0]) as { answer?: unknown; key?: { text?: unknown; percent?: unknown } | null; draft?: unknown };
    if (typeof v.answer !== 'string' || !v.answer.trim()) return null;
    return {
      answer: v.answer.trim().slice(0, 1200),
      keyText: typeof v.key?.text === 'string' ? v.key.text.slice(0, 40) : undefined,
      keyPercent: typeof v.key?.percent === 'number' ? v.key.percent : null,
      draft: typeof v.draft === 'string' ? v.draft.slice(0, 2000) : null,
    };
  } catch {
    return null;
  }
}

/** Asks the provider. Returns null on any failure, so the caller falls back to the demo answer. */
export async function askProvider(cfg: ProviderConfig, system: string, question: string, facts: unknown,
                                  fetchFn: typeof fetch = fetch, timeoutMs = 20_000): Promise<ProviderReply | null> {
  if (cfg.name === 'demo') return null;
  const user = `Facts (JSON, from the person's own permitted data):\n${JSON.stringify(facts).slice(0, 24_000)}\n\nQuestion: ${question}`;
  const signal = AbortSignal.timeout(timeoutMs);
  try {
    if (cfg.name === 'anthropic') {
      const res = await fetchFn('https://api.anthropic.com/v1/messages', {
        method: 'POST', signal,
        headers: { 'content-type': 'application/json', 'x-api-key': cfg.key, 'anthropic-version': '2026-10-21' },
        body: JSON.stringify({ model: cfg.model, max_tokens: 1024, system, messages: [{ role: 'user', content: user }] }),
      });
      if (!res.ok) return null;
      const j = await res.json() as { stop_reason?: string; content?: { type: string; text?: string }[] };
      if (j.stop_reason === 'refusal') return null;
      return parseReply((j.content ?? []).filter((b) => b.type === 'text').map((b) => b.text ?? '').join(''));
    }
    const res = await fetchFn('https://api.x.ai/v1/chat/completions', {
      method: 'POST', signal,
      headers: { 'content-type': 'application/json', authorization: `Bearer ${cfg.key}` },
      body: JSON.stringify({ model: cfg.model, max_tokens: 1024, messages: [{ role: 'system', content: system }, { role: 'user', content: user }] }),
    });
    if (!res.ok) return null;
    const j = await res.json() as { choices?: { message?: { content?: string } }[] };
    return parseReply(j.choices?.[0]?.message?.content ?? '');
  } catch {
    return null;
  }
}
