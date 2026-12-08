# TripSplit — plan the route, split the bill, settle fair

TripSplit is a shared planner for multi-stop group trips. One person creates the trip, everyone else joins with a link or a 6-letter code. They can join before the trip or halfway through it. Together the group plans the route stop by stop, with a different way of travelling for each leg, and logs costs as they happen. TripSplit keeps a live balance for everyone. When the trip is closed it produces a report and the smallest set of payments that settles everyone exactly.

It is built for the trips that break simple bill-splitters:

- someone joins on Day 4, or leaves on Day 5
- a hotel is booked weeks before anyone leaves
- a dinner is shared by only three of the four people
- friends pay each other back in circles

> Built for **GDG IIT Patna × Hack2Skill — TripSplit** (vertical: group travel planning and expense splitting).
> Requirement-by-requirement checklist with how each was verified: [`docs/REQUIREMENTS.md`](docs/REQUIREMENTS.md).

**Live:** <https://tripsplit-app.azurewebsites.net> · **Code:** <https://github.com/frhnx11/tripsplit> (Azure App Service + Neon Postgres). **Try it:** open [`/demo`](https://tripsplit-app.azurewebsites.net/demo). One click signs you in as a guest and gives you your own copy of the pre-filled **Rajasthan Trip** from §9 of the problem statement:

- Delhi → Jaipur → Ajmer → Pushkar → Udaipur
- Aman, Riya and Karan, plus Neha, who joins on Day 4
- 12 expenses, a budget, and UPI IDs

| Overview                                           | Route + map                                  | Balances                                           |
| -------------------------------------------------- | -------------------------------------------- | -------------------------------------------------- |
| ![Overview](docs/screenshots/overview-desktop.png) | ![Route](docs/screenshots/route-desktop.png) | ![Balances](docs/screenshots/balances-desktop.png) |

| Phone: overview                          | Phone: add expense                          | Phone: insights                          | Phone: route                          |
| ---------------------------------------- | ------------------------------------------- | ---------------------------------------- | ------------------------------------- |
| ![](docs/screenshots/overview-phone.png) | ![](docs/screenshots/add-expense-phone.png) | ![](docs/screenshots/insights-phone.png) | ![](docs/screenshots/route-phone.png) |

More screenshots are in [`docs/screenshots/`](docs/screenshots/): landing, expenses, insights, people, at desktop and phone sizes.

