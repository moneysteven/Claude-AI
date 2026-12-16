// Shown when the app was built without the Supabase address and key.
import { AuthLayout } from '../auth/AuthLayout';
import { Alert } from '../design';
import { t } from '../lib/i18n';

export function NotConfigured() {
  return (
    <AuthLayout title={t('sNotConfigured.notSetUpYet')}>
      <Alert tone="warning" title={t('sNotConfigured.thisCopyOfThe')}>
        {t('sNotConfigured.whoeverInstalledItNeeds')}
      </Alert>
    </AuthLayout>
  );
}
