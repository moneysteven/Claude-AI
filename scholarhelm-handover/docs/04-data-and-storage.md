# 4. Where data is stored, and what is real

## 4.1 Summary

| Where | What | Survives a reload? | Shared with other people? |
|---|---|---|---|
| **JavaScript memory** (the `S` object built by `freshState()`, app.js line 532) | Almost everything: students, parents, classes, attendance, marks, homework, messages, notices, events, documents, incidents, cases, referrals, fees, buses, trips, staff, visitors, pickups, bookings, surveys, lost items, the activity log | **No.** A reload rebuilds the seed data. | No |
| **Embedded JSON blocks** in the HTML (`d-SCHOOL_DIRECTORY`, `d-JM_GEO`, `d-NE_HIGHWAYS`, `d-OSM_ROADS`, `d-STREET_LABELS`, `d-ROAD_ROUTES`) and the `CONFIRMED` school list in the script (app.js line 238) | School directory, parish outlines, coastline, highways, roads, street labels, bus road routes, confirmed school coordinates | Yes (part of the file) | Yes (everyone gets the same file) |
| **Browser localStorage** (per browser, per artifact) | Preferences and the demo's security records (table 4.2) | Yes | No |
| **claude.ai artifact database** (`claude.use("db")`), collection `schools/<schoolId>/activity` | A copy of each activity-log entry, so S Automation can answer from "the school's record" | Yes | Only readable and writable by the artifact owner and editors (rule: path "", read admin, write admin). **For every other visitor the writes fail silently**, so their activity is not saved anywhere shared. |
| **claude.ai `sample` capability** | Text sent to Claude for S Automation, Study Assistant, translation and help answers | n/a | Sent to Anthropic's service through claude.ai |
| **claude.ai `downloads` capability** | Files the user chooses to save (CSV exports, board pack, calendar .ics, child data JSON) | n/a | Saved to the user's device |
| **No other server or API** | There is no backend. No SMS, WhatsApp, email, payment, GPS-sharing or authentication service is connected. | | |

## 4.2 Every localStorage key

| Key | Contents | Set by |
|---|---|---|
| `sc-role` | Last chosen role | `enterRole` |
| `sc-look` | Appearance: mode, accent, motion, bold, low data, text size, simple, high contrast, listen | `setLook` |
| `sc-remind` | Reminder switches and quiet hours | `setRemind` |
| `sc-loc`, `sc-locperm` | Last detected parish and whether location was allowed | location prompt |
| `sc-stuschool` | The student's chosen school | `stuSchoolPick` |
| `sc-mine` | The visitor's own name, phone, email and the roles they tried ("Use my own details") | `mineSubmit` |
| `sc-offline` | Offline snapshot (today's timetable, notices, bus) for parents and students; removed on sign-out | `saveOffline` |
| `sc-bio` | Students who turned on Face ID: student record, parent record, credential id or "demo" | `bioEnroll` |
| `sc-bio-acct` | Parents and staff who turned on Face ID: role, name, and the **session restore payload** | `bioaEnroll` |
| `sc-bio-skip` | Identities that tapped "Not Now" on the Face ID offer | `bioaSkip` |
| `sc-trust` | "Trust this phone for 30 days" expiry per identity (skips two-step) | `tfaSubmit` |
| `sc-tfa-opt` | Optional two-step switched on (parents, teachers) | Settings |
| `sc-fails` | Wrong-PIN counters and lock expiry | `noteFail` |
| `sc-pins` | Reset PINs, as a 32-bit FNV hash (not secure) | `resetSubmit` |
| `sc-pw` | Backup password, SHA-256 without salt | `pwSubmit` |
| `sc-known` | Identities that have signed in on this browser (new-device alert) | `newDeviceCheck` |
| `sc-devices` | Invented devices list per identity | `devicesFor` |
| `sc-consent` | Parent consent date per parent | consent button |
| `sc-feedback` | Suggestions sent through the feedback form | feedback form |
| `sc-tickets` | Help questions escalated to info@stevenscalesolutions.com | `supportEmail` |
| `sc-streak` | Student study streak (last day and count) | `streak` |
| `sc-games:<studentId>` | Brain Break best scores | `saveBest` |
| `sc-tour-<role>` | First-use tour seen | tour |

## 4.3 What is real and what is sample data

**Real (public) information**
- Names and map positions of real Jamaican schools in all 14 parishes (OpenStreetMap, plus lists the owner supplied parish by parish). The repository's `school-connect/reference-data/*-confirmed.json` files hold the confirmed coordinates.
- Real roads, coastline and parish boundaries (OpenStreetMap ODbL, Natural Earth public domain, geoBoundaries CC BY 4.0).
- Child Protection and Family Services Agency contacts (211; 876-878-2882 / 876-822-7031; report@childprotection.gov.jm), entered from the owner's message. They should be re-checked before use.
- Place names used for bus stops (Portmore Mall, Constant Spring and others).

**Invented (sample) data**
- "Demo High School" (St. Andrew), its 35 classes and generated form-teacher names.
- Every student, parent, guardian, teacher, dean, counsellor, admin, driver and gate officer name; every 876-555-xxxx phone number; every @gmail.com, @demohigh.edu.jm and @scholarhelm.jm email.
- Families attached to real schools for the bus demo (e.g. "Jaheim Walker" at Kingston College). The people are invented; the schools are real. **This conflicts with the owner's 2027 rule "never real schools" in demo data** and should be changed in the rebuild.
- Marks, attendance history, timetables, lateness counts, risk scores: generated by a seeded pseudo-random function (`rnd`, app.js line 7712), so they look consistent but mean nothing.
- Fees paid, subscriptions, receipts, payment history.
- Parish comparison figures, board pack figures derived from the sample data.
- Visitor log entries, lost and found items, survey vote counts, staff notices and read receipts.
- Driver's licence and Transport Authority licence numbers.

**Not data at all (simulated actions)**
SMS, WhatsApp, email, push notifications, Fygaro/WiPay payments, GPS location sharing, Apple/Google sign-in, Face ID inside claude.ai, two-step codes, PIN reset codes, the 7 AM briefing "sent to your phone", the weekly summary "sent every Friday".
