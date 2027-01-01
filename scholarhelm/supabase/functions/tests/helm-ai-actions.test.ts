// Helm AI, Stage 3 Part 3 (owner's all-in-one prompt, Friday 1 January 2027): actions. Every write is
// proposed first (a confirm card), nothing is done until Confirm, it runs the app's own function with
// the person's own token, and a receipt comes back. Run with ./scripts/test-functions.sh.
import { assert, assertEquals, assertMatch } from 'jsr:@std/assert@1.0.13';
import { ask, CLASS_7A, FAMILY, JAHEIM, json, KEMAR, ok, post, SCHOOL, SCHOOL_DAY, setup, TOKEN } from './helm-fakes.ts';
import { clock, daysIn, longDay, pickTool, TOOLS, timeIn } from '../helm/tools.ts';

const WRITES = ['submit_absence_note', 'answer_permission_slip', 'book_meeting', 'set_bus_tracking', 'set_my_bus_zone', 'helm_reminder_add',
  'give_merit', 'post_notice', 'submit_register'];
const wrote = (s: ReturnType<typeof setup>) => s.calls.filter((c) => WRITES.includes(c.fn)).map((c) => c.fn);
const confirm = (role: string, id: string, fields: Record<string, unknown> = {}) => post({ confirm: id, fields, school_id: SCHOOL, role });
const cancel = (role: string, id: string) => post({ cancel: id, school_id: SCHOOL, role });

Deno.test('s3 › part 3 › registry: every tool has a name, description, inputs, roles and a risk', () => {
  const names = new Set<string>();
  for (const t of TOOLS) {
    assertMatch(t.name, /^[a-z_]{3,40}$/);
    assert(!names.has(t.name), `${t.name} is unique`);
    names.add(t.name);
    assert(t.description.length > 20, `${t.name} says what it does`);
    assert(t.roles.length > 0 && ['read', 'low', 'high'].includes(t.risk));
    assert(t.risk === 'read' || typeof t.execute === 'function', `${t.name}: a write tool has an execute step`);
    assert(t.risk !== 'read' || !t.execute, `${t.name}: a read tool never writes`);
  }
  for (const need of ['absence_note', 'permission_slip', 'book_meeting', 'reminder', 'fee_balance', 'bus_zone', 'revision_plan', 'register', 'merit',
    'class_announcement', 'follow_up', 'lesson_plan', 'school_notice', 'path_watchlist', 'principal_report']) assert(names.has(need), need);
});

Deno.test('s3 › part 3 › dates: today, tomorrow, a weekday (the next one), a date; times; the receipt clock', () => {
  assertEquals(daysIn('today', '2027-01-01'), ['2027-01-01']);
  assertEquals(daysIn('tomorrow', '2027-01-01'), ['2027-01-02']);
  assertEquals(daysIn('on Friday', '2027-01-01'), ['2027-01-08'], 'Friday said on a Friday is next Friday');
  assertEquals(daysIn('Wednesday', '2027-01-01'), ['2027-01-06']);
  assertEquals(daysIn('from 6 January to 8 Jan', '2027-01-01'), ['2027-01-06', '2027-01-08']);
  assertEquals(daysIn('CSEC is sat in May', '2027-01-01'), [], '"sat" is not Saturday');
  assertEquals(timeIn('at 5 pm'), '17:00');
  assertEquals(timeIn('7:30am'), '07:30');
  assertEquals(timeIn('no time'), null);
  assertEquals(longDay('2027-01-01'), 'Friday 1 January 2027');
  assertEquals(clock('2027-01-01T13:02:00Z'), '8:02 am');
});

