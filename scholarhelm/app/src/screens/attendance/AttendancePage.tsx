// /attendance: parents see their children; the school office reviews notes
// and opens any class register.
import { useAuth } from '../../auth/AuthProvider';
import { AbsenceNotesReview } from './AbsenceNotes';
import { FamilyAttendance } from './FamilyAttendance';
import { RegisterHome } from './Register';
import { PathWatchlist } from './PathWatchlist';

export default function AttendancePage() {
  const { active } = useAuth();
  if (active?.role === 'parent') return <FamilyAttendance />;
  return (
    <>
      <RegisterHome />
      <div className="mt-4">
        <AbsenceNotesReview />
      </div>
      {/* Checkpoint 3: the PATH attendance watchlist, for the school admin. */}
      {active?.role === 'school_admin' && active.school && <div className="mt-4"><PathWatchlist schoolId={active.school.id} /></div>}
    </>
  );
}

