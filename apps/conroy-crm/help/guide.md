# Help guide

<!--
The written guide (PHASE-1-BRIEF.md §1.7, §3; UI.md §16). server/services/help.js reads this file once and serves it
as sections through GET /api/help/guide; the Help page draws it with DOM calls (never as HTML) and searches it
without the assistant (GET /api/help/search).

How to write it:
- Plain words for people who aren't comfortable with computers. Say "the CRM" or "your CRM", never the product name.
- Never the word for "no charge". Name buttons exactly as the screens do, in **bold**.
- "## Title {#id}" starts a section (the id is the link: /help#id). "### " is a small heading inside a section.
- "1. " lines are numbered steps, "- " lines are a list, "> " lines are a tip. Other lines make paragraphs.
- [words](#id) links to another section. Nothing else is special: no pictures, no HTML.
Later phases add their sections (Customers, Leads, Deals, Follow-ups, Sales, Reports, Team, Security, the assistant).
-->

## Getting started {#getting-started}

Your CRM keeps your business's customers, deals and follow-ups in one place. It shows your business's own name, logo
and colour on every page, and nobody outside your business can see anything in it.

### Creating your account

1. Open the sign-up page and fill in your business name, your name, your email and a password.
2. Choose your country. The currency and time zone fill in by themselves; you can change them.
3. Tick the box to agree to the terms, then tap **Create my account**.
4. We email you a 6-digit code. Type it in to confirm your email.
5. Add your logo, or tap **Skip: make a logo from my initials**.
6. Check the colour we picked from your logo, then tap **Use this colour**.
7. Tap **Start using your CRM**.

### Finding your way around

- On a phone, the bar at the bottom has **Home**, **Settings**, **Help** and **Account**.
- On a computer, the same places are in the menu on the left.
- Your business's name and logo at the top take you back to **Home**.

> If you leave your CRM alone for 30 minutes, it signs you out to keep your data safe. A minute before, it asks if you
> want to stay signed in.

## Signing in {#signing-in}

Your business has its own sign-in page with your logo. You can also sign in from the plain sign-in page.

1. Open your business's sign-in page (see [Your sign-in link](#your-sign-in-link)).
2. Type your email and your password. Tap **Show** to see what you typed.
3. Tap **Sign in**.

### If you forgot your password

1. On the sign-in page, tap **Forgot your password?**
2. Type your email and tap **Send the link**.
3. Open the email and tap **Choose a new password**. The link works once, for 30 minutes.
4. Type a new password and tap **Save new password**. You are signed out on your other devices.

### Why you were signed out

- After 30 minutes without using the CRM, to keep your data safe.
- After 12 hours, even if you were using it. Sign in again to carry on.
- When you signed out on another device with **Sign out all other devices**, or changed your password.

> When you sign in from a phone or computer you haven't used before, we email you so you know. If it wasn't you,
> change your password straight away.

## Your sign-in link {#your-sign-in-link}

Your sign-in link opens a sign-in page with your business's logo, name and colour. Share it with your staff so they
always know they are in the right place.

1. Go to **Home**. The link is under **Your sign-in page**.
2. Tap **Copy link**, then paste it into a message to your staff.

### Making a new link

If the link was shared with someone who shouldn't have it, make a new one. The old link stops working at once.

1. Go to **Settings**, then **Business and branding**.
2. Under **Your sign-in page**, tap **Make a new link**, then **Yes, make a new link**.
3. We may ask for a 6-digit code from your email. Type it in.
4. Copy the new link and send it to your staff.

## Changing your name, logo and colour {#changing-your-name-logo-and-colour}

You can change your business's name, logo and colour at any time. Everyone in your business sees the change straight
away, without reloading the page.

### The 6-digit code

To keep your business safe, the first change asks for a 6-digit code. We email it to you; type it in the box that
opens. After that, you can make more changes for 10 minutes without a new code. We never ask for your password here.

### Your business name

1. Go to **Settings**, then **Business and branding**.
2. Type the new name in **Business name**.
3. Tap **Save name**.

### Your logo

1. Go to **Settings**, then **Business and branding**.
2. Tap **Change logo** and choose a picture: PNG, JPG or SVG, up to 2 MB. We fit it in the space for you.
3. Check how it looks in the three small pictures, then tap **Save logo**.

- To use letters instead of a picture, tap **Make a logo from my initials**, choose the letters and a colour, then
  tap **Save logo**.
- To take the logo away, tap **Remove logo**. Your initials show instead.

### Your colour

Your colour is used for buttons and highlights.

1. Go to **Settings**, then **Business and branding**.
2. Tap a colour, or **More colours…** to pick any colour.
3. Tap **Save colour**.

> If a colour is too light for white writing, we darken it a little so everything stays easy to read.

### Country, currency and time zone

1. Go to **Settings**, then **Business and branding**.
2. Under **Country, currency and time zone**, choose the new ones.
3. Tap **Save country, currency and time zone**.

Money shows in your currency, and dates and times in your time zone.

## Your account and password {#your-account-and-password}

Tap **Account** to see your own details. Only you can change them.

### Your name and phone

1. Go to **Account**.
2. Change **Your name** or **Phone**.
3. Tap **Save my details**.

### Your password

1. Go to **Account**, then tap **Change password**.
2. Type your current password, then a new one. Use 15 characters or more; a short sentence is easy to remember.
3. Tap **Save new password**. We may ask for a 6-digit code from your email first.

When your password changes, you are signed out on your other devices, and we email you to let you know.

### Your email

1. Go to **Account**, then tap **Change email**.
2. Type your new email and tap **Send the link**. We may ask for a 6-digit code first.
3. Open the email we send to your new address and tap the button in it. The link works once, for 30 minutes.
4. Sign in again with your new email.

We also tell your old address, so you'll know if someone else tried to change it.

### Signed-in devices

**Signed-in devices** lists the phones and computers where you are signed in, and when each was last used.

- Tap **Sign out** beside a device to sign it out.
- Tap **Sign out all other devices** to sign out everywhere except the device in your hand. Do this if you lost a
  phone or used someone else's computer.

## Opening another account {#opening-another-account}

You can have more than one account: one for each business you own or work for. Use a different email for each
account. To work in the same business as someone else, ask its owner to add you.

### Opening a new account

1. Go to **Account** and tap **Open another account**.
2. Tap **Sign out and open another account**. You are signed out on this device, and the sign-up page opens.
3. Fill in the sign-up page with a different email.

### Switching between your accounts

The plain sign-in page lists **Your accounts on this device**: the businesses you have signed in to on this phone or
computer.

1. Open the sign-in page.
2. Under **Your accounts on this device**, tap the business you want.
3. Its own sign-in page opens. Sign in with that account's email and password.

> The list stays on this device only. Tap **Clear this list** to remove it, for example on a shared computer.