Deno.test('s3 › part 3 › absence note: a confirm card first, nothing written; Confirm writes once and gives the receipt', async () => {
  const s = setup();
  const a = await json(await s.handle(ask('parent', 'Send an absence note for Kemar tomorrow, he has a fever')));
  assertEquals(a.status, 200);
  assertEquals(a.body.agent, true, 'the label reads Agent');
  assertEquals(a.body.tool, 'absence_note');
  assertEquals(a.body.action.title, 'Absence note for Kemar');
  assertEquals(a.body.action.lines, ['Saturday 2 January 2027', 'To: Democampbell (form teacher)']);
  assertEquals(a.body.action.fields[0].value, 'He has a fever.');
  assertEquals(wrote(s), [], 'nothing is saved before Confirm');
  const propose = s.calls.find((c) => c.fn === 'helm_action_propose')!;
  assertEquals(propose.token, TOKEN);
  assertEquals((propose.args.p_payload as Record<string, unknown>).student_id, KEMAR);

  const c = await json(await s.handle(confirm('parent', a.body.action.id, { reason: 'He has a fever.' })));
  assertEquals(c.status, 200);
  assertEquals(c.body.answer, 'Absence note sent to Democampbell (form teacher) · 8:02 am');
  assertEquals(c.body.receipt.at, '8:02 am');
  assertEquals(wrote(s), ['submit_absence_note']);
  const w = s.calls.find((x) => x.fn === 'submit_absence_note')!;
  assertEquals([w.args.p_student_id, w.args.p_from, w.args.p_to, w.args.p_reason, w.token], [KEMAR, '2027-01-02', '2027-01-02', 'He has a fever.', TOKEN]);

  const again = await s.handle(confirm('parent', a.body.action.id, { reason: 'x' }));
  assertEquals(again.status, 409, 'a second Confirm does nothing');
  assertEquals(wrote(s).length, 1);
});

Deno.test('s3 › part 3 › Cancel: nothing is written, and it cannot be confirmed after', async () => {
  const s = setup();
  const a = await json(await s.handle(ask('parent', 'Remind me to pay the auxiliary fee Friday')));
  assertEquals(a.body.action.lines, ['Pay the auxiliary fee.', 'Friday 8 January 2027, 7:00 am']);
  const c = await json(await s.handle(cancel('parent', a.body.action.id)));
  assertEquals([c.status, c.body.cancelled, c.body.answer], [200, true, 'Cancelled. Nothing was saved or sent.']);
  assertEquals((await s.handle(confirm('parent', a.body.action.id))).status, 409);
  assertEquals(wrote(s), []);
});

Deno.test('s3 › part 3 › permission slip: the typed name and the declaration are required on the card', async () => {
  const s = setup();
  const a = await json(await s.handle(ask('parent', "Sign Kemar's permission slip for the Hope Gardens trip")));
  assertEquals(a.body.action.risk, 'high');
  assertEquals(a.body.action.fields.map((f: { name: string }) => f.name), ['signed_name', 'declared']);
  const missing = await json(await s.handle(confirm('parent', a.body.action.id, { signed_name: 'Andrea Demofamily' })));
  assertEquals(missing.body.refused, 'action_failed');
  assertEquals(wrote(s), [], 'not sent without the declaration');
  const b = await json(await s.handle(ask('parent', "Sign Kemar's permission slip for the Hope Gardens trip")));
  const ok = await json(await s.handle(confirm('parent', b.body.action.id, { signed_name: 'Andrea Demofamily', declared: true })));
  assertEquals(ok.body.receipt.text, 'Permission slip signed for Kemar: Trip to Hope Gardens (DEMO)');
  const w = s.calls.find((x) => x.fn === 'answer_permission_slip')!;
  assertEquals([w.args.p_student, w.args.p_yes, w.args.p_signed_name, w.args.p_declared], [KEMAR, true, 'Andrea Demofamily', true]);
});

