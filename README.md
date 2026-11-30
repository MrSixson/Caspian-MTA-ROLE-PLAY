# Caspian RolePlay Website

Official Persian RTL website and community portal for Caspian RolePlay.

## Frontend
- `index.html` — cinematic homepage
- `guide.html` — Persian player onboarding guide
- `contact.html` — verified community contact hub
- `faq.html` — searchable Persian help center
- `404.html` — branded not-found page
- `tickets.html` — account sign-in/sign-up and player ticket submission
- `staff.html` — public staff and server-rank directory
- `support.html` — official donation page (Donito only: https://donito.me/dj_caspian)
- `admin.html` — restricted admin console for ticket status and staff profiles
- `assets/css/` — responsive visual system
- `assets/js/faq.js` — client-side FAQ search
- `assets/js/site-tools.js` — copy/share, back-to-top, password visibility and image loading helpers
- `assets/js/` — navigation, Supabase portal logic and safe public config

## Backend and database
- `supabase/caspian_schema.sql` — database tables, indexes, explicit API grants and Row Level Security policies
- `backend/bootstrap_admin.py` — trusted one-time Python helper to assign the first owner/admin role
- `backend/requirements.txt` — pinned Python dependency

### Important separation
Do not connect this site to the existing DJ Caspian Supabase project. The Caspian RolePlay portal needs its own dedicated Supabase project. The existing DJ project is unrelated and was not modified.

### Setup checklist
1. The dedicated Supabase project `Caspian MTA` is created in `eu-central-1` (Frankfurt).
2. The initial schema and hardening migration are applied to that project; all five public tables have RLS enabled.
3. `assets/js/config.js` contains only the project URL and publishable key. Never place a service-role/secret key in browser code.
4. Create the first owner account from `tickets.html`, then copy its Auth user UUID from Supabase Authentication > Users.
5. Follow `backend/README.md` to assign the initial `owner` role using the Python helper from a private machine.
6. Sign in at `admin.html` and add the approved staff list. The public support page uses a fixed Donito destination.
7. Test a normal player account and a staff account before public launch.

## Security notes
- Ticket access is restricted by RLS to the ticket owner and authorized staff.
- Player and admin ticket lists support client-side search and status filtering; status changes require confirmation.
- Staff roles cannot be assigned from the public browser UI.
- The Python bootstrap helper uses a service-role key only in a private local environment.
- The donation page links only to the official Donito destination: https://donito.me/dj_caspian. No other payment route is permitted.
- Never commit secrets, passwords, service-role keys or private environment files.

## Run locally
Open `index.html` for the static homepage. Portal authentication and database-backed features require the dedicated Supabase project configuration.

## Publish with GitHub Pages
In repository Settings > Pages, select **Deploy from a branch**, choose `main` and `/ (root)`, then save.


## Automated checks
- GitHub Actions runs `scripts/check-site.mjs` on pull requests and pushes to the main/development branches.
- The workflow checks local HTML references, the official Donito destination, public Supabase configuration and JavaScript syntax.


## Community portal improvements (30 Nov 2026)
- Global Persian page search with `Ctrl+K` / `/` shortcuts, accessible dialog, and live result count.
- Network connectivity feedback and resilient clipboard/share fallbacks.
- Native mobile navigation close behavior for Escape and outside clicks.
- Public PWA manifest and versioned offline cache for public information pages.
- Authenticated `admin.html` and `tickets.html` are deliberately excluded from service-worker caching and crawler indexing.
- Branded offline fallback, service-status transparency page, and official updates empty state.
- Referrer policy, external-link safety normalization, image-alt checks, PWA manifest validation, and service-worker syntax checks.
- The service status page does not claim live server health or player counts until a trusted status endpoint is configured.
- The updates page does not invent announcements; it remains empty until approved content is published.


## Portal usability batch (30 Nov 2026)
- Added `assets/js/portal-ux.js` for character counters, inline validation, email normalization, Caps Lock hints, Enter-to-submit, focus guidance, busy states and sign-out confirmation.
- Added accessible live status announcements and reduced-motion-aware loading feedback.
- Added client-side HTTPS validation for staff avatar URLs and clearer input-length feedback.
- Removed duplicate status and updates navigation entries from the support and admin headers.
- These are browser-side usability safeguards only; Supabase Row Level Security remains the actual authorization boundary.


## Portal UX batch (30 Nov 2026, follow-up)
- Added Persian ticket category and status labels in player/admin lists.
- Added live character counters and minimum-length feedback to ticket and staff fields.
- Added manual refresh controls for player tickets, admin tickets and the public staff directory.
- Added close controls and Escape-key handling for ticket conversations.
- Added accessible live status announcements for portal feedback messages.
- Added safe broken-avatar fallback and responsive refresh controls.
- Added auth-state refresh handling so ticket visibility follows sign-in/sign-out changes.
- Removed duplicate navigation destinations found during review and added a CI check to prevent them returning.
- All changes are client-side/static-site only; no Supabase schema, policy, account or production data was changed.
