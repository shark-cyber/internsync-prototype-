# InternSync — Mobile App UI Prototype

A clickable, front-end-only prototype for **InternSync**, a Tinder-style app for discovering
internships, scholarships, and extracurriculars. Built as plain **HTML / CSS / vanilla JS** —
no build step, no dependencies.

> Each page renders an iPhone mock inside a presentation "stage". Open `index.html` to start.

## Run it

It's static — just open the file, or serve the folder:

```bash
# option A: open directly
open index.html

# option B: local server (recommended; avoids any file:// quirks)
python3 -m http.server 8000
# then visit http://localhost:8000
```

A modern Chromium-based browser is recommended (uses `backdrop-filter`, CSS `@property`,
and `mask-composite` for the glow effects).

## Screens & flow

```
index.html (Welcome)
  ├─ Log in        → index-login.html        (Apple / Google / username)
  └─ Sign up       → index-signup.html        (multi-step onboarding)
                        email → code → name → birthday → career interests
                        → job settings → choose plan
                        → Premium? → payment (Apple Pay / Stripe card)
                        → "You're all set" → Get started
                                              → index-home.html?tour=1 (first-run tutorial)

index-home.html (Internships feed)  — swipe right = save, left = pass
  Hamburger menu →
    • index-home.html            Internships
    • index-scholarships.html    Scholarships
    • index-extracurriculars.html Extracurriculars
    • index-saved.html           Saved (list + search/filter + detail)
    • index-tracker.html         Application tracker (status circles + expand detail)
    • index-profile.html         Profile (editable; account settings)
  Bell → notifications panel
  + button → blurred info panel
  filter icon → filter sheet

index-profile.html
  • Editable photo (defaults to initials), Bio, Education, Skills, Resume, LinkedIn
  • Common Application → index-application.html
  • Account: change email / password, upgrade / cancel plan, log out, delete account

welcome-gradient-concept.html — the earlier "option 1" welcome concept (kept for reference)
```

## Tech notes

- **Type:** [Hanken Grotesk](https://fonts.google.com/specimen/Hanken+Grotesk) via Google Fonts,
  with `Apercu` listed first so it's used automatically on machines that have it licensed/installed.
- **Images:** in `assets/` (logo + placeholder photos). Swap any of them and keep the filename.
- **Interactions** (swipe, tutorial, notifications, edit sheets, filters) are real JS.
- **Mocks (front-end only, no backend):** auth, the Stripe/Apple Pay payment flow, and outbound
  links like "Visit website" are placeholders. To go live you'd wire **Stripe Elements** + a
  PaymentIntent endpoint for cards, and a real auth/profile API.

### Dev preview helpers (URL query params)

These shortcuts jump straight to a state for review (no effect in normal use):

| Param | Page | Effect |
|-------|------|--------|
| `?tour=1` | home | open the first-run tutorial |
| `?notif=1` | home | open the notifications panel |
| `?open=menu\|filter\|info` | home | open that overlay |
| `?card=N` | feeds | start on the Nth swipe card |
| `?s=N` / `?done` | signup | jump to step N / the done screen |
| `?act=email\|password\|upgrade\|cancel\|logout\|delete` | profile | open that settings sheet |
| `?detail=N` | tracker/saved | open the Nth item's detail |

## Deploy (GitHub Pages)

Push to GitHub, then in **Settings → Pages**, set the source to the `main` branch (root).
The site serves from `index.html`.

---

Prototype only — not production code.