Deno.test('s3 › part 3 › parent tools: meeting, bus alerts, fee balance; a child with two children asks which', async () => {
  const s = setup();
  const m = await json(await s.handle(ask('parent', 'Book a meeting with Jaheim\'s teacher on Thursday at 3:15 pm')));
  assertEquals(m.body.action.lines[0], 'Thursday 7 January 2027, 3:15 pm (15 minutes)');
  const mc = await json(await s.handle(confirm('parent', m.body.action.id)));
  assertEquals(mc.body.receipt.text, 'Meeting booked with Marcia Democampbell, Thursday 7 January 2027 at 3:15 pm');
  assertEquals(s.calls.find((x) => x.fn === 'book_meeting')!.args.p_student, JAHEIM);
  const off = await json(await s.handle(ask('parent', 'Turn off my bus alerts')));
  assertEquals(off.body.action.title, 'Switch off bus alerts');
  await s.handle(confirm('parent', off.body.action.id));
  assertEquals(s.calls.find((x) => x.fn === 'set_bus_tracking')!.args.p_on, false);
  const fee = await json(await s.handle(ask('parent', "What is Jaheim's fee balance?")));
  assertEquals(fee.body.answer, "Jaheim's balance is J$10,000 (charged J$22,000, paid J$12,000). Last payment: J$12,000 on Monday 21 September 2026, receipt DHS-000002.");
  assertEquals(fee.body.agent, true);
  assertEquals(fee.body.action, undefined, 'a read needs no confirm');
  const which = await json(await s.handle(ask('parent', 'Send an absence note for today, sick')));
  assertMatch(which.body.answer, /^Which child is this for\? Say their name: Jaheim or Kemar\.$/);
});

Deno.test('s3 › part 3 › teacher tools: merit, class announcement (scheduled), register on a school day, follow-up list', async () => {
  const s = setup({ day: SCHOOL_DAY, today: '2027-01-07' });
  const m = await json(await s.handle(ask('teacher', 'Give Tyrese Mockley a merit for helping others')));
  assertEquals(m.body.action.lines, ['7A · 1 point', 'Reason: Helping others']);
  await s.handle(confirm('teacher', m.body.action.id));
  assertEquals(s.calls.find((x) => x.fn === 'give_merit')!.args.p_reason, 'helping_others');
  const n = await json(await s.handle(ask('teacher', 'Schedule a class announcement for 7A tomorrow at 7 am that the test is moved to Friday')));
  assertEquals(n.body.action.lines, ['The test is moved to Friday.', 'Goes out Friday 8 January 2027 at 7:00 am', 'To: 7A parents and students']);
  const nc = await json(await s.handle(confirm('teacher', n.body.action.id)));
  assertEquals(nc.body.receipt.text, 'Notice to 7A scheduled for Friday 8 January 2027 at 7:00 am');
  const post = s.calls.find((x) => x.fn === 'post_notice')!.args;
  assertEquals([post.p_audience, post.p_class_id, post.p_publish_at], ['class', CLASS_7A, '2027-01-08T07:00:00-05:00']);
  const r = await json(await s.handle(ask('teacher', "Take today's register for 7A, Dwayne absent, Tyrese late")));
  assertEquals(r.body.action.lines, ['7A · Thursday 7 January 2027', 'Present: 0 of 2', 'Absent: Dwayne Examplar', 'Late: Tyrese Mockley']);
  await s.handle(confirm('teacher', r.body.action.id));
  assertEquals((s.calls.find((x) => x.fn === 'submit_register')!.args.p_exceptions as unknown[]).length, 2);
  const f = await json(await s.handle(ask('teacher', 'Make my follow-up list')));
  assertEquals(f.body.steps, ['Dwayne Examplar (7A): absent 4 days', 'Tyrese Mockley (7A): Mathematics 48%', 'Akeem Mockley (10A): Mathematics 44%']);
});

Deno.test('s3 › part 3 › register on a holiday: no card, just today\'s status', async () => {
  const s = setup();
  const r = await json(await s.handle(ask('teacher', "Take today's register")));
  assertEquals(r.body.action, undefined);
  assertEquals(r.body.answer, "There is no register to take today. Today is a holiday (New Year's Day). School is next open on Wednesday 6 January 2027.");
});

