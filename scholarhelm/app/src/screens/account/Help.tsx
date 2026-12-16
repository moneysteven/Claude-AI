// Help: the role guide again, common questions and who to contact.
import { Card, PageHeader } from '../../design';
import { useAuth } from '../../auth/AuthProvider';
import { GUIDES } from '../../auth/FirstRun';
import { t } from '../../lib/i18n';

const QUESTIONS: { q: string; a: string }[] = [
  { q: 'I forgot my password', a: 'On the sign-in page, tap "Forgot your password?". See "Forgot your password" below. Students: ask your form teacher.' },
  { q: 'I lost the phone with my authenticator app', a: 'Contact the school office. They will check who you are and reset it.' },
  { q: 'Something about my child is wrong', a: 'Tell the school office, or ask for a correction from the Privacy page.' },
  { q: 'The app is slow or will not load', a: 'Check your signal. Turn on Data saver in Display and data saver. What you opened before still shows when you are offline.' },
];

/** Step 3 help pages: the PIN and Face ID, a forgotten password, a lost phone. */
const SAFETY: { title: string; steps: string[] }[] = [
  {
    title: 'Setting your PIN and Face ID',
    steps: [
      'Open More, then Password and sign-in code. On a phone you will see Phone PIN.',
      'Choose 6 digits that are not easy to guess. Repeats like 111111 and runs like 123456 are refused.',
      'For your safety the app asks for your password (staff: the authenticator code) first if you signed in more than 5 minutes ago.',
      'Face ID, Touch ID or fingerprint is offered on the sign-in page when your phone can do it. You can use it instead of the PIN.',
      'The PIN needs signal: the server checks it. With no signal, use your password.',
      'After 5 wrong PINs the PIN is removed and that phone is signed out. Sign in with your password and set a new PIN.',
    ],
  },
  {
    title: 'Forgot your password',
    steps: [
      'On the sign-in page, tap "Forgot your password?" and type your email address.',
      'We email you a 6-digit code. It works for 15 minutes.',
      'Type the code and a new password of at least 15 characters. A short sentence is easy to remember.',
      'Each wrong code makes you wait a little longer. After 5 wrong codes, ask for a new code.',
      'Your account is never locked. If no email comes, the school office can give you a new set-up code. Students: ask your form teacher.',
      'When the password is changed, every phone and computer using your account is signed out.',
    ],
  },
  {
    title: 'If your phone is lost or stolen',
    steps: [
      'From another phone or computer, sign in and open More, then Where you\'re signed in. Tap "Sign out everywhere".',
      'That signs out every phone and computer and removes the PIN from all of them. The saved copy on the lost phone can no longer be opened.',
      'Change your password. Staff: tell the school office, so they can reset your authenticator app if it was on that phone.',
      'If you cannot sign in anywhere, contact the school office. They will check who you are and help.',
    ],
  },
];

export default function Help() {
  const { active } = useAuth();
  const steps = active ? GUIDES[active.role] : [];
  return (
    <>
      <PageHeader title={t('auth.help')} />
      <div className="space-y-4">
        <Card title={t('sHelp.howItWorksFor')}>
          <ol className="space-y-4">
            {steps.map((s) => (
              <li key={s.title} className="flex gap-3">
                <s.icon aria-hidden="true" className="mt-0.5 size-6 shrink-0 text-helm" />
                <div><p className="font-semibold">{s.title}</p><p>{s.text}</p></div>
              </li>
            ))}
          </ol>
        </Card>
        <Card title={t('sHelp.commonQuestions')}>
          <div className="divide-y divide-line">
            {QUESTIONS.map((x) => (
              <details key={x.q} className="py-3">
                <summary className="min-h-11 cursor-pointer font-semibold">{x.q}</summary>
                <p className="mt-2">{x.a}</p>
              </details>
            ))}
          </div>
        </Card>
        <Card title={t('sHelp.keepingYourAccountSafe')}>
          <div className="divide-y divide-line">
            {SAFETY.map((x) => (
              <details key={x.title} className="py-3">
                <summary className="min-h-11 cursor-pointer font-semibold">{x.title}</summary>
                <ol className="mt-2 list-decimal space-y-1 pl-5">
                  {x.steps.map((step) => <li key={step}>{step}</li>)}
                </ol>
              </details>
            ))}
          </div>
        </Card>
        <Card title={t('sHelp.contact')}>
          <p>{t('sHelp.yourSchoolOfficeIs')}</p>
          <p className="mt-2">{t('sHelp.appSupportOwnerTo')}</p>
        </Card>
      </div>
    </>
  );
}
