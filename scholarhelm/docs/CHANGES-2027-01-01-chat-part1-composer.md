# Helm AI chat, Part 1: the message box (Friday 1 January 2027)

From the owner's prompt "HELM AI CHAT SCREEN: FULL CHATGPT/CLAUDE-LEVEL FEATURES WITH A MORE PREMIUM LOOK", Part 1.
All earlier Helm AI rules stay: the living character, roles and permissions, confirm before send, academic
integrity, guardrails, hidden for under-13s, demo data only, and OFF for real data until the owner confirms
attorney approval.

## What is new

- **One floating glass bar** at the bottom. It grows as you type, up to 6 lines, then scrolls. It has a soft emerald ring while it has focus.
- **The "+" button** opens a glass menu with four items:
  - Take photo
  - Photo library
  - Upload file (PDF, Word or text)
  - Scan document (finds the page, crops and straightens it, on the phone)

  You can also paste a picture, or drop files on a computer.
- **Attachment chips** sit above the words. Each has:
  - a remove button
  - a ring while the phone prepares the file
  - tap to preview

  The limit is 5 files, 20 MB each. Other kinds, larger files and old .doc files are refused with a plain reason.
- **The microphone:** tap to dictate (the words go into the box); tap again to stop. The waveform button ("Voice mode") starts the voice conversation.
- **Send turns into Stop** while Helm AI answers. It is the same button: the arrow turns into a square. There is a light tap on the phone for send and for stop.
- **Suggestion chips** for the role and the time of day (Jamaica time) appear on an empty chat only.

## What is honest about it

- Reading the words in a photo or PDF needs the AI service, which is not switched on yet.
  - The chip still shows, and the sheet says so when the file is added.
  - The file is not sent, and a note says so when the message is sent.
  - The labelled sample notice still shows how it works.
- The words in text files and Word documents are read on the phone, sent once with the question, and never saved.
- Students cannot add photos yet. Face blurring comes first (Part 5).
- Nothing is uploaded yet. The ring shows the phone preparing the file. The private store, the 30-day deletion and face blurring come in Part 5.

## Files

- App:
  - `app/src/helm/composer/` (Composer.tsx, attach.ts, scan.ts, docx.ts, chips.ts, composer.css, composer.test.ts)
  - `app/src/helm/HelmSheet.tsx` (wiring)
  - `app/src/lib/strings.chat.ts`
- Tests:
  - `app/e2e/chat-composer.spec.ts` (9 tests)
  - `composer.test.ts` (22 tests)
- Pictures and recordings: `docs/design/chat-part1/` (made by `app/e2e/chat-shots.spec.ts` with CHAT_SHOTS=1)
- Preview: layer v55.

## Decisions

452 to 460 in OWNER-DECISIONS.md.

## Changed tests (old design replaced here)

- `helm.spec.ts` and `s3-helm-ai.spec.ts`: "the sheet" is now the whole open Helm AI dialog, because the chips sit above the message box, outside the chat list.
- `s3-helm-ai.spec.ts`: chips are no longer shown after the morning brief (chips show on an empty chat only).
