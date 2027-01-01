// A light tap you can feel on key taps (Checkpoint 2 of the owner's final
// locked design prompt): "use Capacitor Haptics for light feedback on key
// taps (tab changes, selecting a bus, 'Notify me', sign in success)".
//
// Capacitor Haptics (free, MIT) works inside the iPhone and Android app
// (Checkpoint 8 wraps the app). In a web browser, or anywhere the phone
// cannot do it, nothing happens and nothing is shown: a tap is never held
// up or broken by this. Reduce Motion is not a reason to skip a haptic
// (the phone has its own setting for vibration, which it applies itself).
//
// Where it is used: tab changes (shell/TabBar.tsx), switching child on the
// parent's Home (screens/home/FamilySheet.tsx, Checkpoint 3) and sign-in success
// (auth/SignIn.tsx). Ready for later checkpoints: call tap('select-bus')
// when a bus is selected on the Live Map, tap('notify-me') on
// "Notify me when Bus 9 leaves".
import { Capacitor } from '@capacitor/core';

export type TapReason = 'tab' | 'signed-in' | 'select-bus' | 'notify-me' | 'child' | 'send' | 'stop';

let last = 0;

/** One light impact. Safe to call anywhere; resolves even where haptics are not supported. */
export async function tap(_reason: TapReason = 'tab'): Promise<void> {
  // Two taps in the same instant (a double render) feel like a buzz: keep one.
  const now = Date.now();
  if (now - last < 40) return;
  last = now;
  try {
    if (!Capacitor.isNativePlatform()) return;
    const { Haptics, ImpactStyle } = await import('@capacitor/haptics');
    await Haptics.impact({ style: ImpactStyle.Light });
  } catch {
    /* not supported here: do nothing */
  }
}
