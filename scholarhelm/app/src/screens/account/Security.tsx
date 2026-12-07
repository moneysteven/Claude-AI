// Change password; set up or see the authenticator code.
import { useState } from 'react';
import { ShieldCheck } from 'lucide-react';
import { Alert, Button, Card, PageHeader } from '../../design';
import { useAuth } from '../../auth/AuthProvider';
import { MfaSetup } from '../../auth/MfaScreens';
import { NewPasswordForm } from '../../auth/PasswordScreens';

export default function Security() {
  const { hasVerifiedFactor, active } = useAuth();
  const [changed, setChanged] = useState(false);
  const [setting, setSetting] = useState(false);
  const student = active?.role === 'student';
  return (
    <>
      <PageHeader title="Password and sign-in code" />
      <div className="space-y-4">
        <Card title="Change your password">
          {student ? (
            <p>Ask your form teacher or the school office to change your password.</p>
          ) : changed ? (
            <Alert tone="success" title="Password changed">Use the new password next time you sign in.</Alert>
          ) : (
            <NewPasswordForm onDone={() => setChanged(true)} />
          )}
        </Card>
        <Card title="Authenticator app code">
          {hasVerifiedFactor ? (
            <Alert tone="success" title="Switched on">
              Each time you sign in, you also type the 6-digit code from your authenticator app. Lost your phone? Contact the school office.
            </Alert>
          ) : setting ? (
            <MfaSetup embedded required={false} onSkip={() => setSetting(false)} />
          ) : (
            <div className="space-y-3">
              <p>Adds a 6-digit code from a free app such as Google Authenticator or Microsoft Authenticator. Even if someone learns your password, they cannot get in.</p>
              <Button icon={ShieldCheck} onClick={() => setSetting(true)}>Set it up</Button>
            </div>
          )}
        </Card>
      </div>
    </>
  );
}
