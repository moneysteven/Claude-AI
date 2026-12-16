// Decides what a person sees, in this order:
//   unlock on -> Face ID or fingerprint first; not signed in -> sign in; reset link -> new password;
//   authenticator needed -> set up or confirm;
//   privacy notice not read -> read it; several roles -> choose one;
//   first time in this role -> short guide; then the app.
import { lazy, Suspense, type ReactNode } from 'react';
import { Navigate, useLocation } from 'react-router';
import { Alert, Button, Skeleton } from '../design';
import { AuthLayout } from './AuthLayout';
import { mfaRequired, useAuth } from './AuthProvider';
import { t } from '../lib/i18n';

// First-run and authenticator screens are seen rarely, so they are
// downloaded only when needed (App wraps the Gate in Suspense).
const ChooseRole = lazy(() => import('./FirstRun').then((m) => ({ default: m.ChooseRole })));
const Guide = lazy(() => import('./FirstRun').then((m) => ({ default: m.Guide })));
const NoAccess = lazy(() => import('./FirstRun').then((m) => ({ default: m.NoAccess })));
const PrivacyFirstRun = lazy(() => import('./FirstRun').then((m) => ({ default: m.PrivacyFirstRun })));
const MfaSetup = lazy(() => import('./MfaScreens').then((m) => ({ default: m.MfaSetup })));
const MfaVerify = lazy(() => import('./MfaScreens').then((m) => ({ default: m.MfaVerify })));
const UnlockScreen = lazy(() => import('./UnlockScreens').then((m) => ({ default: m.UnlockScreen })));
const UnlockOffer = lazy(() => import('./UnlockScreens').then((m) => ({ default: m.UnlockOffer })));
const ResetPassword = lazy(() => import('./PasswordScreens').then((m) => ({ default: m.ResetPassword })));
const BackupCodesScreen = lazy(() => import('./MfaScreens').then((m) => ({ default: m.BackupCodesScreen })));

export function Gate({ children }: { children: ReactNode }) {
  const auth = useAuth();
  const location = useLocation();

  if (!auth.ready) {
    return (
      <div className="mx-auto max-w-md p-6">
        <Skeleton lines={3} label={t('sGate.openingScholarhelmJa')} />
      </div>
    );
  }
  // Face ID or fingerprint unlock is on: nothing opens until the phone has checked the person.
  if (!auth.session && auth.locked) return <UnlockScreen />;
  if (!auth.session) return <Navigate to="/sign-in" replace state={{ from: location.pathname }} />;
  if (auth.recovery) return <ResetPassword />;
  // Backup codes just made (after setting up the authenticator, or "Make new backup codes"): shown once.
  if (auth.backupCodes) return <BackupCodesScreen codes={auth.backupCodes} />;

  if (auth.ctxError) {
    return (
      <AuthLayout title={t('sGate.somethingWentWrong')}>
        <Alert tone="error" title={t('sGate.weCouldNotLoad')}>
          {t('sGate.checkYourSignalAnd')}
        </Alert>
        <div className="mt-4 flex gap-2">
          <Button onClick={() => auth.refresh()}>{t('sGate.tryAgain')}</Button>
          <Button variant="ghost" onClick={() => auth.signOut('user')}>
            {t('shell.signOut')}
          </Button>
        </div>
      </AuthLayout>
    );
  }
  if (!auth.ctx) {
    return (
      <div className="mx-auto max-w-md p-6">
        <Skeleton lines={3} label={t('sGate.loadingYourAccount')} />
      </div>
    );
  }

  const ctx = auth.ctx;
  if (ctx.memberships.length === 0) return <NoAccess />;

  // Authenticator app (owner, 15 December 2026):
  // - staff (admins, teachers, drivers, the Ministry, any extra power) must
  //   have one, and type its code on the first sign-in on a new device;
  // - families: optional, but anyone who has set it up uses it the same way.
  // A device the server trusts (ctx.mfa, decided by the server from its own
  // records, lib/trustedDevice.ts) needs no code. Staff still need an
  // authenticator set up: a trusted device does not count without one.
  const required = mfaRequired(ctx, auth.active);
  const confirmed = auth.aal.current === 'aal2' || (ctx.mfa === true && auth.hasVerifiedFactor);
  if (!confirmed) {
    if (auth.hasVerifiedFactor) return <MfaVerify />;
    if (required) return <MfaSetup required />;
  }

  if (ctx.current_privacy_notice_id && ctx.profile?.privacy_ack_notice_id !== ctx.current_privacy_notice_id) {
    return <PrivacyFirstRun />;
  }

  if (!auth.active) return <ChooseRole />;

  if (!ctx.profile?.onboarding_done.includes(auth.active.role)) return <Guide role={auth.active.role} />;

  return (
    <>
      {children}
      <Suspense fallback={null}><UnlockOffer /></Suspense>
    </>
  );
}
