# TripSplit — requirements checklist

Every requirement from `docs/TripSplit-problem-statement.pdf`, line by line.
Status: ☐ not started · ◐ built, not yet verified in the browser · ☑ built and verified.
"Where" points at the code; "Verified" says how it was checked.

Excluded by the owner (done together later): AI/LLM features, Azure deployment.

## §3 Objectives
| # | Requirement | Status | Where | Verified |
|---|---|---|---|---|
| 3.1 | Real multi-user, collaborative web app, not a single-user form | ◐ | auth, members, live sync | |
| 3.2 | Model realistic trips: multi-stop routes with different travel modes | ◐ | `stop` table, route page | |
| 3.3 | Realistic splitting incl. late joiners and partial participation | ◐ | `src/lib/money/split.ts` | unit tests |
| 3.4 | Clear, fair end-of-trip analysis with minimal settlement payments | ◐ | `analysis.ts`, `settle.ts`, summary page | unit tests |
| 3.5 | Good-looking responsive frontend + live public deployment | ◐ | Sticker Pop UI · deploy excluded (later) | |
| 3.6 | Go beyond the minimum: extra useful features | ☐ | see §6 | |

## §4.1 Trip and group management
| # | Requirement | Status | Where | Verified |
|---|---|---|---|---|
| 4.1.1 | Create a trip with name, origin, destination, dates, base currency | ◐ | `createTrip`, `/trips/new` | |
| 4.1.2 | Invite via shareable link or join code | ◐ | `joinCode`, `/join/[code]`, People page | |
| 4.1.3 | Join an ongoing trip any time; system records join date/time | ◐ | `joinTrip` (`joinedAt`, `activeFrom`) | |
| 4.1.4 | Mark people left/inactive from a point; not charged for later expenses | ◐ | `setMemberLeft` (`activeUntil`) + engine | unit tests |
| 4.1.5 | Roles: Trip Admin (manages members + settings) and Member | ◐ | `member.role`, `assertMember({admin})` | |
| 4.1.6 | Everyone sees the same data; changes visible to others (real-time bonus) | ◐ | SSE + LISTEN/NOTIFY, refresh on focus | |

## §4.2 Route planning
| # | Requirement | Status | Where | Verified |
|---|---|---|---|---|
| 4.2.1 | Origin, destination and any number of intermediate stops | ◐ | `stop` table, route page | |
| 4.2.2 | Add, remove, edit, reorder stops any time, incl. inserting in the middle | ◐ | `addStop/updateStop/deleteStop/moveStop` | |
| 4.2.3 | Mode per journey: car/cab, bus, train, flight, bike/two-wheeler, walking; different per leg | ◐ | `stop.modeFromPrev`, `setLegMode` | |
| 4.2.4 | Stop has planned arrival/departure date+time, stay duration, notes | ◐ | `arriveAt/departAt/stayMinutes/notes` | |
| 4.2.5 | Route shared by the group; changes visible to all | ◐ | live sync | |

## §4.3 Expense tracking
| # | Requirement | Status | Where | Verified |
|---|---|---|---|---|
| 4.3.1 | Title, amount, category (stay/food/transport/activities/shopping/other), date, payer (one), split among | ◐ | `expense-sheet.tsx`, `createExpense` | |
| 4.3.2 | Split types: equal among selected; exact amounts per person | ◐ | engine + sheet (also shares, %) | unit tests |
| 4.3.3 | Late joiner not auto-charged for earlier days; admin may include explicitly; same for leavers | ◐ | `participantMode: auto`, admin-only include | unit tests |
| 4.3.4 | Fixed costs known in advance entered up front with who must pay | ◐ | `isPlanned` "Booked in advance" | |
| 4.3.5 | Rounding: splits always add up exactly to the total | ◐ | `allocate.ts` largest remainder | unit tests |

## §4.4 Live balances
| # | Requirement | Status | Where | Verified |
|---|---|---|---|---|
| 4.4.1 | Each person's running net balance (owed/owes) at any point in the trip | ◐ | `computeLedger(asOf)`, balances page | unit tests |

## §4.5 End-of-trip analysis (when the trip is closed)
| # | Requirement | Status | Where | Verified |
|---|---|---|---|---|
| 4.5.0 | Admin can close the trip; analysis generated and shown on screen | ◐ | `setTripStatus`, summary page | |
| 4.5.1 | Total trip cost and per-person spend | ◐ | `analyseTrip` | unit tests |
| 4.5.2 | Category-wise breakdown with charts | ☐ | summary page | |
| 4.5.3 | Day-wise spending trend | ☐ | summary page | |
| 4.5.4 | Paid vs consumed per person | ☐ | summary page | |
| 4.5.5 | Settlement plan: who pays whom how much, minimised transactions | ◐ | `simplifyDebts` | unit tests |

## §4.6 Frontend and experience
| # | Requirement | Status | Where | Verified |
|---|---|---|---|---|
| 4.6.1 | Modern, clean UI with consistent design system (colour, type, spacing) | ◐ | `globals.css`, `docs/DESIGN.md` | |
| 4.6.2 | Fully responsive, mobile first | ◐ | trip shell | |
| 4.6.3 | Meaningful loading, empty and error states | ◐ | `loading.tsx`, `error.tsx`, EmptyState | |
| 4.6.4 | Quick expense entry (few taps) and easy route editing | ◐ | FAB + sheet, route timeline | |

