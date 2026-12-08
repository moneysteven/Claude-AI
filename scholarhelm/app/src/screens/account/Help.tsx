// Help: the role guide again, common questions and who to contact.
import { Card, PageHeader } from '../../design/v2';
import { useAuth } from '../../auth/AuthProvider';
import { GUIDES } from '../../auth/FirstRun';

const QUESTIONS: { q: string; a: string }[] = [
  { q: 'I forgot my password', a: 'On the sign-in page, tap "Forgot your password?". Students: ask your form teacher.' },
  { q: 'I lost the phone with my authenticator app', a: 'Contact the school office. They will check who you are and reset it.' },
  { q: 'Something about my child is wrong', a: 'Tell the school office, or ask for a correction from the Privacy page.' },
  { q: 'The app is slow or will not load', a: 'Check your signal. Turn on Data saver in Display and data saver. What you opened before still shows when you are offline.' },
];

export default function Help() {
  const { active } = useAuth();
  const steps = active ? GUIDES[active.role] : [];
  return (
    <>
      <PageHeader title="Help" />
      <div className="space-y-4">
        <Card title="How it works for you">
          <ol className="space-y-4">
            {steps.map((s) => (
              <li key={s.title} className="flex gap-4">
                <s.icon aria-hidden="true" className="mt-0.5 size-5 shrink-0 text-fg-2" />
                <div><p className="font-semibold">{s.title}</p><p>{s.text}</p></div>
              </li>
            ))}
          </ol>
        </Card>
        <Card title="Common questions">
          <div className="divide-y divide-rule">
            {QUESTIONS.map((x) => (
              <details key={x.q} className="py-4">
                <summary className="min-h-12 cursor-pointer font-semibold">{x.q}</summary>
                <p className="mt-2">{x.a}</p>
              </details>
            ))}
          </div>
        </Card>
        <Card title="Contact">
          <p>Your school office is the first place to ask.</p>
          <p className="mt-2">App support: [Owner to fill in: support contact]</p>
        </Card>
      </div>
    </>
  );
}
