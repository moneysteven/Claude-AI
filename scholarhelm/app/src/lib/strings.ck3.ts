// English lines for Checkpoint 3 of the owner's final locked design prompt
// (Sunday 27 December 2026): the parent's Home ("The Living School Day"), the
// avatar sheet, the Notes tab and the parent dock. Merged into EN in
// strings.en.ts. Times on these screens are written "10:15 AM", as in the
// owner's locked design (decision 169).
export const CK3_EN = {
  // Header pills
  'day.childPill': '{name} · Gr {grade}',
  'day.childPillNoGrade': '{name}',
  'day.childPillName': '{name}, ',
  'day.childPillHint': '. Switch child, settings and more',
  'day.schoolPillLabel': 'School: {school}',

  // The arc
  'day.arcLabel': 'School day from {start} to {end}. Now {now}.',
  'day.arcNoTimes': 'School day times are not set yet.',
  'day.arcNoSchool': 'No school today.',

  // Pills (always the word with the colour)
  'day.pill.present': 'Present · On time',
  'day.pill.late': 'Late · {n} min',
  'day.pill.lateNoMins': 'Late',
  'day.pill.absent': 'Absent',
  'day.pill.excused': 'Excused absence',
  'day.pill.before': 'Before school',
  'day.pill.waiting': 'Register not taken yet',
  'day.pill.after': "School's out",
  'day.pill.noSchool': 'No school today',
  'day.pill.schoolDay': 'School day',
  // The shorter pill words for a narrow phone, when the full one cannot fit inside the arc.
  'day.pillShort.present': 'Present',
  'day.pillShort.excused': 'Excused',
  'day.pillShort.waiting': 'No register yet',
  'day.pillTimeRegister': 'Register taken at {time}',
  'day.pillTimeMarked': 'Marked late at {time}',
  'day.pillTimeStarts': 'School starts at {time}',
  'day.pillTimeEnded': 'Dismissed at {time}',

  // Headlines
  'day.head.present': 'Safe in class',
  'day.head.late': 'Arrived late',
  'day.head.absent': 'Not in school today',
  'day.head.excused': 'Off school today',
  'day.head.before': 'Not at school yet',
  'day.head.waiting': 'School has started',
  'day.head.after': "School's out",
  'day.head.noSchool': 'No school today',
  'day.head.unknown': 'Times not set yet',

  // Lines under the headline
  'day.lesson': '{subject}\u00a0·\u00a0{room}', // no-break spaces: the dot never starts or ends a line
  'day.lessonNoRoom': '{subject}',
  'day.next': 'Next: {subject} at {time}',
  'day.first': 'First: {subject} at {time}',
  'day.noMoreLessons': 'No more lessons today',
  'day.allClear': 'All clear today',
  'day.lateLine': 'Marked {n} minutes late at registration',
  'day.lateLineNoMins': 'Marked late at registration',
  'day.absentLine': 'Marked absent at registration',
  'day.absentAction': 'Send an absence note',
  'day.excusedLine': 'The school has accepted the absence',
  'day.beforeLine': 'The register is taken in class',
  'day.waitingLine': 'The register shows here once the teacher takes it',
  'day.dismissed': 'Dismissed at {time}',
  'day.after.present': 'Present today',
  'day.after.late': 'Late today, {n} min',
  'day.after.lateNoMins': 'Late today',
  'day.after.absent': 'Absent today',
  'day.after.excused': 'Excused today',
  'day.after.none': 'No register today',
  'day.weekend': "It's the weekend",
  'day.termBreak': 'Between terms',
  'day.backOn': 'Back on {date}',
  'day.unknownLine': 'The school has not added the timetable for this day',

  // Note card and bus strip
  'day.noteBy': '{teacher}',
  'day.noteSubject': '{subject}',
  'day.notePrefix': 'Latest note: ',
  'day.openNotes': '. Open Notes',
  'day.noNotes': 'No notes from teachers yet',
  'day.busDeparts': 'Departs {time}',
  'day.busLabel': '{bus}, {detail}. Open the map',
  'day.bus.scheduled': 'Scheduled',
  'day.bus.onTime': 'On time',
  'day.bus.late': 'About {n} min late',
  'day.bus.completed': 'Finished',
  'day.bus.cancelled': 'Cancelled today',

  // Quiet rows under the arc
  'day.thingsToDo.one': '1 thing to do',
  'day.thingsToDo.other': '{n} things to do',
  'day.thingsTitle': 'Things to do',

  // The avatar sheet
  'sheet.title': 'Your family',
  'sheet.children': 'Children',
  'sheet.switchTo': 'Switch to {name}',
  'sheet.current': '{name}, showing now',
  'sheet.forChild': 'For {name}',
  'sheet.account': 'Account',
  'sheet.attendance': 'Attendance',
  'sheet.messages': 'Messages',
  'sheet.timetable': 'Timetable',
  'sheet.marks': 'Marks',
  'sheet.report': 'Term report',
  'sheet.fees': 'Fees',
  'sheet.alerts': 'Alerts from the school',
  'sheet.alertsUnread.one': 'Alerts from the school, 1 new',
  'sheet.alertsUnread.other': 'Alerts from the school, {n} new',
  'sheet.more': 'Settings and more',
  'sheet.settings': 'Settings',
  'sheet.signOut': 'Sign out',
  'sheet.done': 'Done',

  // The Notes tab
  'notes.title': 'Notes',
  'notes.fromTeachers': 'From teachers',
  'notes.none': 'No notes from teachers yet',
  'notes.noneBody': 'When a teacher writes a comment on a mark or a progress report, it shows here.',
  'notes.messages': 'Messages',
  'notes.messagesDetail': 'Write to the school and read replies',
  'notes.notices': 'Notices',
  'notes.noticesDetail': 'News from the school',
  'notes.alerts': 'Alerts from the school',
  'notes.alertsDetail': 'Absences, bus and urgent news',
  'notes.at': '{date}, {time}',
} as const;
