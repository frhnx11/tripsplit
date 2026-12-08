import {
  ArrowRight,
  Bus,
  CarTaxiFront,
  ChartPie,
  HandCoins,
  Map as MapIcon,
  Radio,
  Sparkles,
  TrainFront,
  UserPlus,
} from "lucide-react";
import Link from "next/link";
import { redirect } from "next/navigation";
import { SiteHeader } from "@/components/site-header";
import { Badge } from "@/components/ui/badge";
import { Button } from "@/components/ui/button";
import { startDemo } from "@/server/actions/auth";
import { getSessionUser } from "@/server/session";

const FEATURES = [
  {
    icon: MapIcon,
    title: "Real routes, not A→B",
    body: "Any number of stops. Drag to reorder, drop a new stop in the middle, pick train, cab, bus, flight, bike or walk for every leg — with times, stays, notes and a live map.",
    color: "bg-pop-sky",
  },
  {
    icon: UserPlus,
    title: "Late joiners, early leavers",
    body: "Joined on Day 4? You're not charged for Day 1 dinners. Left early? Nothing after your last day. Admins can still include someone on purpose.",
    color: "bg-pop-mint",
  },
  {
    icon: Radio,
    title: "Everyone, live",
    body: "Invite by link, code or QR. Changes show up on everyone's phone instantly, and two people editing at once never overwrite each other.",
    color: "bg-pop-yellow",
  },
  {
    icon: HandCoins,
    title: "Fewest payments to settle",
    body: "Debts are netted across the whole group — circular ones too — into the minimum number of payments. Pay with UPI and mark it done.",
    color: "bg-pop-pink",
  },
  {
    icon: ChartPie,
    title: "The trip, in numbers",
    body: "Close the trip for a report: total and per-person spend, categories, day-by-day trend, and who paid vs who actually consumed.",
    color: "bg-pop-lilac",
  },
  {
    icon: Sparkles,
    title: "Exact to the paisa",
    body: "Splits always add up to the total — equal, exact amounts, shares or percentages — and every balance comes with a “why?” breakdown.",
    color: "bg-tangerine",
  },
];

function HeroCard() {
  return (
    <div className="relative mx-auto w-full max-w-sm" aria-hidden>
      <div className="rotate-2 rounded-[28px] border-2 border-ink bg-cobalt p-5 text-white shadow-pop-lg">
        <div className="flex items-center justify-between text-sm font-bold text-white/80">
          Your balance{" "}
          <span className="rounded-full border-2 border-ink bg-pop-yellow px-2 py-0.5 text-xs text-ink">
            Day 4 of 6
          </span>
        </div>
        <div className="mt-2 font-bold">You get back</div>
        <div className="text-5xl font-extrabold money tracking-tight">₹4,900</div>
        <div className="mt-2 text-sm font-semibold text-white/80">
          Karan pays you ₹2,900 · Riya pays you ₹1,700
        </div>
      </div>
      <div className="-mt-3 ml-6 -rotate-2 rounded-3xl border-2 border-ink bg-paper p-4 shadow-pop">
        <div className="flex flex-wrap items-center gap-1.5 text-sm font-bold">
          <span className="rounded-full border-2 border-ink bg-pop-mint px-2.5 py-0.5">Delhi</span>
          <TrainFront className="size-4" />
          <span className="rounded-full border-2 border-ink bg-paper px-2.5 py-0.5">Jaipur</span>
          <CarTaxiFront className="size-4" />
          <span className="rounded-full border-2 border-dashed border-ink bg-pop-yellow px-2.5 py-0.5">
            + Ajmer
          </span>
          <CarTaxiFront className="size-4" />
          <span className="rounded-full border-2 border-ink bg-paper px-2.5 py-0.5">Pushkar</span>
          <Bus className="size-4" />
          <span className="rounded-full border-2 border-ink bg-tangerine px-2.5 py-0.5">
            Udaipur
          </span>
        </div>
      </div>
      <Badge
        variant="pink"
        tilt="right"
        className="absolute -top-3 -left-2 h-7 px-3 text-sm shadow-pop-xs"
      >
        Neha joined Day 4
      </Badge>
    </div>
  );
}

