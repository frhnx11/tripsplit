# TripSplit — build log

Live log of what's done, what's verified, decisions taken, and anything needed from the owner.
Times are IST, 8 Dec 2026.

## Needs you (when you wake up)
- AI features (Gemini) and Azure deployment — saved for when you're awake, as agreed.
- Google sign-in is in **Testing** mode: only test users you added can sign in until we publish after deploy.

## Decisions
- **Join/leave rule:** a person shares costs from their join day (inclusive) through their last day (inclusive). Day granularity in the trip's time zone (default Asia/Kolkata).
- **"Auto" participants:** an expense split equally with no custom selection is shared by *everyone on the trip that day*, worked out when balances are computed. Fixing someone's join/leave date later updates every balance automatically.
- **Admin override:** only an admin can include someone in an expense dated outside their active days.
- **Money:** integer minor units (paise) everywhere; largest-remainder rounding so splits always add up exactly; deterministic tie-breaks by join order.
- **Settlement:** exact minimum number of payments (subset DP over zero-sum groups) for up to 18 people with non-zero balances; greedy fallback above that.
- **Concurrency:** version numbers on trips/stops/expenses/members (optimistic locking — a stale save is rejected with "someone else changed this"); fractional indexing for stop order so concurrent inserts never renumber or clobber.
- **Real-time:** Server-Sent Events + Postgres LISTEN/NOTIFY (works across multiple server instances); refresh-on-focus fallback.
- **Cache Components disabled** in Next 16 — the app is per-user and live, plain dynamic rendering is simpler and safer.

## Done
### Foundation (01:00–02:00)
- Next.js 16 + TypeScript + Tailwind v4 + shadcn/Base UI, Drizzle + Postgres, Auth.js v5 (Google + guest).
- Sticker Pop design tokens and restyled primitives (docs/DESIGN.md).
- Money engine (`src/lib/money`) with 24 unit tests incl. every §5 edge case and the §9 scenario.
- DB schema + migration (`drizzle/0000_init.sql`).
- Server actions: trips, members, stops, expenses, settlements; activity log; live events endpoint.

## In progress
- Trip screens.
