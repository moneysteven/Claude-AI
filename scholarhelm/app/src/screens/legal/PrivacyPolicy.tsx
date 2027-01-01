// The Privacy Policy page (Checkpoint 7): public, works signed out, linked
// from the sign-in footer, Settings, Privacy and the Delete my account sheet.
// The words come from legal/privacy-policy.json, the same source as the
// static public/legal/privacy-policy.html the store listings link to.
import { useLocation, useNavigate } from 'react-router';
import { Alert } from '../../design';
import { AuthLayout } from '../../auth/AuthLayout';
import { POLICY } from '../../legal/policy';
import { t } from '../../lib/i18n';

export default function PrivacyPolicy() {
  const navigate = useNavigate();
  const location = useLocation();
  // Back returns to the screen the policy was opened from (Privacy, Settings, the sign-in footer). Opened
  // straight from a link (no earlier screen in this visit: the router's key is "default"), it goes to
  // sign-in, which sends a signed-in person on to their Home (decision 365).
  const back = () => {
    if (location.key !== 'default') navigate(-1);
    else navigate('/sign-in');
  };
  return (
    <AuthLayout title={POLICY.title} intro={`${POLICY.draftDate}. ${POLICY.effective}.`} wide onBack={back}>
      <div className="space-y-6" data-privacy-policy="">
        <Alert tone="warning" title={t('policy.draftTitle')}>{POLICY.banner}</Alert>
        {POLICY.sections.map((s) => (
          <section key={s.id} id={s.id} aria-labelledby={`pp-${s.id}`} className="space-y-2">
            <h2 id={`pp-${s.id}`} className="text-title-sm font-semibold">{s.heading}</h2>
            {(s.paragraphs ?? []).map((p, i) => <p key={`p${i}`}>{p}</p>)}
            {s.list?.length ? <ul className="list-disc space-y-2 pl-6">{s.list.map((p, i) => <li key={i}>{p}</li>)}</ul> : null}
            {(s.after ?? []).map((p, i) => <p key={`a${i}`}>{p}</p>)}
          </section>
        ))}
        <p className="text-caption text-ink-600">{t('policy.staticNote')}</p>
      </div>
    </AuthLayout>
  );
}