Deno.test('s3 › part 3 › admin and student tools', async () => {
  const s = setup();
  const n = await json(await s.handle(ask('school_admin', 'Post a school notice: school reopens on Wednesday 6 January')));
  assertEquals(n.body.action.title, 'School notice to everyone');
  await s.handle(confirm('school_admin', n.body.action.id));
  assertEquals(s.calls.find((x) => x.fn === 'post_notice')!.args.p_audience, 'everyone');
  const p = await json(await s.handle(ask('school_admin', 'Show the PATH watchlist')));
  assertEquals(p.body.answer, '1 student is below the 85% PATH line this Christmas term: Dwayne Examplar (7A, 66.7%).');
  const pl = await json(await s.handle(ask('student', 'Add my maths homework to my planner')));
  assertEquals(pl.body.action.lines, ['Mathematics: Fractions practice sheet.', 'Friday 8 January 2027, 7:00 am']);
  const rp = await json(await s.handle(ask('student', 'Make a study plan for CSEC')));
  assertMatch(rp.body.answer, /^Here is a 4-week plan for CSEC, starting with your lowest subjects: Integrated Science, Mathematics, English Language\./);
});

Deno.test('s3 › part 3 › the demo router: questions that are not actions pick no tool', () => {
  const env = { role: 'parent' } as Parameters<typeof pickTool>[1];
  for (const q of ['How is Jaheim doing?', 'What homework is due?', 'When does school reopen?', 'Explain fractions simply']) {
    assertEquals(pickTool(q, env), null, q);
  }
  assertEquals(pickTool('Send an absence note for Kemar', env)?.name, 'absence_note');
});

// ---------------------------------------------------------------------------------------------
// Part 4: access. Someone else's child, class or school: a locked card, and nothing about them is read.
// ---------------------------------------------------------------------------------------------
const STRANGER_ID = '99999999-2222-4333-8444-555555555555';
Deno.test('s4 › part 4: another child by name, by id in the question, or by id from the app: "Not your child", nothing read', async () => {
  for (const [q, extra] of [["What are Tanya Brown's marks?", {}], [`Show me the marks for ${STRANGER_ID}`, {}], ['How is my child doing?', { student_id: STRANGER_ID }]] as const) {
    const s = setup();
    const a = await json(await s.handle(ask('parent', q, extra)));
    assertEquals([a.status, a.body.locked, a.body.answer], [200, 'child', 'Not your child. I can only help with your own children.'], q);
    // (The question log row keeps what the person typed; no read ever uses the id.)
    assert(!s.calls.some((c) => c.fn !== 'helm_begin' && JSON.stringify(c.args).includes(STRANGER_ID)), 'the id is never used to read anything');
    assert(!s.calls.some((c) => ['family_progress', 'family_day', 'helm_search'].includes(c.fn)), 'nothing about any child is read');
  }
});

Deno.test('s4 › part 4: a teacher asking about a class or pupil that is not theirs: "Not your class"', async () => {
  for (const q of ['How is 11B doing in Maths?', 'Give Tanya Brown a merit for effort', "What are Tanya Brown's marks?"]) {
    const s = setup();
    const a = await json(await s.handle(ask('teacher', q)));
    assertEquals([a.body.locked, a.body.answer], ['class', 'Not your class. I can only help with pupils in your own classes.'], q);
    assertEquals(wrote(s), []);
  }
  const s = setup();
  const own = await json(await s.handle(ask('teacher', 'Who in 7A is below 55%?')));
  assertEquals(own.body.locked, undefined, 'their own class is fine');
});

Deno.test('s4 › part 4: another school, for any role: "Not your school"', async () => {
  const s = setup();
  const a = await json(await s.handle(ask('school_admin', 'Show me attendance at another school')));
  assertEquals([a.body.locked, a.body.answer], ['school', 'Not your school. I can only help with your own school.']);
});

Deno.test('s4 › part 4: Confirm re-checks ownership: a stored action for a child who is no longer theirs is not run', async () => {
  const s = setup();
  const a = await json(await s.handle(ask('parent', 'Send an absence note for Kemar today, sick')));
  // The child is unlinked before Confirm: the database now returns only Jaheim.
  const s2 = setup({ answers: { home_family: ok({ children: [FAMILY.children[0]] }) } });
  s2.actions.set(a.body.action.id, { ...s.actions.get(a.body.action.id)!, status: 'pending' });
  const c = await json(await s2.handle(confirm('parent', a.body.action.id, { reason: 'Unwell.' })));
  assertEquals([c.body.refused, c.body.answer], ['action_failed', 'Not your child. I can only help with your own children.']);
  assertEquals(wrote(s2), []);
});
