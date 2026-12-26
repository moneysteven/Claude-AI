# Owner's request: a choice screen right before sign-up (26 December 2026), word for word

The owner's Gmail address is replaced by a placeholder; it is not written in the repository.

```text
I'm still using info@stevenscalesolutions.com. Also I'm using [the owner's business Gmail address] to sign up with reset. Also the image that I sent, I want persons to get that option after they go through all the process right before they sign up to the app and I want the info that they choose come to the info email
```

## How the lead reads it

- **Sender:** emails still go out as info@stevenscalesolutions.com (EMAIL_FROM unchanged). "reset" is read as
  Resend: the owner signs in to Resend with a separate business Gmail account. That login does not change the sender.
- **The screen:** after the whole first-run process and right before the sign-up screen, people see the options
  shown in the owner's image. **The image did not come through with this message**; the lead asked for it again and
  builds nothing until it arrives.
- **Where the answers go:** what the person chooses is emailed to info@stevenscalesolutions.com. Planned shape, to
  confirm once the image arrives: the server sends it through the Resend adapter (never from the phone, so no address
  or key is exposed), protected by the Turnstile check and a rate limit because it comes before sign-up; the answers
  are also stored so none is lost if an email fails; a short line tells the person their answers go to the Meet
  Conroy team. Production sending waits for the go-live step (K-13); the preview shows the screen with a demo note.

## The image and an added option (26 December 2026), word for word

The owner then sent the image: a single-choice list titled "How did you hear about us?" with 11 rows (Twitter / X;
Google / search engine; ChatGPT / AI tool; LinkedIn; Cold email; Instagram; Facebook; YouTube; Reddit; Friend or
colleague; Other), then wrote:

```text
I also want you to put the option of Steven live stream as i will be promoting the app there as well
```

- **Added option:** "Steven's live stream" (code `steven_live`; "Steven" is never translated), with a live-broadcast
  icon, placed after Reddit and before "Friend or colleague", so the list has 12 options. The owner can move it.
- The build that was already running started with the 11 options; the 12th is added right after it, before anything
  is saved or shown.
