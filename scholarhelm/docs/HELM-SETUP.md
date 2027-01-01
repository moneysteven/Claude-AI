# Setting up Helm AI with a real AI service (later)

Helm AI works today in **demo mode**: no key, no cost, answers built from the demo school's own records. You do not need to do anything for that. This page is for later, if you want answers written by a real AI service.

**Do not do this for real school data until the attorney has approved Helm AI** (step 5). Until then Helm AI stays off for every real school, whatever is set here.

## 1. Choose a provider and a paid plan

Helm AI can use either:

- **Anthropic (Claude API)**, or
- **xAI (Grok API)**.

Use a **paid** plan whose terms say your data is **not used to train** their models. **Do not use any free plan that trains on user data.** Read the provider's current data-use terms before you pay, and keep a copy with your attorney papers. Set a monthly spending limit in the provider's account.

## 2. Create an API key

In the provider's console, create one API key for ScholarHelm JA. Do not paste it into the app, a chat, an email or any file in the project.

## 3. Put the key in Supabase secrets (never in the app)

On your computer, in the `scholarhelm` folder, with the Supabase command line signed in to your project:

```
supabase secrets set ANTHROPIC_API_KEY=<your key>      # if you chose Anthropic
supabase secrets set XAI_API_KEY=<your key>            # if you chose xAI
```

Or in the Supabase dashboard: **Edge Functions > Secrets**. The key stays on Supabase's servers; the app never sees it.

## 4. Pick the provider and the model (two settings)

```
supabase secrets set HELM_PROVIDER=anthropic           # or xai, or demo to go back
supabase secrets set HELM_MODEL=<model id from your provider>
```

- `HELM_PROVIDER`: `demo` (the default), `anthropic` or `xai`. This one setting swaps the service.
- `HELM_MODEL`: the model name exactly as your provider's paid plan lists it. There is no default on purpose; you choose it from your provider's current list.

If the provider, the model or the key is missing, Helm AI quietly stays in demo mode. Deploy the function after changing settings:

```
supabase functions deploy helm
```

## 4b. Stage 3 settings (cost control and the shared cache), Friday 1 January 2027

All optional; all are Supabase secrets, set by you (never pasted into a chat, an email or the code):

```
supabase secrets set HELM_MODEL_SMALL=<cheaper model id>   # simple lookups and short replies
supabase secrets set HELM_MODEL_BIG=<stronger model id>    # tutoring, long drafts, several steps
supabase secrets set HELM_CACHE_KEY=<a long random text>   # signs saved answers; e.g. the output of: openssl rand -hex 32
supabase secrets set HELM_COST_SMALL_IN=<J$ per 1,000 input tokens, small model>
supabase secrets set HELM_COST_SMALL_OUT=<J$ per 1,000 output tokens, small model>
supabase secrets set HELM_COST_BIG_IN=<J$ per 1,000 input tokens, big model>
supabase secrets set HELM_COST_BIG_OUT=<J$ per 1,000 output tokens, big model>
```

- Either model missing: `HELM_MODEL` is used for it. Both missing: demo answers, as before.
- No `HELM_CACHE_KEY`: no shared saved answers (everything else works). Saved answers are only ever
  answers built from the school's own documents, never anyone's records, and are cleared whenever
  the school's documents change.
- No prices: costs count as J$0 on the Admin "Helm AI" screen, which says so. Take the prices from
  your provider's price list and convert them to J$ yourself: [Owner to fill in: prices].
- The monthly spend cap per school is set by the school admin on the Admin "Helm AI" screen (Helm AI
  overview). Admins are told at 80% and at 100%; at 100% Helm AI uses saved answers and the small
  model only until the next month or until the cap is raised. Also set your provider's own monthly
  spending limit, which is the real ceiling.

## 4c. Stage 4 (Helm, the living character, and the agent), Friday 1 January 2027

Nothing new to set up. Everything in Stage 4 works in demo mode with no key: the character, immersive mode,
Customise, voice mode (the phone's own speech recognition and voice), the multi-step checklist with Confirm
all, watches, Plan my week, the calendar file (.ics), Prepare tomorrow and the weekly report draft.

What needs the AI provider key (section 3):

- Reading the words in a **photo or a PDF** (a worksheet, a notice, a booklist). Without a key Helm AI says
  so honestly and offers a text file (.txt) or the labelled sample notice instead. Nothing picked is kept.
- Free-form answers and longer drafts beyond the built-in rules; the "Answer length" choice in Customise
  only changes these provider answers (the built-in answers are already short).
- Students never send photos to Helm AI (faces), with or without a key.

## 5. The attorney gate (real data)

Helm AI stays off for every real (not demo) school until you record the attorney's approval. Only you do this, in Supabase **SQL Editor > New query**, after the attorney has approved Helm AI in writing:

```sql
update private.helm_launch set real_data_approved = true, approved_at = now(),
       note = '[attorney letter of (date), filed in (place)]';
```

To switch it off again for real schools at once:

```sql
update private.helm_launch set real_data_approved = false, approved_at = null;
```

This is separate from the main live-mode switch in `BEFORE-REAL-DATA.md`; both must be done.

## 6. What stays the same with a real AI service

- It still reads only with the signed-in person's own session and the database's row rules; the server function never has the service key.
- The questions it is sent include only that person's own permitted records, with strict rules: school only, never invent, refuse other students, tutor mode guides and does not give final answers, drafts only.
- Its answer is checked: if it contains a percentage that is not in the records read, the built-in demo answer is shown instead. "From:" sources always come from the server, not the AI service.
- The daily limit, the off switches, the under-13 rule and the question log all apply as before.
- If the AI service is slow (over 20 seconds) or down, the built-in answer is shown.

## Costs

Each question sends a small amount of text (the question plus that person's own records, at most about 24,000 characters) and asks for a short answer (at most 1,024 tokens). With 30 questions per person a day as the limit, set your provider's monthly spending cap to what you are happy to pay; Helm AI cannot spend past it.
