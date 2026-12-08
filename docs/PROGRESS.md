# TripSplit — build log

This log records what's done, how it was verified, the decisions taken, and what's needed from the owner.
Times are IST, 8 Dec 2026. The deadline is 18:00 today.

## Needs you
- **Google OAuth for the live site** (Google Cloud console → the OAuth client):
  - Authorised JavaScript origin: `https://tripsplit-app.azurewebsites.net`
  - Authorised redirect URI: `https://tripsplit-app.azurewebsites.net/api/auth/callback/google`
  - Branding: privacy policy `https://tripsplit-app.azurewebsites.net/privacy`, then publish the app. It is in Testing mode now, so only listed test users can sign in with Google. Guest sign-in works for everyone.
- **GitHub:** push the repository and link it from the submission (PDF §4.7.1). Nothing has been pushed.
- **`GEMINI_API_KEY`** in `.env.local` is no longer used and can be deleted.
- **Hosting cost:** nothing. App Service Free (F1) + Neon free plan. The first visit after ~20 idle minutes waits for the app to start (about 20–40 s). Delete `rg-tripsplit` and the Neon project after judging if you like.
- **Local `.env.local` now points at Neon** (the same database as the live site). The old local Postgres address is in `../tripsplit-secrets/env.local.backup-before-neon`.

## Decisions
- **Free hosting (8 Dec, later):** the owner didn't want to pay ~US$30 a month. The database moved to Neon's free Postgres (project `tripsplit`, Singapore, PG 18) and the plan to Free F1; the Azure database was deleted.
  - Pooled address for the app (prepared statements off), direct address for migrations; idle connections close after 20 s so Neon scales to zero.
  - LISTEN/NOTIFY is now opt-in (`REALTIME_FANOUT=postgres`): an always-open listener would keep Neon awake and use up its free compute. One instance doesn't need it.
  - No health probe (it would query the database every minute). Always On isn't available on F1.
  - A session cookie whose user no longer exists (the database was replaced) is treated as signed out instead of failing.
- **Azure (8 Dec):** App Service (Linux B1, Node 24) + PostgreSQL Flexible Server 18 (B1ms), the same pattern as the owner's EduFront app, in the same subscription. Replaced the same day by F1 + Neon (above).
  - Region India South Central (Hyderabad): Central India refused every new small database that day (`SkuNotAvailable` in all three zones).
  - One instance, because live presence is kept in memory.
  - Migrations run at startup (`scripts/azure/startup.sh`) and the server starts only if they succeed.
  - The DB firewall lists only the web app's 31 outbound addresses. The DB password and `AUTH_SECRET` were generated into `../tripsplit-secrets/azure.env`, outside the repo.
  - Built on Linux in WSL, so sharp's native binary matches App Service.
- **AI stop ideas (built together, 8 Dec):**
  - Provider: Claude (owner's Anthropic key), model Claude Opus 5.5 at low effort with structured outputs. Free for users, no pricing UI; the PDF asks for none.
  - One call returns both tabs. Results are cached per place for 30 days and shared across trips. 20 new lookups per person per day, 300 site-wide.
  - Only the stop name, coordinates and the trip's first/last stop names are sent. Never money or people.
  - An empty answer for an unknown place is cached and shown honestly instead of retried.
- **Join/leave rule:** a person shares costs from their join day through their last day, both inclusive. Days are calendar days in the trip's time zone (default Asia/Kolkata).
- **"Auto" participants:**
  - An expense split equally with no custom selection is shared by *everyone on the trip that day*.
  - This is worked out when balances are computed, so fixing a join or leave date later re-splits automatically.
- **Admin override:** only an admin can include someone in an expense dated outside their active days.
- **Expense dates:** an expense must fall on a trip day, since the day decides who shares it.
  - Advance bookings use the day they're for (e.g. the hotel's first night). The form says so.
  - A trip can't be shortened while that would leave expenses or joiners outside it.
- **Money:**
  - Integer minor units everywhere.
  - Largest-remainder rounding, with ties broken by join order. `joinedAt` is never changed when a placeholder is claimed, because it sets that order.
- **Multi-currency:** the server recomputes the converted amount from the original amount and rate, using exact BigInt maths rounded half up.
- **Settlement:** the exact minimum number of payments, via a subset DP over zero-sum groups, for up to 18 people with non-zero balances. Above that it falls back to greedy.
- **Concurrency:** version numbers give optimistic locking. Stop order uses fractional indexing with `COLLATE "C"`.
- **Real-time:** SSE + Postgres LISTEN/NOTIFY, with refresh on focus as a fallback.
- **Geocoding:**
  - Results are biased toward the trip's other stops.
  - When a typed name lands more than 4,000 km from every other stop, the match is dropped, because a pin on the wrong continent is worse than no pin.
  - A suggestion the user picks always keeps its coordinates. Trip origin and destination are never dropped.
- **Map tiles:** OpenStreetMap. CARTO started requiring a key.
- **Cache Components disabled:** the app is per-user and live, so plain dynamic rendering is simpler.

