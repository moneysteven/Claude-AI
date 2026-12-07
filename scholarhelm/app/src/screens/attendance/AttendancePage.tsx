// /attendance: parents see their children; the school office reviews notes
// and opens any class register.
import { useAuth } from '../../auth/AuthProvider';
import { AbsenceNotesReview } from './AbsenceNotes';
import { FamilyAttendance } from './FamilyAttendance';
import { RegisterHome } from './Register';

export default function AttendancePage() {
  const { active } = useAuth();
  if (active?.role === 'parent') return <FamilyAttendance />;
  return (
    <>
      <RegisterHome />
      <div className="mt-4">
        <AbsenceNotesReview />
      </div>
    </>
  );
}

