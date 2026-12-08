// Today: the first screen for every role. Each role's home screen is
// downloaded only when that role opens it, so a parent's phone never
// downloads the admin or Ministry screens.
import { lazy, Suspense } from 'react';
import { Skeleton } from '../design/v2';
import { useAuth } from '../auth/AuthProvider';

const AdminHome = lazy(() => import('./home/AdminHome').then((m) => ({ default: m.AdminHome })));
const DriverHome = lazy(() => import('./home/DriverHome').then((m) => ({ default: m.DriverHome })));
const FamilyHome = lazy(() => import('./home/FamilyHome').then((m) => ({ default: m.FamilyHome })));
const MinistryHome = lazy(() => import('./home/MinistryHome').then((m) => ({ default: m.MinistryHome })));
const StudentHome = lazy(() => import('./home/StudentHome').then((m) => ({ default: m.StudentHome })));
const TeacherHome = lazy(() => import('./home/TeacherHome').then((m) => ({ default: m.TeacherHome })));

function Home() {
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

export function Today() {
  return (
    <Suspense fallback={<Skeleton lines={4} />}>
      <Home />
    </Suspense>
  );
}
