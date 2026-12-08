// Shown when the app was built without the Supabase address and key.
import { AuthLayout } from '../auth/AuthLayout';
import { Alert } from '../design/v2';

export function NotConfigured() {
  return (
    <AuthLayout title="Not set up yet">
      <Alert tone="warning" title="This copy of the app is not connected to a database">
        Whoever installed it needs to add VITE_SUPABASE_URL and VITE_SUPABASE_PUBLISHABLE_KEY. See
        docs/stage-3/SET-UP-YOUR-SUPABASE-PROJECT.md.
      </Alert>
    </AuthLayout>
  );
}
