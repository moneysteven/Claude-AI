// Decides what a person sees, in this order:
//   not signed in -> sign in; reset link -> new password;
//   authenticator needed -> set up or confirm;
//   privacy notice not read -> read it; several roles -> choose one;
//   first time in this role -> short guide; then the app.
import { lazy, type ReactNode } from 'react';
import { Navigate, useLocation } from 'react-router';
import { Alert, Button, Skeleton } from '../design';
import { AuthLayout } from './AuthLayout';
import { LockScreen } from './PhoneLock';
import { mfaRequired, useAuth } from './AuthProvider';

// First-run and authenticator screens are seen rarely, so they are
// downloaded only when needed (App wraps the Gate in Suspense).
const ChooseRole = lazy(() => import('./FirstRun').then((m) => ({ default: m.ChooseRole })));
const Guide = lazy(() => import('./FirstRun').then((m) => ({ default: m.Guide })));
const NoAccess = lazy(() => import('./FirstRun').then((m) => ({ default: m.NoAccess })));
const PrivacyFirstRun = lazy(() => import('./FirstRun').then((m) => ({ default: m.PrivacyFirstRun })));
const MfaSetup = lazy(() => import('./MfaScreens').then((m) => ({ default: m.MfaSetup })));
const MfaVerify = lazy(() => import('./MfaScreens').then((m) => ({ default: m.MfaVerify })));
const ResetPassword = lazy(() => import('./PasswordScreens').then((m) => ({ default: m.ResetPassword })));

export function Gate({ children }: { children: ReactNode }) {
  const auth = useAuth();
  const location = useLocation();

  if (!auth.ready) {
    return (
      <div className="mx-auto max-w-md p-6">
        <Skeleton lines={3} label="Opening ScholarHelm JA" />
      </div>
    );
  }
  // A phone with a PIN: the saved sign-in waits, sealed, for the PIN or Face ID.
  if (!auth.session && auth.pinLocked) return <LockScreen cold onOpen={() => undefined} />;
  if (!auth.session) return <Navigate to="/sign-in" replace state={{ from: location.pathname }} />;
  if (auth.recovery) return <ResetPassword />;

  if (auth.ctxError) {
    return (
      <AuthLayout title="Something went wrong">
        <Alert tone="error" title="We could not load your account">
          Check your signal and try again.
        </Alert>
        <div className="mt-4 flex gap-2">
          <Button onClick={() => auth.refresh()}>Try again</Button>
          <Button variant="ghost" onClick={() => auth.signOut('user')}>
            Sign out
          </Button>
        </div>
      </AuthLayout>
    );
  }
  if (!auth.ctx) {
    return (
      <div className="mx-auto max-w-md p-6">
        <Skeleton lines={3} label="Loading your account" />
      </div>
    );
  }

  const ctx = auth.ctx;
  if (ctx.memberships.length === 0) return <NoAccess />;

  // Authenticator app (owner decision, 7 Dec 2026):
  // - admins, teachers, the Ministry and any extra power: at every sign-in;
  // - drivers: once per phone, which is then remembered for 30 days;
  // - families: optional, but anyone who has set it up must use it.
  const required = mfaRequired(ctx, auth.active);
  const driverOnly = ctx.memberships.every((m) => m.mfa_rule === 'once_per_phone');
  const onRememberedPhone = Boolean(ctx.remembered_phone) && (auth.active ? auth.active.mfa_rule === 'once_per_phone' : driverOnly);
  if (auth.aal.current !== 'aal2' && !onRememberedPhone) {
    if (auth.hasVerifiedFactor) return <MfaVerify />;
    if (required) return <MfaSetup required />;
  }

  if (ctx.current_privacy_notice_id && ctx.profile?.privacy_ack_notice_id !== ctx.current_privacy_notice_id) {
    return <PrivacyFirstRun />;
  }

  if (!auth.active) return <ChooseRole />;

  if (!ctx.profile?.onboarding_done.includes(auth.active.role)) return <Guide role={auth.active.role} />;

  return <>{children}</>;
}
