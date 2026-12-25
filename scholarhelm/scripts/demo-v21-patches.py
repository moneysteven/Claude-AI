# V21 (owner, 25 December 2026): "I need everything to function as if the app is live. So I
# don't need to see no demo high school or anything. I need to see the school that the student
# has selected." The demo's three invented school records (HOME "dhs", PRIM_SCHOOL "dps" and
# the second high school "DWH") become slots that take the name, parish and place of the real
# school picked on this phone (scripts/demo-parts/live.js). The source's fixed "Demo High
# School" strings below now read the slot instead. Exec'd from build-polished-demo.py.

rep("v21 school name follows the pick", '  const SCHOOL = "Demo High School";',
    '  let SCHOOL = "ScholarHelm JA"; // v21: set to the school picked on this phone (live.js)')
rep("v21 top bar starts neutral", '<span class="nav-school">Demo High School</span>', '<span class="nav-school">ScholarHelm JA</span>')
rep("v21 devices list", 'where: S.role === "parent" ? "Spanish Town" : "Demo High School"', 'where: S.role === "parent" ? parishName(HOME.parish) : HOME.name')
rep("v21 data export", 'data = { notice: watermark(), school: "Demo High School",', 'data = { notice: watermark(), school: HOME.name,')
rep("v21 board pack", '<div><b>Demo High School</b><span>Board of Management', '<div><b>${esc(HOME.name)}</b><span>Board of Management')
rep("v21 calendar file", '"X-WR-CALNAME:Demo High School"', '"X-WR-CALNAME:" + HOME.name')
rep("v21 support ticket", 'role: roleTag() || "", school: "Demo High School",', 'role: roleTag() || "", school: HOME.name,')
rep("v21 worksheet image", 'x.fillText("Demo High School · Mathematics · 11B", 90, 130);', 'x.fillText(`${HOME.short || HOME.name} · Mathematics · 11B`, 90, 130);')
rep("v21 teacher subtitle", 'sub: `${S.staffTitle || "Teacher"} · Demo High School` };', 'sub: `${S.staffTitle || "Teacher"} · ${HOME.name}` };')
rep("v21 gate subtitle", 'sub: `Gate Security · Demo High School` };', 'sub: `Gate Security · ${HOME.name}` };')
rep("v21 email hints", '<code>campbell.11b@demohigh.edu.jm</code> (teacher)"', '<code>campbell.11b@" + lvDomain("dhs") + "</code> (teacher)"')
rep("v21 email hints 2", '"<code>campbell.11b@demohigh.edu.jm</code> or <code>brown.10a@demohigh.edu.jm</code>"', '`<code>campbell.11b@${lvDomain("dhs")}</code> or <code>brown.10a@${lvDomain("dhs")}</code>`')
rep("v21 teacher email", '.${x.name.toLowerCase()}@demohigh.edu.jm`', '.${x.name.toLowerCase()}@${lvDomain("dhs")}`')
rep("v21 admin join", '"You\'ll be added as a Vice Principal of Demo High, with the admin console."', '`You\'ll be added as a Vice Principal of ${HOME.short || HOME.name}, with the admin console.`')
rep("v21 parish hint", '        <div class="hint">Demo: choose St. Andrew, then Demo High School, or Westmoreland, then Demo Westmoreland High.</div>\n', '')
rep("v21 kid search", 'No student called "${esc(txt)}" at Demo High.', 'No student called "${esc(txt)}" at ${esc(HOME.short || HOME.name)}.')
rep("v21 class search", 'There\'s no class "${v.cls}" at Demo High.', 'There\'s no class "${v.cls}" at ${HOME.short || HOME.name}.')
rep("v21 data protection email", 'email: "dataprotection@demohigh.edu.jm"', 'email: `dataprotection@${lvDomain("dhs")}`')
rep("v21 visitor link", '"https://scholarhelm.jm/visit/demohigh"', '"https://scholarhelm.jm/visit/" + lvDomain("dhs").split(".")[0]')
rep("v21 Face ID offer wording", '''so you won't need a ${me.role === "parent" || (me.role === "driver" && !S.driverAcct) ? "text code" : "code or PIN"} every t''', '''so you won't need your password every t''')
# V21: people stay signed in until they sign out (owner, 15 December 2026); no idle sign-out.
rep("v21 no idle sign-out", '''    if (Date.now() - lastAct > idleLimit() * 60e3) { const m = idleLimit(); try { closePanel(); } catch (_) { /* none */ } signOut(); banner({ app: "ScholarHelm JA", title: "Signed out to keep records safe", body: `No one used the app for ${m} minutes.` }); }''', '''    void lastAct; void idleLimit; // V21: no automatic sign-out; people stay signed in until they sign out.''')
rep("v21 security centre claims", '''${chk(true, "Two-step verification", "Required for the principal, admins, the dean and the counsellor.")}
          ${chk(true, "Locks after 5 wrong tries", `Locked for ${LOCK_MIN} minutes, and the person gets an alert.`)}${chk(true, "Automatic sign-out", "15 minutes for staff, 5 minutes in counselling notes, 60 for parents.")}''', '''${chk(true, "Authenticator app", "Required for every staff account; optional for families.")}
          ${chk(true, "Locks after 5 wrong tries", `Locked for ${LOCK_MIN} minutes, with growing waits from the third wrong try.`)}${chk(true, "Stay signed in", "People stay signed in on their own phone until they sign out, and can sign out of all devices.")}''')
rep("v21 sensitive records wording", '''"Counselling notes and child-protection reports ask for Face ID or a PIN every time."''', '''"Counselling notes and child-protection reports ask you to confirm it's you every time."''')
# V21: the zone circle's radius can dip below 0 for a frame while it springs open (console error).
rep("v21 zone radius never negative", '''circle.setAttribute("r", z.r.toFixed(0));''', '''circle.setAttribute("r", Math.max(0, z.r).toFixed(0));''')
