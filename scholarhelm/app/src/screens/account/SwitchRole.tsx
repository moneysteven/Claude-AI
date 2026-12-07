import { useNavigate } from 'react-router';
import { Card, ListRow, PageHeader } from '../../design';
import { useAuth } from '../../auth/AuthProvider';
import { ROLE_LABEL } from '../../lib/types';

export default function SwitchRole() {
  const { ctx, active, setActive } = useAuth();
  const navigate = useNavigate();
  return (
    <>
      <PageHeader title="Switch role" />
      <Card>
        <div className="divide-y divide-line">
          {(ctx?.memberships ?? []).map((m) => (
            <ListRow key={m.membership_id} title={ROLE_LABEL[m.role]} detail={m.school?.name ?? 'All schools in your area'}
              trailing={m.membership_id === active?.membership_id ? <span className="text-caption font-semibold text-helm">Current</span> : undefined}
              onClick={() => {
                setActive(m.membership_id);
                navigate('/today');
              }} />
          ))}
        </div>
      </Card>
    </>
  );
}
