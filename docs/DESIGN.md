# TripSplit design system — "Sticker Pop"

Mockups: https://claude.ai/artifact/UbiaNwH56btbMhHtdoYKPL (option C, mobile + desktop).
Tokens live in `src/app/globals.css`; primitives in `src/components/ui`.

## Look

| Token                                    | Value     | Use                                                                         |
| ---------------------------------------- | --------- | --------------------------------------------------------------------------- |
| `cream`                                  | `#FFF6E9` | page background                                                             |
| `paper`                                  | `#FFFFFF` | cards, inputs                                                               |
| `ink`                                    | `#111111` | text, all outlines (2px), hard shadows                                      |
| `tangerine`                              | `#FF7A1A` | primary CTA (add expense), "you are here"                                   |
| `cobalt`                                 | `#2B3FE0` | hero balance card, links (`cobalt-deep`), focus ring                        |
| `pop-yellow / mint / pink / lilac / sky` | pastels   | member avatars, category chips                                              |
| `gets` (mint) / `owes` (pink)            |           | balance chips — **always with the words "gets"/"owes"**, never colour alone |
| `hairline`                               | `#EADFCD` | soft dividers inside cards                                                  |

- **Font:** Bricolage Grotesque (variable, optical size). Headings 800 weight, tight tracking. Money uses the `money` utility (tabular numbers).
- **Shape:** 2px ink borders; radii 14–24px; pills for buttons.
- **Depth:** hard offset shadows only — `shadow-pop-xs/sm/pop/lg` (2/3/4/6px). No blur shadows, no gradients.
- **Motion:** `press` utility on clickable stickers (lift on hover, sink on press). Respect reduced motion.
- **Stickers:** small tilted labels (`Badge tilt="left|right"`) for moments: "Neha joined Day 4", "1 payment!", travel-mode chips. Use sparingly — 1–2 per screen.
- **Icons:** lucide-react, 2–2.4 stroke.

## Responsive layout (mobile-first)

| Breakpoint            | Navigation                                                             | Content                                                                       |
| --------------------- | ---------------------------------------------------------------------- | ----------------------------------------------------------------------------- |
| `< 768px` (phone)     | Floating black bottom bar, tangerine **+** FAB in the centre           | single column, 16–18px side padding                                           |
| `768–1023px` (tablet) | bottom bar                                                             | 2-column card grid where it helps (route + balances)                          |
| `≥ 1024px` (desktop)  | 256px left sidebar: logo, trip switcher, nav, big "Add expense" button | max-width 1280px, 12-col grid: main 7 / side 5; route list + map side by side |

Rules:

- Touch targets ≥ 44px. Inputs are 44px tall, 16px text (no iOS zoom).
- Forms open as a bottom **Drawer** on mobile and a **Dialog** on desktop.
- Every list has an empty state, a skeleton loading state and an inline error.
- Safe-area padding for the bottom bar (`env(safe-area-inset-bottom)`).
