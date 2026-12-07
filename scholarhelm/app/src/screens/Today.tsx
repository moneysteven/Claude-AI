// Today: the first screen for every role.
import { useAuth } from '../auth/AuthProvider';
import { AdminHome } from './home/AdminHome';
import { DriverHome } from './home/DriverHome';
import { FamilyHome } from './home/FamilyHome';
import { MinistryHome } from './home/MinistryHome';
import { StudentHome } from './home/StudentHome';
import { TeacherHome } from './home/TeacherHome';

export function Today() {
  const { active } = useAuth();
  if (!active) return null;
  const school = active.school?.id ?? null;
  switch (active.role) {
    case 'student':
      return <StudentHome />;
    case 'parent':
      return <FamilyHome />;
    case 'teacher':
      return <TeacherHome school={school} />;
    case 'school_admin':
      return <AdminHome school={school} />;
    case 'driver':
      return <DriverHome school={school} />;
    case 'ministry_viewer':
      return <MinistryHome />;
  }
}