## Done and verified

### Foundation
- **Stack:** Next.js 16, TypeScript, Tailwind v4, shadcn/Base UI, Drizzle + Postgres, Auth.js v5 (Google + guest).
- **Money engine:** unit tests cover every §5 case and the §9 numbers.
- **Server actions** for trips, people, stops, expenses and payments; activity log; live events.

### Screens
- Landing, sign-in, `/privacy`, `/offline`, trips list, new trip, join.
- Trip pages: overview, route, expenses, balances, insights/report, people, settings.
- Each page has loading and error states.

### Verified in the browser
Two sessions were used, `localhost` and `127.0.0.1`, as different people.
- **All of §4:** create, invite, join, leave, roles, live sync, route editing, expenses, live balances, close and report.
- **All §5 edge cases:**
  - 5.1/5.2 late joiner and early leaver
  - 5.3/5.4/5.6 partial split and circular debts (Goa test trip: "All square!")
  - 5.5 exact rounding
  - 5.7 concurrent edit refused with a banner
  - 5.8 insert in the middle
  - 5.9 per-leg mode
- **§9 end to end:** every step, numbers matching (total ₹12,600; Neha's share ₹300; 3 payments).
- **§6 extras:**
  - map, travel estimates, UPI QR + partial payments
  - "Why?" breakdown, presence timeline, activity feed, budget
  - multi-currency, including with the rate service failing
  - CSV, print/PDF layout, PWA in a production build
  - undo delete, getting-started checklist, demo trip
- **§7.4:** the FX and Photon requests were forced to fail in the browser; the app degrades gracefully.
- **Phone width (390 px):** every page has no horizontal overflow, and the screenshots were reviewed.
- **Extra checks (final pass):**
  - keyboard and mouse drag reorder on the route, saved across a reload
  - a non-admin sees read-only settings (the currency select now looks disabled like the other fields)
  - the balances slider at Day 2 matches the §9 numbers by hand
- **AI stop ideas (8 Dec, with the owner):**
  - Real Claude results for Jaipur, Panaji, Delhi, Ajmer, Pushkar and Udaipur (≈ 11–15 s, ≈ 1,000 in / 1,000 out tokens each). All five demo stops are cached locally.
  - A second session opened Jaipur from the cache in 16 ms. Jay's "Add to notes" showed up on Neha's page live. A closed trip shows ideas without Add to notes.
  - A made-up stop got "No reliable ideas" rather than invented places.
  - No key, an invalid key, an unreachable endpoint and a zero daily cap each gave a clear message; cached ideas still opened; the rest of the app was unaffected.
  - Phone width: no overflow in the sheet or on the stop cards.

- **Live site (8 Dec, https://tripsplit-app.azurewebsites.net):**
  - `/api/health` → `{"ok":true,"release":"<commit>"}`. Migrations applied on first start.
  - Demo copy opened in one click. Realtime change events arrived through App Service immediately (raw EventSource check). Presence showed the other user.
  - AI ideas: Jaipur fetched from Azure in about 15 s, then Delhi, Ajmer, Pushkar and Udaipur; all five now open from the cache in 0.5 s.
  - Every §5 case re-checked live with two separate browsers (see `docs/REQUIREMENTS.md` 10.4).
- **After the move to F1 + Neon (8 Dec):** migrations applied to Neon; 43 tests and the build pass; locally and live, the demo opened (balance ₹8,978.33), a second guest claimed Riya's spot and saw "1 other here", and an idea Aman added to the notes appeared on Riya's open page. AI ideas for the five demo stops were fetched again into Neon (≈ 11–13 s each) and open from the cache in 0.5 s.

### Docs
- `README.md` covers everything §8.2 asks for, including declared libraries and screenshots.
- `docs/REQUIREMENTS.md`: every line is ☑ except the owner-excluded items.
- Demo video (PDF §8.3): `docs/demo/tripsplit-demo.webm`, 90 seconds, captioned, recorded from the production build by `scripts/demo-video.mjs`. Sampled frames reviewed by eye.

### Commits
Local only, never pushed. The secrets scan of the tree and the full history is clean.

## Final summary
Every requirement in `docs/REQUIREMENTS.md` is built and verified, and the app is live at https://tripsplit-app.azurewebsites.net with every §5 case re-checked there. Only linking the GitHub repository is left to the owner. The AI stop ideas (§9 step 8) were added on 8 Dec with the owner. The optional demo video is done. Checks at the final commit:
- `npm run typecheck`, `npm run lint` and `npm test` (43 passing) are clean.
- `npm run build` succeeds, and the production server was run and clicked through.

Fixes made in the last pass:
- Expense and trip dates are kept consistent.
- Server-side geocoding is biased toward the trip and sanity-checked.
- Clearer wording on the People page and on expense rows.
- The report uses real names when printed.
- Sheets no longer flicker while closing.
- The undo toast lasts 10 seconds.
- Unused packages were removed.

Left for the owner: the Google OAuth settings for the live URL, and publishing the GitHub repository.
