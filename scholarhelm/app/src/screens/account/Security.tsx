// Change password; set up or see the authenticator code.
import { useCallback, useEffect, useState } from 'react';
import { ShieldCheck, Smartphone } from 'lucide-react';
import { Alert, Button, Card, PageHeader } from '../../design';
import { useAuth } from '../../auth/AuthProvider';
import { MfaSetup } from '../../auth/MfaScreens';
import { NewPasswordForm } from '../../auth/PasswordScreens';
import { clearPhoneSecret } from '../../lib/rememberedPhone';
import { friendlyError, supabase } from '../../lib/supabase';

interface Phone { label: string | null; created_at: string; expires_at: string }

/** Drivers: phones that skip the code for 30 days. */
function RememberedPhones({ uid }: { uid: string }) {
  const [phones, setPhones] = useState<Phone[] | null>(null);
  const [error, setError] = useState<string | null>(null);
  const [done, setDone] = useState(false);
  const load = useCallback(async () => {
    const { data, error: e } = await supabase.rpc('my_remembered_phones');
    if (e) return setError(friendlyError(e));
    setPhones((data as Phone[]) ?? []);
  }, []);
  useEffect(() => {
    void load();
  }, [load]);
  async function forget() {
    const { error: e } = await supabase.rpc('forget_my_phones');
    if (e) return setError(friendlyError(e));
    clearPhoneSecret(uid);
    setDone(true);
    await load();
  }
  return (
    <Card title="Remembered phones">
      <div className="space-y-3">
        <p>After you type the code once on a phone, that phone is remembered for 30 days, so you are not slowed down at the bus.</p>
        {phones && phones.length > 0 && (
          <ul className="list-disc pl-5">
            {phones.map((p, i) => <li key={i}>{p.label || 'Phone'}: remembered until {new Date(p.expires_at).toLocaleDateString('en-JM', { day: 'numeric', month: 'long' })}</li>)}
          </ul>
        )}
        {phones?.length === 0 && !done && <p className="text-ink-600">No phone is remembered right now.</p>}
        {done && <Alert tone="success" title="Phones forgotten">Every phone will ask for the code at the next sign-in.</Alert>}
        {error && <Alert tone="error" title="Something went wrong">{error}</Alert>}
        {phones && phones.length > 0 && <Button variant="secondary" icon={Smartphone} onClick={forget}>Forget remembered phones</Button>}
      </div>
    </Card>
  );
}

export default function Security() {
  const { hasVerifiedFactor, active, session } = useAuth();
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
        {active?.role === 'driver' && session?.user.id && <RememberedPhones uid={session.user.id} />}
      </div>
    </>
  );
}