**Demo video:** [`tripsplit-demo.webm`](https://github.com/frhnx11/tripsplit/releases/download/v1.0/tripsplit-demo.webm) (a release asset, to keep the repository small) is a 90-second captioned walkthrough of the demo trip: route, adding an expense, balances and the "why" breakdown, the people timeline, and closing the trip for the final report.

---

## Submission summary

### Chosen vertical

**Travel: group trip planning with fair cost splitting** (the TripSplit problem statement). The persona is a group of 3–10 friends on a multi-stop trip who plan together and pay for things as they go, where:

- people join late or leave early, so they must not pay for days they weren't there
- bookings are paid weeks ahead by one person
- some costs are shared by only part of the group
- everyone edits at once from their phones

### Approach and logic

1. **Money is plain, tested code, never AI.** Amounts are integers in minor units. Each expense is split among the people _active on its date_ (their join and leave days), with largest-remainder rounding so splits always add up exactly. Balances are `paid − share ± payments`, and the settle-up plan uses the provably fewest payments ([details](#how-the-money-logic-works)).
2. **A trip assistant that reasons over the user's context.** [`src/lib/assistant.ts`](src/lib/assistant.ts) is a rules engine that looks at _who is viewing_, _today's date in the trip's time zone_, everyone's join and leave days, balances, the settle-up plan, the budget and the route. It returns a ranked list of next steps for that person, for example:
   - "Pay Riya ₹500 — Riya leaves after today"
   - "Neha should pay for the next shared bill" (the active person who owes the group most)
   - "95% of the budget is gone with 2 days left — keep to about ₹500 a day"
   - "The trip is over — close it"

   It is deterministic and unit-tested ([details](#trip-assistant)).

3. **AI only where it helps and can't do harm.** Claude suggests places to visit and local food for each stop. Results are cached per place, rate-limited, validated against a schema, and never touch money ([details](#ai-stop-ideas)).
4. **Built for many editors at once.** Version checks refuse stale saves, fractional indexing lets two people insert stops at the same time, and Server-Sent Events push every change to everyone's open pages.

### How it works

1. **Create** a trip (dates, currency, time zone, optional budget) and **invite** the group with a link or a 6-letter code. People can claim a placeholder the admin added, and join mid-trip from a chosen day.
2. **Plan the route** stop by stop, with a travel mode and times for each leg, on a map. Ask for AI ideas for any stop.
3. **Add expenses** as they happen, or ahead of time for bookings: split equally, by exact amounts, percentages or shares, among everyone on the trip that day or a chosen few. Foreign currency is converted.
4. **Balances update live** for everyone, with a "why?" breakdown of each person's share. The **trip assistant** tells each person what to do next.
5. **Settle up** with the fewest payments (UPI links included), then **close** the trip to lock expenses and get the final report and charts.

Under the hood:

- Next.js 16 App Router: server components read the trip, and server actions write it.
- Every action checks the caller's membership and role, and validates its input with zod.
- PostgreSQL through Drizzle stores the data.
- Writes publish an event that open pages receive over SSE.

### Assumptions

- **One currency per trip.** Expenses in another currency are converted at a rate entered or fetched when they're added, and stored with the original amount.
- **Days are calendar days in the trip's time zone.** A person shares an expense if its date falls inside their active window. Join and leave days are inclusive ("leaves after Day 5" means they still share Day 5).
- **An expense belongs to one day.** Advance bookings are dated to the day they are _for_ (a hotel to its check-in day), so they're split among the people on the trip that day, not on the day they were paid. Someone who joins later can be included explicitly.
- **The admin is trusted** to fix join and leave days and to include someone outside their window explicitly. Every change is recorded in the activity feed.
- **Payments between friends happen outside the app** (UPI, cash). The app records them and adjusts balances; it doesn't move money.
- **Small groups.** The fewest-payments search is exact for up to 18 people with non-zero balances, and falls back to greedy matching above that.
- **Guests are welcome.** Anyone can use the app with just a name. Google sign-in is optional, for using it across devices.

---

## Features

### Trips and people (PDF §4.1)

- **Create a trip:** name, origin, destination, dates and base currency.
- **Invite people:** share a link, a code or a QR code. The native share sheet is used where the device has one.
- **Join at any time:**
  - The app records when someone joined (`joinedAt`) and which trip day they start sharing costs from.
  - Anyone joining mid-trip picks that day; it defaults to today.
  - Admins can also add people by name before they have an account. When those people open the invite, they **claim** their spot, keeping their history. The join form suggests the spot whose name matches theirs.
- **Leave early:** mark someone as having left after a given day. They aren't charged for anything automatically split after that. If a later expense still names them explicitly, the app warns you.
- **Roles:**
  - The **admin** manages people, join and leave days, trip settings, closing and reopening, the invite code, and deleting the trip.
  - **Members** add and edit expenses and the route.
  - Every rule is enforced on the server, not only in the interface.
- **Everyone sees the same live data.** Changes appear for everyone instantly, with a toast saying who changed what. A "who's here now" indicator shows who else has the trip open.

### Route planning (PDF §4.2)

- **Stops:** origin, destination and any number of stops in between. You can add, edit, delete and reorder them at any time:
  - by **drag and drop** (mouse, touch or keyboard)
  - with "move up/down" in each stop's menu
  - with an **"insert here" button between any two stops**
- **Travel mode per leg:** car/cab, bus, train, flight, bike/two-wheeler, walking, ferry or other. You can change it at any time for any single leg.
- **Stop details:** planned arrival and departure (in the trip's time zone), how long you stay, and notes.
- **Place search:** suggestions are biased toward the region of your trip, so "Pushkar" means Rajasthan.
- **AI ideas per stop (§9 step 8):** places to visit and local food for every stop, suggested by Claude. See [AI stop ideas](#ai-stop-ideas) below.

### Expenses (PDF §4.3)

- **Entry in a few taps:**
  - one big amount field
  - quick title chips ("Dinner", "Cab", "Hotel"…), category, day and payer
  - the split defaults to **everyone on the trip that day**
- **Split types:** equal among selected people, exact amounts, shares, or percentages. A live preview shows each person's exact share before you save.
- **Late joiners and leavers:**
  - An expense on Day 2 never automatically includes someone who joins on Day 4.
  - Only an admin can deliberately include someone outside their days, and the sheet marks such a person clearly.
- **Booked in advance:** fixed costs (hotels, tickets) are entered up front with who pays and who shares. They are dated to the day they are _for_, and the form explains that.
- **Exact rounding:** splits always add up to the total, to the paisa. For example, ₹1,000 ÷ 3 is ₹333.34 + ₹333.33 + ₹333.33.
- **Other:** undo delete, search, and filters (mine / I paid / category / booked in advance).

### Live balances (PDF §4.4)

- Every person's running net balance (gets back / owes), with a bar for paid vs. share.
- **"Balances as of":** a slider replays how the balances built up, day by day.
- **"Why?" breakdown:** each balance lists every expense and payment behind it. It also says _why_ someone wasn't charged, e.g. "Not charged — joined Day 4".

### End-of-trip analysis (PDF §4.5)

- An admin **closes the trip**: expenses and the route lock and the report becomes final. People can still record payments, and an admin can reopen the trip.
- The report has:
  - total cost, average per person and per day, and the biggest expense
  - per-person spend: what each person consumed vs. what they paid
  - a category donut, with a one-line takeaway
  - a day-by-day chart, stacked by category
  - "who spent on what", by person and category
  - a **paid vs. consumed** chart
  - the **minimised settlement plan**
- Every chart also gives its exact numbers, either as a labelled value legend or a "Show numbers" table, so nothing relies on colour alone.

### Experience (PDF §4.6)

- **Design:** a "Sticker Pop" design system (warm cream, ink outlines, chunky shadows, one typeface). It is documented in [`docs/DESIGN.md`](docs/DESIGN.md).
- **Mobile first:**
  - On phones: a bottom tab bar with a central "+" for adding expenses, and full-screen sheets.
  - On desktop: a sidebar and two-column layouts.
  - Both were checked for horizontal overflow at 390 px.
- **States:** a loading skeleton for each page, friendly empty states with the next action, error boundaries, an offline page, and inline form errors.
- **Accessibility:**
  - Proper labels, `aria` on custom controls, and keyboard drag-and-drop.
  - Focus rings, the exact numbers behind every chart, and no information carried by colour alone.

---

## Extra features (PDF §6)

Every item below is built, working, and was checked in the browser.

| Feature                           | What it does                                                                                                                                                                                                                                                                                                  |
| --------------------------------- | ------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------- |
| **AI stop ideas**                 | ✨ **Ideas** on every stop: about 5 places to visit and 5 local foods from Claude, each with why it's worth it, a practical tip, a rough price level, an **Open in Maps** link to check it, and **Add to notes**, which puts it in the stop's notes for the whole group. See [AI stop ideas](#ai-stop-ideas). |
| **Route map**                     | Leaflet + OpenStreetMap map of the stops with numbered pins and the route line. It updates live. Stops it can't place are listed with a "Find on map" button.                                                                                                                                                 |
| **Travel-time estimates per leg** | Distance, plus a duration estimate for the chosen mode. You can type the real duration instead; the estimate is used when it's left blank.                                                                                                                                                                    |
| **UPI settle-up**                 | People can add their UPI ID. The settle-up screen offers a UPI deep link and a **QR code** for the exact amount, partial payments, and "mark paid" with a history.                                                                                                                                            |
| **"Why do I owe this?"**          | A per-person breakdown of every expense and payment, including exclusions with reasons.                                                                                                                                                                                                                       |
| **Presence timeline**             | "Who's there when": a day-by-day chart of each person's days on the trip.                                                                                                                                                                                                                                     |
| **Activity feed**                 | Who added, edited, deleted, moved or settled what, and when.                                                                                                                                                                                                                                                  |
| **Live presence + toasts**        | Shows who else is viewing the trip right now, and announces their changes as they happen.                                                                                                                                                                                                                     |
| **Budget**                        | An optional group budget, with a progress bar on the overview.                                                                                                                                                                                                                                                |
| **Multi-currency expenses**       | Pay in USD, EUR, THB, JPY and more. The day's ECB rate is filled in (Frankfurter API) and can be edited. Conversion is exact integer maths, and the original amount is kept on the expense. If the rate service is down, you type the rate yourself.                                                          |
| **CSV export**                    | Expenses with each person's share, plus balances and the settlement plan. Cells that could be read as spreadsheet formulas are neutralised.                                                                                                                                                                   |
| **Printable report / "Save PDF"** | A print stylesheet turns the trip report into a clean PDF: no navigation, real names, no buttons.                                                                                                                                                                                                             |
| **Installable PWA**               | A web app manifest, maskable and Apple icons, a service worker and an offline page. Trip data is never cached, so balances are never stale.                                                                                                                                                                   |
| **Shares and percentage splits**  | Beyond equal and exact splits.                                                                                                                                                                                                                                                                                |
| **Undo delete**                   | Deleting an expense can be undone for 10 seconds.                                                                                                                                                                                                                                                             |
| **Getting-started checklist**     | New trips show three steps: route, invite, first expense. Each step ticks itself off.                                                                                                                                                                                                                         |
| **Conflict-safe editing**         | If two people edit the same thing, the second save is refused with a clear "load their version" banner instead of silently overwriting.                                                                                                                                                                       |
| **One-click demo trip**           | `/demo`, with your own fresh copy of the §9 scenario.                                                                                                                                                                                                                                                         |
| **Guest sign-in**                 | Sign in with just a name, no account needed (60-day session). Google sign-in also works.                                                                                                                                                                                                                      |

---

## Trip assistant

The trip's main page has a **Trip assistant** card with up to four next steps for the person looking at it, most urgent first. It is a deterministic rules engine ([`src/lib/assistant.ts`](src/lib/assistant.ts), 19 tests in [`assistant.test.ts`](src/lib/assistant.test.ts)). It takes no AI calls and reads every amount from the ledger, so it always agrees with the Balances page.

| Situation (context it reads)                                      | What it says                                                                                                                                           |
| ----------------------------------------------------------------- | ------------------------------------------------------------------------------------------------------------------------------------------------------ |
| You owe someone in the settle-up plan                             | "Pay Riya ₹500". Ranked first if that person's last day is today or tomorrow                                                                           |
| Someone owes you                                                  | "Karan owes you ₹200". A warning if Karan leaves after today or tomorrow                                                                               |
| (Admin) a leaver still owes or is owed money between other people | "Karan leaves after today and still owes ₹200"                                                                                                         |
| Shared bills keep coming                                          | "Neha should pay for the next shared bill": the person _active today_ who owes the group most, so the next payment evens things out without a transfer |
| Budget set, trip under way                                        | Daily allowance left, or "95% of the budget is gone with 2 days left" when spending runs 15 points ahead of the days elapsed; "₹5,000 over budget"     |
| Trip dates are over but it's still open                           | "The trip is over — close it" (admins get the button)                                                                                                  |
| Before the trip starts                                            | "Starts in 3 days — add advance bookings"                                                                                                              |
| Route gaps                                                        | "How are you getting to Ajmer?" / "Udaipur has no arrival time"                                                                                        |
| Only the organiser so far                                         | "Invite your group"                                                                                                                                    |
| Trip closed                                                       | Payments still to settle, or "Everyone is square"                                                                                                      |

## AI stop ideas

PDF §9 step 8 asks the app to suggest places to visit and local food for each stop. Open **✨ Ideas** on any stop card (or "Ideas for this stop" in its ⋮ menu).

**What it shows:** a one-line intro to the place, then two tabs, **Places to visit** and **Local food**. Each idea has the area (or, for food, where to try it), why it's worth it, a practical tip, and a rough price level (Free / Cheap / Mid-range / Pricey). **Open in Maps** searches Google Maps so people can check a suggestion is real. **Add to notes** appends a one-line bullet to the stop's notes; everyone on the trip sees it live, and it appears in the activity feed.

**How it works** ([`src/server/ideas.ts`](src/server/ideas.ts), [`src/lib/ideas.ts`](src/lib/ideas.ts)):

- **Model:** Claude Opus 5.5 through the official Anthropic SDK, at low effort, with **structured outputs**: the API returns JSON that matches a fixed schema, and the server validates and tidies it again (trims, removes duplicates, caps each tab at 6).
- **Honest when unsure:** the model is told to suggest only real places it is confident about. For a stop it doesn't know (a private farm, a typo) it returns nothing, and the app says so instead of showing made-up places.
- **What is sent to Anthropic:** only the stop's name, its coordinates, and the names of the trip's first and last stops (to tell same-named places apart). Never people's names, notes, amounts or expenses.
- **Shared cache:** results are stored per place (normalised name + coordinates rounded to ~11 km) for 30 days, so the same place on any trip opens instantly at no cost. Every copy of the demo trip reuses the five Rajasthan stops. Renaming a stop gets fresh ideas.
- **Limits:** 20 new lookups per person per day and 300 for the whole site. **Refresh** is allowed once ideas are more than 10 minutes old. Concurrent requests for the same place share one call.
- **Never money:** the AI code never reads or writes expenses, balances or settlements. Price levels are display text only.
- **Cost:** a fresh lookup uses about 1,000 input and 1,000 output tokens (≈ $0.025). Cached lookups are free.

**When it fails:** the rest of the app is unaffected. With no `ANTHROPIC_API_KEY` the sheet says AI ideas aren't set up; a rejected key, a timeout (45 s), an unreachable service or a reached limit each show a clear message. If ideas were saved for that place before, they are still shown, with a note saying why they weren't refreshed.

---

## How the money logic works

All money logic is ordinary deterministic code in [`src/lib/money`](src/lib/money), covered by unit tests. No AI is involved in any calculation.

### Amounts

- Every amount is an **integer in minor units** (paise, cents, yen).
- **Splitting** uses the _largest remainder_ method. Each person gets the floor of their exact share. The leftover minor units go to the largest fractional parts, ties broken by join order. Splits therefore always add up exactly and give the same result every time.
- **Foreign amounts** are converted with BigInt arithmetic, rounding half up, never floats. The server recomputes the converted amount itself rather than trusting the browser.

### Late joiners and early leavers

- Each person has an **active window**: `activeFrom` is the first day they share costs and `activeUntil` the last (empty means "to the end"). Days are calendar days in the trip's time zone.
- An expense has a **participant mode**:
  - **auto** (the default "split equally between everyone on the trip that day"): the people are worked out _when balances are computed_. That means everyone whose active window includes the expense's day. Fixing someone's join or leave day later re-splits every affected expense automatically.
  - **custom**: exactly the listed people. Only an admin may list someone outside their active window. This is how "explicitly included" works (PDF §4.3/§5.1).
- If nobody is active on an auto expense's day, the payer carries it alone, and the app explains this in the "Why?" breakdown.
- Expense dates must fall within the trip. A trip can't be shortened while that would leave expenses, joiners or leavers outside its dates.

### Balances

- `net = paid − share + payments sent − payments received`.
- The payer's own share is simply part of their share, so nobody owes themselves (§5.4).
- Balances can be computed "as of" any day.

### Settlement: fewest payments

1. Everyone's net balance is computed. The balances sum to zero.
2. The engine looks for the **largest number of disjoint zero-sum groups** of people. A group of _k_ people settles in _k − 1_ payments, so the total number of payments is `people with a non-zero balance − groups`. This is the provable minimum.
3. It uses an exact subset search for up to 18 people with non-zero balances. Above that it falls back to greedy matching (largest debtor pays largest creditor).

Circular debts (A→B→C→A, §5.6) net to zero and disappear. This was checked in the browser too: three people who each paid for the next one all show "settled", with no payments needed.

### Concurrency (§5.7, §5.8)

- **Versions:** trips, stops, expenses and people carry a version number. A save based on an old version is rejected and the editor sees "Someone else just changed this", with a button to load the latest.
- **Stop order** uses **fractional indexing** (`COLLATE "C"` keys). Inserting a stop between two others writes one row and never renumbers the rest, so simultaneous inserts can't clobber each other.
- **Live updates:** every write is pushed to the trip's open pages over Server-Sent Events. Pages also refresh when the tab regains focus. With more than one server instance, set `REALTIME_FANOUT=postgres` so events travel between instances through Postgres `LISTEN/NOTIFY`.

---

## Quality

| Area              | What's in place                                                                                                                                                                                                                                  |
| ----------------- | ------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------ |
| **Tests**         | 97 unit tests (`npm test`) on all the logic that decides anything: splits, rounding, late joiners, settle-up, currency conversion, the trip assistant, rate limiting, input validation.                                                          |
| **CI**            | [`.github/workflows/ci.yml`](.github/workflows/ci.yml) runs the format check, lint, type check, tests and production build on every push.                                                                                                        |
| **Security**      | See [`SECURITY.md`](SECURITY.md): server-side membership checks on every action, zod validation, rate limits, security headers, no secrets in the repo.                                                                                          |
| **Accessibility** | axe-core reports no violations on any page. The app also has a skip link, labelled controls, keyboard-usable sheets and menus, charts backed by tables, and colour never used alone.                                                             |
| **Efficiency**    | One parallel query batch per trip page. Indexes on every trip-scoped table. The map and charts load only on the pages that use them. AI ideas are cached per place for 30 days. The database closes idle connections, so it can sleep when idle. |

## Tech stack

- **Framework:** Next.js 16 (App Router, Server Actions, Turbopack) · React 19 · TypeScript.
- **Database:** PostgreSQL with Drizzle ORM and migrations in [`drizzle/`](drizzle/).
- **Auth:** Auth.js v5, with Google OAuth and a guest credentials provider (JWT sessions).
- **UI:** Tailwind CSS v4 · shadcn/ui component structure on Base UI primitives · lucide icons · Bricolage Grotesque (Google Fonts via `next/font`).
- **Charts:** Recharts. **Map:** Leaflet + react-leaflet with OpenStreetMap tiles. **Place search:** Photon (komoot).
- **Realtime:** Server-Sent Events (Postgres LISTEN/NOTIFY across instances, optional).
- **AI:** Claude Opus 5.5 via the Anthropic TypeScript SDK (`@anthropic-ai/sdk`) with structured outputs, for stop ideas only.
- **Testing:** Vitest, 97 unit tests across 8 files: money engine, trip assistant, rate limiter, input validation, formatting, travel estimates, AI-ideas helpers. ESLint and Prettier; GitHub Actions CI.

## Setup

You need **Node.js 20+** (developed on Node 24) and **PostgreSQL 14+**.

```bash
git clone <this repo> && cd tripsplit
npm install

# 1. Configure (see the table below)
cp .env.example .env.local
npx auth secret            # writes AUTH_SECRET into .env.local

# 2. Create the database and tables
createdb tripsplit         # or create it in pgAdmin
npm run db:migrate

# 3. Run
npm run dev                # http://localhost:3000
```

Then open <http://localhost:3000/demo> for the pre-filled trip, or sign in as a guest and create your own.

Useful scripts:

| Script                                                                  | What it does                                                                                                                       |
| ----------------------------------------------------------------------- | ---------------------------------------------------------------------------------------------------------------------------------- |
| `npm run dev`                                                           | Development server                                                                                                                 |
| `npm run build && npm start`                                            | Production build and server (`output: "standalone"`, ready for a container)                                                        |
| `npm test`                                                              | Unit tests (money engine, trip assistant, AI-ideas helpers)                                                                        |
| `npm run typecheck` · `npm run lint`                                    | Type checks and lint                                                                                                               |
| `npm run db:migrate` · `npm run db:studio`                              | Apply migrations · browse the database                                                                                             |
| `node scripts/screenshots.mjs docs/screenshots http://localhost:3000`   | Re-take the README screenshots (needs Chrome and a running app)                                                                    |
| `node scripts/demo-video.mjs <out.webm> http://localhost:3000 <ffmpeg>` | Re-record the demo video (needs Chrome, ffmpeg with VP9, and a running app; it adds an expense to a fresh demo copy and closes it) |

### Environment variables

| Variable                               | Required | Purpose                                                                                                                                       |
| -------------------------------------- | -------- | --------------------------------------------------------------------------------------------------------------------------------------------- |
| `DATABASE_URL`                         | yes      | PostgreSQL connection string. On Neon, the pooled one (host ends in `-pooler`).                                                               |
| `DATABASE_URL_UNPOOLED`                | no       | Direct connection for migrations (Neon). Falls back to `DATABASE_URL`.                                                                        |
| `REALTIME_FANOUT`                      | no       | `local` (default, one server instance) or `postgres` (LISTEN/NOTIFY between instances).                                                       |
| `AUTH_SECRET`                          | yes      | Secret for signing sessions (`npx auth secret`).                                                                                              |
| `AUTH_GOOGLE_ID`, `AUTH_GOOGLE_SECRET` | no       | Google OAuth client. Without them the Google button is hidden and guest sign-in still works. Redirect URI: `<site>/api/auth/callback/google`. |
| `ANTHROPIC_API_KEY`                    | no       | Claude API key for AI stop ideas. Without it the Ideas sheet says AI ideas aren't set up; everything else works.                              |
| `NEXT_PUBLIC_APP_URL`                  | no       | Public base URL of the deployment.                                                                                                            |

No secrets are committed. `.env*` files are git-ignored except `.env.example`.

### External services and failures

All external services are optional, and only Claude needs a key. The core app (trips, expenses, balances, settlement) never depends on them.

| Service                 | Used for                          | If it fails                                                                                                                                                                             |
| ----------------------- | --------------------------------- | --------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------- |
| OpenStreetMap tiles     | Map background                    | The map shows a blank background; pins, route and everything else keep working.                                                                                                         |
| Photon (komoot)         | Place suggestions and coordinates | Suggestions don't appear and the field is plain text. Stops save without a pin and can be placed later ("Find on map"). Lookups time out after 2.5 s and never block a save.            |
| Frankfurter (ECB rates) | Suggested exchange rate           | The form says the rate couldn't be fetched and you type it in.                                                                                                                          |
| Anthropic (Claude)      | AI stop ideas                     | The Ideas sheet explains what went wrong (not set up, key rejected, timed out, unreachable, daily limit) and shows previously saved ideas when there are any. Nothing else is affected. |
| Google OAuth            | Sign-in                           | Guest sign-in still works.                                                                                                                                                              |

## Deployment (Azure)

The live site runs on **Azure App Service** (Linux, Node 24, Free F1 plan, India South Central) with **Neon** serverless Postgres (PostgreSQL 18, free plan, Singapore). Both are free, which suits a hackathon's traffic. The web app is created by one re-runnable script, and every deploy is one command.

The Neon project is linked with `neon init` (config in [`neon.ts`](neon.ts)); `neon env pull` writes its two addresses to `.env.local`.

```bash
az login
bash infra/azure/provision.sh   # resource group, plan, web app, app settings
bash scripts/azure/deploy.sh    # build the committed HEAD on Linux, upload, wait for /api/health
```

- **Secrets** reach Azure only as App Service settings. `provision.sh` reads the Neon addresses and `AUTH_SECRET` from a file outside the repo, and the optional Google and Anthropic keys from `.env.local`. It never prints them. The package refuses to build if any `.env` file would be included.
- **Database:** app queries use Neon's pooled address (PgBouncer, so prepared statements are off); migrations use the direct one. Connections use TLS with channel binding. Idle connections close after 20 s so the database can scale to zero.
- **Build:** [`scripts/azure/package.sh`](scripts/azure/package.sh) builds on Linux (WSL on Windows), so native modules match App Service. It zips Next's standalone server, its static files, and a small migration runner.
- **Start:** [`scripts/azure/startup.sh`](scripts/azure/startup.sh) applies any new migrations from [`drizzle/`](drizzle/) first and starts the server only if they succeed, so new code never runs on an old schema.
- **Health:** [`/api/health`](src/app/api/health/route.ts) checks the database and reports the deployed commit. `deploy.sh` waits until the site reports the new release. There is no App Service health probe: it would call the database every minute and keep it awake.
- **Cold starts:** the Free plan has no Always On, so after about 20 idle minutes the app sleeps and the next visit takes roughly 20–40 s to start. Neon wakes in under a second. The Free plan allows 60 CPU minutes a day.
- **One instance:** live presence ("who's viewing") and change events are kept in memory, so the plan runs a single instance. A listener held open for LISTEN/NOTIFY would stop Neon from ever sleeping, so that is off unless `REALTIME_FANOUT=postgres`.
- **Google sign-in** needs the site added to the OAuth client: authorised JavaScript origin `https://tripsplit-app.azurewebsites.net`, redirect URI `https://tripsplit-app.azurewebsites.net/api/auth/callback/google`.

## Project structure

```
src/
  app/                 routes: landing, /signin, /demo, /join/[code], /trips, /t/[tripId]/*, /privacy, /offline, API routes
  components/trip/     trip screens (overview, route, expenses, balances, insights, people, settings) and sheets
  lib/money/           deterministic money engine + tests (split, allocate, balances, settle, fx, analysis)
  server/              server actions, auth/session guards, realtime, geocoding, AI stop ideas, demo seed
  db/                  Drizzle schema and client
drizzle/               SQL migrations
infra/azure/           provision.sh: the Azure web app and its settings, re-runnable
neon.ts                Neon project config (neon init)
scripts/azure/         package, deploy and startup scripts, migration runner
.github/workflows/      CI: format, lint, types, tests, build
SECURITY.md            how the app is secured
docs/                  requirements checklist, design system, progress log, screenshots
```

## Open-source libraries and boilerplate (declared per PDF §10)

**Boilerplate:**

- The project started from `create-next-app` (Next.js).
- UI primitives were generated with the **shadcn/ui** CLI (Base UI flavour) and then restyled for this design.

**Runtime libraries:**

- Next.js · React · Auth.js (`next-auth`, `@auth/drizzle-adapter`)
- Drizzle ORM · postgres.js
- Base UI · shadcn · Tailwind CSS · tw-animate-css · class-variance-authority · `cn` · lucide-react
- Recharts · Leaflet · react-leaflet
- dnd-kit (`@dnd-kit/core`, `sortable`, `modifiers`, `utilities`)
- fractional-indexing · qrcode.react · sonner
- zod · date-fns · `@date-fns/tz` · nanoid · server-only
- `@anthropic-ai/sdk` (Claude, for AI stop ideas)

**Development tools:**

- TypeScript · ESLint (`eslint-config-next`)
- Prettier (+ Tailwind plugin)
- Vitest · drizzle-kit · tsx · dotenv
- sharp (renders the app icons, `scripts/make-icons.mjs`)

**Data and services:**

- © OpenStreetMap contributors (map tiles)
- Photon by komoot (geocoding)
- Frankfurter (European Central Bank reference rates)
- Google Fonts: Bricolage Grotesque

All of these are used under their open-source licences. No other code was copied in.
