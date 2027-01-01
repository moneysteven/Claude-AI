// Helm AI (29 December 2026): sends the app's Helm AI calls to HELM_URL when it is set (a separately
// served copy of the `helm` Edge Function), and can hold an answer back to test the Stop button.
import type { BrowserContext } from '@playwright/test';

const HELM_URL = process.env.HELM_URL;

export async function helmRoute(ctx: BrowserContext, delayMs = 0) {
  if (!HELM_URL && !delayMs) return;
  await ctx.route('**/functions/v1/helm', async (route) => {
    if (delayMs && route.request().method() === 'POST') await new Promise((r) => setTimeout(r, delayMs));
    const res = await route.fetch(HELM_URL ? { url: HELM_URL } : {}).catch(() => null);
    if (res) await route.fulfill({ response: res }).catch(() => undefined);
    else await route.abort().catch(() => undefined);
  });
}