export default async function Home() {
  const user = await getSessionUser();
  if (user) redirect("/trips");

  return (
    <>
      <SiteHeader user={null} />
      <main id="main" tabIndex={-1} className="flex-1">
        <section className="mx-auto grid w-full max-w-6xl items-center gap-12 px-4 pt-6 pb-16 sm:px-6 lg:grid-cols-2 lg:pt-14">
          <div>
            <Badge variant="yellow" tilt="left" className="mb-4 h-7 px-3 text-sm">
              For group trips with real plans
            </Badge>
            <h1 className="text-5xl leading-[0.95] font-extrabold tracking-tight sm:text-6xl lg:text-7xl">
              Plan the route.
              <br />
              Split the bill.
              <br />
              <span className="text-cobalt">Settle fair.</span>
            </h1>
            <p className="mt-5 max-w-xl text-lg font-semibold text-muted-foreground">
              TripSplit is a shared planner for multi-stop group trips. Add stops and travel modes
              together, log costs as they happen, and get a fair settlement — even when friends join
              late or leave early.
            </p>
            <div className="mt-7 flex flex-wrap gap-3">
              <form action={startDemo}>
                <Button type="submit" size="lg">
                  <Sparkles /> Try the demo trip
                </Button>
              </form>
              <Button
                size="lg"
                variant="outline"
                render={<Link href="/signin?callbackUrl=/trips/new" />}
              >
                Plan your own <ArrowRight />
              </Button>
            </div>
            <p className="mt-3 text-sm font-semibold text-muted-foreground">
              No sign-up needed for the demo — it opens a pre-filled Rajasthan trip you can edit.
            </p>
          </div>
          <HeroCard />
        </section>

        <section className="border-y-2 border-ink bg-paper py-14">
          <div className="mx-auto w-full max-w-6xl px-4 sm:px-6">
            <h2 className="text-3xl font-extrabold tracking-tight sm:text-4xl">
              Built for how trips actually go
            </h2>
            <ul className="mt-8 grid gap-4 sm:grid-cols-2 lg:grid-cols-3">
              {FEATURES.map((f) => (
                <li
                  key={f.title}
                  className="rounded-3xl border-2 border-ink bg-cream p-5 shadow-pop-sm"
                >
                  <span
                    className={`mb-3 flex size-11 items-center justify-center rounded-2xl border-2 border-ink ${f.color}`}
                  >
                    <f.icon className="size-5" strokeWidth={2.4} />
                  </span>
                  <h3 className="text-lg font-extrabold">{f.title}</h3>
                  <p className="mt-1 text-sm font-semibold text-muted-foreground">{f.body}</p>
                </li>
              ))}
            </ul>
          </div>
        </section>

        <section className="mx-auto w-full max-w-6xl px-4 py-14 sm:px-6">
          <div className="flex flex-col items-start gap-5 rounded-[28px] border-2 border-ink bg-tangerine p-6 shadow-pop-lg sm:flex-row sm:items-center sm:justify-between sm:p-10">
            <div>
              <h2 className="text-3xl font-extrabold tracking-tight">Going somewhere soon?</h2>
              <p className="mt-1 font-semibold">
                Create a trip in under a minute and share the link with your group.
              </p>
            </div>
            <Button size="lg" variant="ink" render={<Link href="/signin?callbackUrl=/trips/new" />}>
              Start planning <ArrowRight />
            </Button>
          </div>
        </section>
      </main>
      <footer className="mx-auto flex w-full max-w-6xl flex-wrap items-center justify-between gap-3 px-4 pb-10 text-sm font-semibold text-muted-foreground sm:px-6">
        <span>TripSplit — built for the GDG IIT Patna × Hack2Skill hackathon.</span>
        <Link href="/privacy" className="underline">
          Privacy
        </Link>
      </footer>
    </>
  );
}
