// Every address in the app. Signed-in screens sit inside the Gate
// (sign-in, authenticator, privacy notice, role, guide) and the shell.
import { lazy, Suspense } from 'react';
import { Navigate, Route, Routes, useLocation } from 'react-router';
import { Skeleton } from './design';
import { Gate } from './auth/Gate';
import { SignIn } from './auth/SignIn';
import { useAuth } from './auth/AuthProvider';
import { AppShell } from './shell/AppShell';
import { QuickLockGate } from './auth/QuickLock';
import { HelmLauncher } from './helm/HelmLauncher';
import { allowedPaths } from './lib/nav';
import { configured } from './lib/supabase';
import { Today } from './screens/Today';
const More = lazy(() => import('./screens/account/More').then((m) => ({ default: m.More })));
import { NotFound } from './screens/Placeholders';
import { NotConfigured } from './screens/NotConfigured';

// Less-used screens load only when opened (keeps the first download small).
const ForgotPassword = lazy(() => import('./auth/PasswordScreens').then((m) => ({ default: m.ForgotPassword })));
const ResetPassword = lazy(() => import('./auth/PasswordScreens').then((m) => ({ default: m.ResetPassword })));
const Settings = lazy(() => import('./screens/account/Settings'));
const Devices = lazy(() => import('./screens/account/Devices'));
const Security = lazy(() => import('./screens/account/Security'));
const Privacy = lazy(() => import('./screens/account/Privacy'));
const Help = lazy(() => import('./screens/account/Help'));
const About = lazy(() => import('./screens/account/About'));
const Notifications = lazy(() => import('./screens/account/Notifications'));
const SwitchRole = lazy(() => import('./screens/account/SwitchRole'));
const AttendancePage = lazy(() => import('./screens/attendance/AttendancePage'));
const RegisterHome = lazy(() => import('./screens/attendance/Register').then((m) => ({ default: m.RegisterHome })));
const TakeRegister = lazy(() => import('./screens/attendance/Register').then((m) => ({ default: m.TakeRegister })));
const ClassesHome = lazy(() => import('./screens/grades/Classes').then((m) => ({ default: m.ClassesHome })));
const SubjectAssessments = lazy(() => import('./screens/grades/Classes').then((m) => ({ default: m.SubjectAssessments })));
const EnterMarks = lazy(() => import('./screens/grades/Classes').then((m) => ({ default: m.EnterMarks })));
const Homework = lazy(() => import('./screens/learning/Homework'));
const Timetable = lazy(() => import('./screens/learning/Timetable'));
const Notices = lazy(() => import('./screens/learning/Notices'));
// Checkpoint 5: /marks is the Progress screen (parents' Progress tab; students from Me).
const Marks = lazy(() => import('./screens/progress/Progress'));
const Progress = lazy(() => import('./screens/primary/Progress'));
const Overview = lazy(() => import('./screens/primary/Overview'));
const MessagesHome = lazy(() => import('./screens/messages/Messages').then((m) => ({ default: m.MessagesHome })));
const NewConversation = lazy(() => import('./screens/messages/Messages').then((m) => ({ default: m.NewConversation })));
const Conversation = lazy(() => import('./screens/messages/Messages').then((m) => ({ default: m.Conversation })));
const LiveMap = lazy(() => import('./screens/bus/LiveMap'));
const BoardPack = lazy(() => import('./screens/boardpack/BoardPack'));
const AlertsHome = lazy(() => import('./screens/alerts/Alerts'));
const SendBroadcast = lazy(() => import('./screens/alerts/Broadcast').then((m) => ({ default: m.SendBroadcast })));
const BroadcastStatus = lazy(() => import('./screens/alerts/Broadcast').then((m) => ({ default: m.BroadcastStatus })));
const BroadcastView = lazy(() => import('./screens/alerts/Broadcast').then((m) => ({ default: m.BroadcastView })));
const Fees = lazy(() => import('./screens/fees/Fees'));
const Notes = lazy(() => import('./screens/notes/Notes'));
const StudentFees = lazy(() => import('./screens/fees/Fees').then((m) => ({ default: m.StudentFees })));
const Welfare = lazy(() => import('./screens/welfare/Welfare'));
const People = lazy(() => import('./screens/people/People'));
const InvitePerson = lazy(() => import('./screens/people/Invite'));
const AddStudent = lazy(() => import('./screens/people/AddStudent'));
const ImportPeople = lazy(() => import('./screens/people/Import'));
const LinkSlip = lazy(() => import('./screens/people/LinkSlip'));
const SetUp = lazy(() => import('./auth/SetUp'));
// Checkpoint 7: the public Privacy Policy (works signed out).
const PrivacyPolicy = lazy(() => import('./screens/legal/PrivacyPolicy'));
const CalendarPage = lazy(() => import('./screens/life/Calendar'));
const Slips = lazy(() => import('./screens/life/Slips'));
const Meetings = lazy(() => import('./screens/life/Meetings'));
// Stage 2, Checkpoint 3 (1 January 2027).
const Supplies = lazy(() => import('./screens/life/Supplies'));
const IdCard = lazy(() => import('./screens/life/IdCard'));
const Revision = lazy(() => import('./screens/life/Revision'));
const Summary = lazy(() => import('./screens/life/Summary'));
const Report = lazy(() => import('./screens/life/Report'));
const Search = lazy(() => import('./screens/life/Search'));
const SchoolSettings = lazy(() => import('./screens/account/SchoolSettings'));
// Friday 1 January 2027 (owner): School setup (uniform, booklist, exam topics, lost cards) and Check an ID code.
const SchoolSetup = lazy(() => import('./screens/account/SchoolSetup'));
const CheckId = lazy(() => import('./screens/people/CheckId'));
// 30 December 2026: the school admin's exact gate pin (from School settings and the Map).
const GatePin = lazy(() => import('./screens/account/GatePin'));
// Stage 3 (Helm AI): the school's documents for everyone there, and School knowledge for the admin.
const SchoolInfo = lazy(() => import('./helm/SchoolInfo'));
const KnowledgeAdmin = lazy(() => import('./helm/KnowledgeAdmin'));
const HelmAdmin = lazy(() => import('./helm/HelmAdmin'));
const HelmCustomise = lazy(() => import('./helm/HelmCustomise'));
const MinistryAttendance = lazy(() => import('./screens/home/MinistryAttendance'));
const MinistrySchools = lazy(() => import('./screens/home/MinistrySchools'));
const Sba = lazy(() => import('./screens/academics/Sba'));
const SbaGrid = lazy(() => import('./screens/academics/Sba').then((m) => ({ default: m.SbaGrid })));
const Study = lazy(() => import('./screens/academics/Study'));
const Merits = lazy(() => import('./screens/academics/Merits'));
const EarlyWarning = lazy(() => import('./screens/academics/EarlyWarning'));
// 28 December 2026: QR parent linking (parents only).
const MyChildren = lazy(() => import('./screens/children/MyChildren'));
const AddChild = lazy(() => import('./screens/children/AddChild'));
// 28 December 2026: Bus settings and the school admin's buses, trackers and routes.
const BusSettings = lazy(() => import('./screens/bus/admin/BusSettings'));
const Buses = lazy(() => import('./screens/bus/admin/Buses'));
const BusDetail = lazy(() => import('./screens/bus/admin/Buses').then((m) => ({ default: m.BusDetail })));
const RouteEditor = lazy(() => import('./screens/bus/admin/RouteEditor'));
// Development only: the design check page (not in the phone build).
const Gallery = import.meta.env.DEV ? lazy(() => import('./design/Gallery')) : null;

