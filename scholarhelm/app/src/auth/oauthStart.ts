// Google and Apple sign-in, started from the sign-in screen and from
// "Confirm it's you" in Delete my account. On the website the page goes to
// Google or Apple and comes back to /sign-in. Inside the iPhone and Android
// app (Checkpoint 8) the page opens in the phone's browser sheet, because
// Google refuses sign-in inside an app's web view, and comes back through
// jm.scholarhelm.app://sign-in (lib/native.ts hands it to /sign-in).
import { supabase } from '../lib/supabase';
import { isNativeApp, oauthRedirectTo, openInBrowserSheet } from '../lib/native';

export async function startOAuth(provider: 'google' | 'apple'): Promise<{ error: unknown | null }> {
  const native = isNativeApp();
  const { data, error } = await supabase.auth.signInWithOAuth({
    provider,
    options: { redirectTo: oauthRedirectTo(native), skipBrowserRedirect: native },
  });
  if (error) return { error };
  if (native) {
    if (!data?.url) return { error: new Error('No sign-in address') };
    try {
      await openInBrowserSheet(data.url);
    } catch (e) {
      return { error: e };
    }
  }
  return { error: null };
}
