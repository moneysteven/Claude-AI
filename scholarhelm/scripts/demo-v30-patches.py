# V30 (owner, 27 December 2026): "everyone should have an option that says sign in with Gmail or
# email ... And please remove to sign up with student ID and all of that." Run by
# build-polished-demo.py (exec) after the V29 pass. It never edits the owner's original file; it
# rewrites the built copy.
#  1. v30.css is the very last layer of the stylesheet. v30.js is the last R5 part (listed in
#     build-polished-demo.py): Apple, Google and email for every role, students by email.
#  2. Wording: the student number stays on school records but is no longer a way to sign in.

_v30_css = open(os.path.join(PARTS, "v30.css"), encoding="utf-8").read()
if "</style" in _v30_css.lower():
    fail("[v30 CSS] the part closes its own tag")
rep("v30 CSS", "\n</style>\n\n<header", "\n" + _v30_css + "</style>\n\n<header")

rep("v30 student blurb", 'blurb: "Sign up with your school ID. See where your bus is', 'blurb: "Sign in with Google, Apple or your email. See where your bus is')
rep("v30 staff student list note", "Students at any school in Jamaica register the same way and sign in with their ID and PIN to see only their own information.",
    "Students sign in with Google, Apple or the email the school added, and see only their own information.")
rep("v30 bio on", "body: `Next time, sign in with ${bioName()} instead of your ID and PIN.` });", "body: `Next time, sign in with ${bioName()} instead of your password.` });")
rep("v30 bio failed", 'body: "Try again, or use your ID and PIN." });', 'body: "Try again, or use your email and password." });')
rep("v30 bio offer", "<span>Use ${bioName()} instead of typing your ID and PIN.</span>", "<span>Use ${bioName()} instead of typing your password.</span>")
rep("v30 bio off", 'body: "Sign in with your ID and PIN next time." });', 'body: "Sign in with your email and password next time." });')
rep("v30 help guide", "Students: sign in with school ID and PIN;", "Students: sign in with Google, Apple or the email the school added;")
rep("v30 my id", "<p>Your school ID. Your ID number is how you sign in to ScholarHelm JA.</p>", "<p>Your school ID. Your ID number is for school records; you sign in with your email.</p>")
rep("v30 card intro", "<p>Here is your student ID. Write it down or take a screenshot. You'll need it with your PIN to sign in.</p>", "<p>Here is your student card. The number is for school records. You sign in with your email.</p>")
rep("v30 card note", "<p class=\"footnote\">The student ID number is how students sign up and sign in. Print it on the back of the school ID card.</p>", "<p class=\"footnote\">The student number goes on report cards, fees and SBAs. It is not used to sign in.</p>")

# 3. The register-a-student form (staff view): the private PIN becomes an optional sign-in email.
rep("v30 register pin fields", """        <div class="group-head"><span class="group-title">Private PIN</span></div>
        <div class="card form-group">
          <label class="frow"><span>4-digit PIN</span><input name="pin" class="pin-input" type="password" inputmode="numeric" maxlength="4" placeholder="••••" required></label>
          <label class="frow"><span>Confirm PIN</span><input name="pin2" class="pin-input" type="password" inputmode="numeric" maxlength="4" placeholder="••••" required></label>
        </div>
        <p class="footnote">Only the student and their parent should know the PIN. They need it with the ID number to sign in.</p>""",
"""        <div class="group-head"><span class="group-title">Sign-in</span></div>
        <div class="card form-group">
          <label class="frow"><span>Sign-in email (optional)</span><input name="email" type="email" inputmode="email" placeholder="student@example.com"></label>
        </div>
        <p class="footnote">The student signs in with this email, with Google or Apple, or with a password. A parent's Gmail is fine for a younger pupil. Leave it empty if the school doesn't have it yet: the student shows "No sign-in email yet".</p>""")
rep("v30 register button", '<button class="btn filled big" type="submit">Create Student ID</button>', '<button class="btn filled big" type="submit">Add Student</button>')
rep("v30 register checks", """    if (!/^\\d{4}$/.test(v.pin || "")) return formError("reg-error", "The PIN must be exactly 4 numbers.");
    if (v.pin !== v.pin2) return formError("reg-error", "The two PINs don't match.");""",
"""    const v30mail = String(v.email || "").trim().toLowerCase();
    if (v30mail && !/^[^@\\s]+@[^@\\s]+\\.[a-z]{2,}$/.test(v30mail)) return formError("reg-error", "Type an email address like name@example.com, or leave it empty.");""")
rep("v30 register record", "const st = { id: \"st\" + Date.now(), no: makeNo(school, S.seq[school.id]++), pin: v.pin, dob:", "const st = { id: \"st\" + Date.now(), email: v30mail, noEmail: !v30mail, no: makeNo(school, S.seq[school.id]++), pin: \"\", dob:")
rep("v30 register text", "Student ID: ${st.no}. Keep this number safe; it's needed with the PIN to sign in.`, \"Registered\");",
    "Student number: ${st.no}, for school records. ${v30mail ? `${first(name)} signs in with ${v30mail}.` : \"No sign-in email yet: ask the school to add one.\"}`, \"Registered\");")

# 4. The admin's Students form: an optional sign-in email for each student.
rep("v30 roster email field", """          <label class="frow"><span>Class</span><input name="cls" list="adm-cls2\"""",
"""          <label class="frow"><span>Sign-in email (optional)</span><input name="semail" type="email" inputmode="email" placeholder="student@example.com" value="${esc(d.semail || "")}"></label>
          <label class="frow"><span>Class</span><input name="cls" list="adm-cls2\"""")
rep("v30 roster draft", "S.admDraft = { ...S.admDraft, sname: v.name, cls: v.cls,", "S.admDraft = { ...S.admDraft, sname: v.name, semail: v.semail, cls: v.cls,")
rep("v30 roster check", """    if (!(v.parentName || "").trim()) return formError("roster-error", "Enter the parent or guardian's name.");""",
"""    const v30se = String(v.semail || "").trim().toLowerCase();
    if (v30se && !/^[^@\\s]+@[^@\\s]+\\.[a-z]{2,}$/.test(v30se)) return formError("roster-error", "Type the student's email like name@example.com, or leave it empty.");
    if (!(v.parentName || "").trim()) return formError("roster-error", "Enter the parent or guardian's name.");""")
rep("v30 roster record", "const st = { id: \"st\" + Date.now(), no: makeNo(sch, S.seq[sch.id]++), pin: \"\", active: false,", "const st = { id: \"st\" + Date.now(), email: v30se, noEmail: !v30se, no: makeNo(sch, S.seq[sch.id]++), pin: \"\", active: false,")
rep("v30 roster text", "${first(name)} can sign up on their own phone with student ID ${st.no}.`, \"Registered\");",
    "${v30se ? `${first(name)} signs in with ${v30se}.` : `${first(name)} has no sign-in email yet.`}`, \"Registered\");")
rep("v30 roster banner", "body: `Student ID ${st.no}. ${parent.name} can sign in now with ${phone}; ${first(name)} signs up with the ID.` });",
    "body: `Student number ${st.no}. ${v30se ? `Signs in with ${v30se}.` : \"No sign-in email yet.\"}` });")