/** Stops a role opening another role's pages by typing the address. */
function RoleRoute({ path, children }: { path: string; children: React.ReactNode }) {
  const { active } = useAuth();
  const location = useLocation();
  if (!active) return null;
  if (!allowedPaths(active.role).includes(path)) return <NotFound path={location.pathname} />;
  return <>{children}</>;
}

/** "Bus settings": the school's page for its admins; for a family, their own bus switch in Settings. */
function BusSettingsRoute({ children }: { children: React.ReactNode }) {
  const { active } = useAuth();
  if (active && (active.role === 'parent' || active.role === 'student')) return <Navigate to="/settings#bus" replace />;
  return <>{children}</>;
}

export function App() {
  if (!configured) return <NotConfigured />;
  const wrap = (path: string, el: React.ReactNode) => (
    <RoleRoute path={path}>
      <Suspense fallback={<Skeleton lines={4} />}>{el}</Suspense>
    </RoleRoute>
  );
  return (
    <Routes>
      <Route path="/sign-in" element={<SignIn />} />
      {Gallery && <Route path="/design-check" element={<Suspense fallback={null}><Gallery /></Suspense>} />}
      <Route path="/forgot-password" element={<Suspense fallback={<Skeleton />}><ForgotPassword /></Suspense>} />
      <Route path="/reset-password" element={<Suspense fallback={<Skeleton />}><ResetPassword /></Suspense>} />
      <Route path="/set-up" element={<Suspense fallback={<Skeleton />}><SetUp /></Suspense>} />
      <Route path="/privacy-policy" element={<Suspense fallback={<Skeleton />}><PrivacyPolicy /></Suspense>} />
      <Route
        element={
          <Suspense fallback={<div className="mx-auto max-w-md p-6"><Skeleton lines={3} /></div>}>
            <Gate>
              {/* Checkpoint 3 (1 January 2027): the optional shared-phone quick lock (a PIN on this phone). */}
              <QuickLockGate><AppShell /></QuickLockGate>
              {/* 29 December 2026: Helm AI, the school assistant (its own checkpoint). */}
              <HelmLauncher />
            </Gate>
          </Suspense>
        }
      >
        <Route path="/" element={<Navigate to="/today" replace />} />
        <Route path="/today" element={<Today />} />
        <Route path="/more" element={<Suspense fallback={<Skeleton lines={4} />}><More /></Suspense>} />
        <Route path="/me" element={wrap('/me', <More />)} />
        <Route path="/settings" element={wrap('/settings', <Settings />)} />
        <Route path="/settings/devices" element={wrap('/settings/devices', <Devices />)} />
        <Route path="/settings/security" element={wrap('/settings/security', <Security />)} />
        <Route path="/settings/helm-customise" element={wrap('/settings/helm-customise', <HelmCustomise />)} />
        <Route path="/privacy" element={wrap('/privacy', <Privacy />)} />
        <Route path="/help" element={wrap('/help', <Help />)} />
        <Route path="/about" element={wrap('/about', <About />)} />
        <Route path="/notifications" element={wrap('/notifications', <Notifications />)} />
        <Route path="/switch-role" element={<Suspense fallback={<Skeleton />}><SwitchRole /></Suspense>} />
        <Route path="/attendance" element={wrap('/attendance', <AttendancePage />)} />
        <Route path="/register" element={wrap('/register', <RegisterHome />)} />
        <Route path="/register/:classId" element={wrap('/register', <TakeRegister />)} />
        <Route path="/classes" element={wrap('/classes', <ClassesHome />)} />
        <Route path="/classes/:csId" element={wrap('/classes', <SubjectAssessments />)} />
        <Route path="/classes/:csId/:assessmentId" element={wrap('/classes', <EnterMarks />)} />
        <Route path="/homework" element={wrap('/homework', <Homework />)} />
        <Route path="/timetable" element={wrap('/timetable', <Timetable />)} />
        <Route path="/notices" element={wrap('/notices', <Notices />)} />
        <Route path="/marks" element={wrap('/marks', <Marks />)} />
        <Route path="/progress" element={wrap('/progress', <Progress />)} />
        <Route path="/overview" element={wrap('/overview', <Overview />)} />
        <Route path="/messages" element={wrap('/messages', <MessagesHome />)} />
        <Route path="/messages/new" element={wrap('/messages', <NewConversation />)} />
        <Route path="/messages/:id" element={wrap('/messages', <Conversation />)} />
        <Route path="/bus" element={wrap('/bus', <LiveMap />)} />
        <Route path="/board-pack" element={wrap('/board-pack', <BoardPack />)} />
        <Route path="/bus-settings" element={<BusSettingsRoute>{wrap('/bus-settings', <BusSettings />)}</BusSettingsRoute>} />
        <Route path="/buses" element={wrap('/buses', <Buses />)} />
        <Route path="/buses/:busId" element={wrap('/buses', <BusDetail />)} />
        <Route path="/buses/:busId/routes/:routeId" element={wrap('/buses', <RouteEditor />)} />
        <Route path="/ministry/attendance" element={wrap('/ministry/attendance', <MinistryAttendance />)} />
        <Route path="/ministry/schools" element={wrap('/ministry/schools', <MinistrySchools />)} />
        <Route path="/alerts" element={wrap('/alerts', <AlertsHome />)} />
        <Route path="/alerts/broadcast" element={wrap('/alerts', <SendBroadcast />)} />
        <Route path="/alerts/broadcast/:id" element={wrap('/alerts', <BroadcastStatus />)} />
        <Route path="/broadcast/:id" element={wrap('/broadcast', <BroadcastView />)} />
        <Route path="/notes" element={wrap('/notes', <Notes />)} />
        <Route path="/fees" element={wrap('/fees', <Fees />)} />
        <Route path="/fees/:studentId" element={wrap('/fees', <StudentFees />)} />
        <Route path="/welfare" element={wrap('/welfare', <Welfare />)} />
        <Route path="/people" element={wrap('/people', <People />)} />
        <Route path="/calendar" element={wrap('/calendar', <CalendarPage />)} />
        <Route path="/slips" element={wrap('/slips', <Slips />)} />
        <Route path="/meetings" element={wrap('/meetings', <Meetings />)} />
        <Route path="/supplies" element={wrap('/supplies', <Supplies />)} />
        <Route path="/id-card" element={wrap('/id-card', <IdCard />)} />
        <Route path="/revision" element={wrap('/revision', <Revision />)} />
        <Route path="/summary" element={wrap('/summary', <Summary />)} />
        <Route path="/report" element={wrap('/report', <Report />)} />
        <Route path="/search" element={wrap('/search', <Search />)} />
        <Route path="/people/invite" element={wrap('/people/invite', <InvitePerson />)} />
        <Route path="/people/add-student" element={wrap('/people/add-student', <AddStudent />)} />
        <Route path="/people/import" element={wrap('/people/import', <ImportPeople />)} />
        <Route path="/people/link-slip" element={wrap('/people/link-slip', <LinkSlip />)} />
        <Route path="/school-settings" element={wrap('/school-settings', <SchoolSettings />)} />
        <Route path="/school-setup" element={wrap('/school-setup', <SchoolSetup />)} />
        <Route path="/check-id" element={wrap('/check-id', <CheckId />)} />
        <Route path="/school-settings/gate-pin" element={wrap('/school-settings/gate-pin', <GatePin />)} />
        <Route path="/school-info" element={wrap('/school-info', <SchoolInfo />)} />
        <Route path="/school-knowledge" element={wrap('/school-knowledge', <KnowledgeAdmin />)} />
        <Route path="/helm-ai" element={wrap('/helm-ai', <HelmAdmin />)} />
        <Route path="/sba" element={wrap('/sba', <Sba />)} />
        <Route path="/sba/:id" element={wrap('/sba/:id', <SbaGrid />)} />
        <Route path="/study" element={wrap('/study', <Study />)} />
        <Route path="/merits" element={wrap('/merits', <Merits />)} />
        <Route path="/early-warning" element={wrap('/early-warning', <EarlyWarning />)} />
        <Route path="/children" element={wrap('/children', <MyChildren />)} />
        <Route path="/children/add" element={wrap('/children/add', <AddChild />)} />
        <Route path="*" element={<NotFound />} />
      </Route>
    </Routes>
  );
}
