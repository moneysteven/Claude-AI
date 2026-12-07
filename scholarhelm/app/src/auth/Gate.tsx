// Decides what a person sees, in this order:
//   not signed in -> sign in; reset link -> new password;
//   authenticator needed -> set up or confirm;
//   privacy notice not read -> read it; several roles -> choose one;
//   first time in this role -> short guide; then the app.
import { lazy, useState, type ReactNode } from 'react';
import { Navigate, useLocation } from 'react-router';
import { Alert, Button, Skeleton } from '../design';
import { AuthLayout } from './AuthLayout';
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

const MFA_SKIP_KEY = 'scholarhelm-mfa-later';

export function Gate({ children }: { children: ReactNode }) {
  const auth = useAuth();
  const location = useLocation();
  const [skippedMfa, setSkippedMfa] = useState<boolean>(() => {
    try {
      return sessionStorage.getItem(MFA_SKIP_KEY) === '1';
    } catch {
      return false;
    }
  });

  if (!auth.ready) {
    return (
      <div className="mx-auto max-w-md p-6">
        <Skeleton lines={3} label="Opening ScholarHelm JA" />
      </div>
    );
  }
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

  // Authenticator app: required for some roles; anyone who has set it up must use it.
  const required = mfaRequired(ctx, auth.active);
  if (auth.aal.current !== 'aal2') {
    if (auth.hasVerifiedFactor) return <MfaVerify />;
    if (required) return <MfaSetup required />;
  }

  if (ctx.current_privacy_notice_id && ctx.profile?.privacy_ack_notice_id !== ctx.current_privacy_notice_id) {
    return <PrivacyFirstRun />;
  }

  if (!auth.active) return <ChooseRole />;

  // Staff without extra powers (teachers, drivers): offered once per sign-in until the owner decides
  // whether to make it required. [Owner to fill in: MFA required for teachers and drivers?]
  if (!auth.hasVerifiedFactor && !skippedMfa && (auth.active.role === 'teacher' || auth.active.role === 'driver')) {
    return (
      <MfaSetup
        required={false}
        onSkip={() => {
          try {
            sessionStorage.setItem(MFA_SKIP_KEY, '1');
          } catch {
            /* ignore */
          }
          setSkippedMfa(true);
        }}
      />
    );
  }

  if (!ctx.profile?.onboarding_done.includes(auth.active.role)) return <Guide role={auth.active.role} />;

  return <>{children}</>;
}
