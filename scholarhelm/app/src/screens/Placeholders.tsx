// Pages that arrive in Stage 5, and the "not found" page.
import { useLocation } from 'react-router';
import { Construction, MapPinOff } from 'lucide-react';
import { ButtonLink, EmptyState, PageHeader } from '../design';
import { t } from '../lib/i18n';

export function NotYet({ title }: { title: string }) {
  return (
    <>
      <PageHeader title={title} />
      <EmptyState icon={Construction} title={t('sPlaceholders.comingInTheNext')} action={<ButtonLink to="/today" variant="secondary">{t('sPlaceholders.backToToday')}</ButtonLink>}>
        {t('sPlaceholders.thisPartOfScholarhelm')}
      </EmptyState>
    </>
  );
}

export function NotFound({ path }: { path?: string }) {
  const location = useLocation();
  return (
    <>
      <PageHeader title={t('sPlaceholders.pageNotFound')} />
      <EmptyState icon={MapPinOff} title={t('sPlaceholders.thisPageIsnT')} action={<ButtonLink to="/today">{t('sPlaceholders.goToToday')}</ButtonLink>}>
        <span className="break-all">{path ?? location.pathname}</span> {t('sPlaceholders.doesNotExistOr')}
      </EmptyState>
    </>
  );
}
