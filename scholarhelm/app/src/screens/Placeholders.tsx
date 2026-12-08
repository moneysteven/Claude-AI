// Pages that arrive in Stage 5, and the "not found" page.
import { useLocation } from 'react-router';
import { Construction, MapPinOff } from 'lucide-react';
import { ButtonLink, EmptyState, PageHeader } from '../design/v2';

export function NotYet({ title }: { title: string }) {
  return (
    <>
      <PageHeader title={title} />
      <EmptyState icon={Construction} title="Coming in the next update" action={<ButtonLink to="/today" variant="secondary">Back to Today</ButtonLink>}>
        This part of ScholarHelm JA is being built. Everything on Today already works.
      </EmptyState>
    </>
  );
}

export function NotFound({ path }: { path?: string }) {
  const location = useLocation();
  return (
    <>
      <PageHeader title="Page not found" />
      <EmptyState icon={MapPinOff} title="This page isn't here" action={<ButtonLink to="/today">Go to Today</ButtonLink>}>
        <span className="break-all">{path ?? location.pathname}</span> does not exist, or it is not part of your role.
      </EmptyState>
    </>
  );
}