## §4.7 Deployment
| # | Requirement | Status | Where | Verified |
|---|---|---|---|---|
| 4.7.1 | Live on a public URL with GitHub code linked | — | excluded until owner is awake (build is deploy-ready: `output: standalone`) | |

## §5 Edge cases (evaluators may test these on the live site)
| # | Scenario → expected | Status | Where | Verified |
|---|---|---|---|---|
| 5.1 | Joins mid-trip → not charged for earlier expenses unless explicitly included | ◐ | engine auto mode | unit tests |
| 5.2 | Leaves early → not charged after exit | ◐ | engine | unit tests |
| 5.3 | Split among some people → only they are affected | ◐ | engine custom mode | unit tests |
| 5.4 | Payer also in split → own share not owed to themselves | ◐ | `net = paid − share` | unit tests |
| 5.5 | Uneven amounts → totals match exactly | ◐ | `allocate` | unit tests |
| 5.6 | Circular debts A→B→C→A → simplified | ◐ | `simplifyDebts` | unit tests |
| 5.7 | Two people editing at once → no data loss/corruption | ◐ | version checks, transactions, fractional order | |
| 5.8 | New stop between two stops → order correct for everyone | ◐ | fractional index + live sync | |
| 5.9 | Mode changed between two stops → saved and shown for that journey | ◐ | `setLegMode` | |

## §6 Extra features (each must work and be listed in the README)
| # | Feature | Status | Where | Verified |
|---|---|---|---|---|
| 6.1 | Route map | ☐ | | |
| 6.2 | Travel-time estimates per leg | ☐ | | |
| 6.3 | UPI settle-up (deep link + QR) and "mark paid" | ☐ | | |
| 6.4 | "Why do I owe this?" balance breakdown | ◐ | `balance-breakdown.tsx` | |
| 6.5 | Who-was-there presence timeline | ☐ | | |
| 6.6 | Activity feed | ◐ | `activity` table | |
| 6.7 | Budgets | ☐ | | |
| 6.8 | Multi-currency expenses | ☐ | | |
| 6.9 | CSV / PDF export | ☐ | | |
| 6.10 | Installable PWA | ☐ | | |
| 6.11 | Shares / percentage splits | ◐ | engine | unit tests |
| 6.12 | Live presence ("who's viewing") | ◐ | SSE presence | |
| 6.13 | Undo delete | ◐ | soft delete + toast | |

## §7 Technical guidelines
| # | Requirement | Status | Where | Verified |
|---|---|---|---|---|
| 7.1 | Database for persistence | ☑ | PostgreSQL + Drizzle | migration applied |
| 7.2 | API keys not committed; env vars + `.env.example` | ◐ | `.gitignore`, `.env.example` | git status check |
| 7.3 | Money logic deterministic code, not LLM | ☑ | `src/lib/money` | 24 unit tests |
| 7.4 | External API failures handled gracefully; core keeps working | ☐ | map tiles, geocoding | |

## §8 Deliverables
| # | Requirement | Status | Where | Verified |
|---|---|---|---|---|
| 8.1 | Deployed URL; main flow accessible to evaluators; pre-filled demo trip | ☐ | `/demo` (deploy excluded) | |
| 8.2 | README: overview, features, tech stack, setup, env vars, late-joiner + settlement logic, extras list, screenshots | ☐ | `README.md` | |
| 8.2b | `.env.example` | ◐ | `.env.example` | |
| 8.3 | (Optional) 2-min demo video | — | owner | |

## §9 Sample scenario (must work exactly as written)
| # | Step | Status | Verified |
|---|---|---|---|
| 9.1 | Aman creates "Rajasthan Trip" (Day 1–6), Delhi → Jaipur → Pushkar → Udaipur, invites Riya and Karan via link | ☐ | |
| 9.2 | Modes: Delhi→Jaipur train, Jaipur→Pushkar cab, Pushkar→Udaipur bus | ☐ | |
| 9.3 | Jaipur hotel ₹9,000 fixed cost shared by the three | ☐ | |
| 9.4 | Riya pays ₹2,400 dinner Day 2, equal among three | ☐ | |
| 9.5 | Day 3: add Ajmer between Jaipur and Pushkar; route updates for everyone | ☐ | |
| 9.6 | Day 4: Neha joins via link; join date recorded | ☐ | |
| 9.7 | Karan pays ₹1,200 scooter Day 4 among four; Neha not charged for dinner or hotel | ☐ | |
| 9.8 | (Extra) travel times / map (AI places & food excluded until later) | ☐ | |
| 9.9 | Day 6 admin closes; totals, per-person, category + day charts, minimised settlement | ☐ | |

## §10 Rules
| # | Rule | Status | Where | Verified |
|---|---|---|---|---|
| 10.1 | Open-source libraries and boilerplate declared | ☐ | README "Built with" | |
| 10.2 | No exposed keys or secrets in the repo | ◐ | `.gitignore`; secret file moved out of repo | |
| 10.3 | Extra features work and are listed in the README | ☐ | | |
| 10.4 | Section 5 scenarios pass on the live site | ☐ | | |
