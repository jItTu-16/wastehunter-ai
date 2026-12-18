import { Link } from "react-router-dom";
import {
  ArrowRight,
  BellRing,
  CheckCircle2,
  Inbox,
  MapPin,
  Radar,
  ShieldCheck,
  Sparkles,
  Store,
} from "lucide-react";

import { Badge, Card, KeywordChip, Logo } from "../components/common/ui";
import { ConeMascot, DonationBox, LimeSquiggle, RescueBot, Sprout, StarBurst } from "../components/illustrations";

const features = [
  {
    icon: Radar,
    title: "Expiry radar",
    copy: "Every active batch is scanned against your expiry threshold. The agent ranks what to rescue first by urgency and quantity.",
  },
  {
    icon: MapPin,
    title: "Nearest NGO match",
    copy: "A haversine distance pass pairs each batch with the closest food bank, then scores the match so your first offer has the best chance.",
  },
  {
    icon: Inbox,
    title: "Simulated inbox",
    copy: "Donation offers and NGO replies live in a database-backed inbox. Full thread view, quantity validation, no SMTP required.",
  },
];

const steps = [
  ["Add stock", "Log a batch with its expiry date."],
  ["Agent triages", "Near-expiry items become ranked suggestions."],
  ["You approve", "Nothing leaves the store without your click."],
  ["NGO replies", "Requested quantities are allocated first-come-first-served."],
  ["Track impact", "History, allocations and notifications stay in one place."],
];

export default function Landing() {
  return (
    <div className="min-h-screen bg-ink-deep text-white">
      <div className="relative overflow-hidden">
        <div className="pointer-events-none absolute inset-0 starfield opacity-50" />
        <div className="pointer-events-none absolute inset-0 violet-glow" />

        <header className="relative mx-auto flex w-full max-w-[1180px] items-center justify-between gap-4 px-5 py-5 lg:px-8">
          <Link to="/welcome">
            <Logo />
          </Link>
          <nav className="hidden items-center gap-7 text-sm text-muted md:flex">
            <a className="transition hover:text-white" href="#how">
              How it works
            </a>
            <a className="transition hover:text-white" href="#features">
              Features
            </a>
            <a className="transition hover:text-white" href="#impact">
              Why it matters
            </a>
            <a className="transition hover:text-white" href="/freshshare.html">
              FreshShare photo flow
            </a>
          </nav>
          <div className="flex items-center gap-2">
            <Link className="btn btn-ghost hidden sm:inline-flex" to="/login">
              Sign in
            </Link>
            <Link className="btn btn-primary" to="/register">
              Start rescuing
            </Link>
          </div>
        </header>

        <section className="relative mx-auto grid w-full max-w-[1180px] grid-cols-1 items-center gap-14 px-5 pb-24 pt-14 lg:grid-cols-[1.1fr_0.9fr] lg:px-8 lg:pb-32 lg:pt-20">
          <div>
            <Badge kind="violet" className="mb-6">
              <Sparkles size={12} /> AI food rescue platform
            </Badge>
            <h1 className="font-display text-[52px] font-bold leading-[1.02] tracking-[-0.03em] text-balance sm:text-[68px] lg:text-[84px]">
              Turn expiring stock into <KeywordChip>meals</KeywordChip>, not waste.
            </h1>
            <p className="mt-7 max-w-xl text-base leading-[2] text-muted">
              Waste Hunter AI watches your inventory, finds the food that expires first and
              drafts donation offers for nearby NGOs. You stay in control of every send.
            </p>

            <div className="mt-9 flex flex-wrap items-center gap-3">
              <Link className="btn btn-primary btn-lg px-6 py-3" to="/login">
                Open the live demo <ArrowRight size={16} />
              </Link>
              <Link className="btn btn-secondary px-6 py-3" to="/register">
                Register a store
              </Link>
            </div>

            <p className="mt-4 flex items-center gap-2 text-xs text-muted/80">
              <ShieldCheck size={14} className="text-lime-accent" />
              No real emails are sent. Every step runs against the demo database.
            </p>

            <div className="mt-12 grid max-w-xl grid-cols-2 gap-x-6 gap-y-6 border-t border-hairline pt-7 sm:grid-cols-4">
              {[
                ["3 days", "default expiry window"],
                ["8", "seeded NGO partners"],
                ["1", "human approval gate"],
                ["0", "SMTP dependencies"],
              ].map(([value, label]) => (
                <div key={label}>
                  <p className="font-display text-2xl font-semibold text-lime-accent">{value}</p>
                  <p className="mt-1 text-[11px] uppercase leading-relaxed tracking-[0.1em] text-muted/80">
                    {label}
                  </p>
                </div>
              ))}
            </div>
          </div>

          <div className="relative mx-auto hidden h-[540px] w-full max-w-[440px] lg:block">
            <div className="absolute inset-y-6 left-10 right-0 rounded-[18px] border border-hairline bg-night/90 p-5">
              <div className="flex items-center justify-between">
                <p className="text-[10px] font-semibold uppercase tracking-[0.18em] text-muted">
                  Expiry radar
                </p>
                <span className="flex items-center gap-1.5 text-[10px] font-semibold uppercase tracking-[0.1em] text-lime-accent">
                  <span className="h-1.5 w-1.5 rounded-full bg-lime-accent" /> live
                </span>
              </div>
              <div className="mt-4 space-y-3">
                {[
                  ["Whole Wheat Bread", "24 units", "1 day", "critical"],
                  ["Fresh Milk 1L", "18 units", "2 days", "high"],
                  ["Banana Pack", "40 units", "2 days", "high"],
                  ["Paneer 500g", "12 units", "3 days", "medium"],
                ].map(([name, qty, left, urgency]) => (
                  <div
                    className="flex items-center justify-between gap-3 rounded-lg border border-hairline bg-ink-deep px-3 py-2.5"
                    key={name}
                  >
                    <div className="min-w-0">
                      <p className="truncate text-sm font-medium">{name}</p>
                      <p className="mt-0.5 text-[11px] text-muted">
                        {qty} · {left} left
                      </p>
                    </div>
                    <Badge kind={urgency === "critical" ? "critical" : urgency === "high" ? "violet" : "default"}>
                      {urgency}
                    </Badge>
                  </div>
                ))}
              </div>
              <div className="mt-4 flex items-center gap-2 rounded-lg bg-violet-deep/40 px-3 py-2.5 text-[11px] text-muted">
                <MapPin size={13} className="text-lime-accent" />
                Nearest match: Dehradun Community Food Bank · 0.8 km
              </div>
            </div>

            <RescueBot className="absolute -bottom-2 -left-2 h-40 w-40 animate-float" />
            <DonationBox className="absolute -bottom-1 right-0 h-28 w-28 animate-float [animation-delay:1.4s]" />
            <StarBurst className="absolute -right-2 top-2 h-16 w-16 animate-float [animation-delay:0.6s]" />
          </div>
        </section>
      </div>

      <section className="relative border-y border-hairline bg-night">
        <div className="mx-auto grid w-full max-w-[1180px] grid-cols-1 gap-10 px-5 py-20 lg:grid-cols-[0.9fr_1.1fr] lg:px-8">
          <div>
            <p className="eyebrow">The problem</p>
            <h2 className="mt-3 font-display text-4xl font-semibold leading-tight text-balance sm:text-[52px]">
              Good food expires while people go <KeywordChip>hungry</KeywordChip>.
            </h2>
          </div>
          <div className="space-y-5 text-base leading-[1.9] text-muted">
            <p>
              Grocery stores throw away stock that is still safe to eat simply because it is
              close to its expiry date and no one had time to call around. Meanwhile local food
              banks rarely know what is available until it is already too late.
            </p>
            <p>
              Waste Hunter AI closes that gap with a short loop: monitor inventory, recommend a
              nearby NGO, generate a clear offer, and allocate whatever the NGO requests — with a
              human approving every send.
            </p>
            <div className="grid gap-3 sm:grid-cols-2">
              {[
                ["Detection", "Expiry thresholds and urgency ranking"],
                ["Matching", "Distance, capacity and urgency scoring"],
                ["Communication", "Threaded, simulated donation inbox"],
                ["Accountability", "Allocations and notification history"],
              ].map(([title, copy]) => (
                <div className="rounded-xl border border-hairline bg-ink-deep p-4" key={title}>
                  <p className="text-sm font-semibold text-white">{title}</p>
                  <p className="mt-1 text-xs leading-relaxed text-muted">{copy}</p>
                </div>
              ))}
            </div>
          </div>
        </div>
      </section>

      <section className="relative mx-auto w-full max-w-[1180px] px-5 py-24 lg:px-8" id="features">
        <div className="max-w-2xl">
          <p className="eyebrow">What it does</p>
          <h2 className="mt-3 font-display text-4xl font-semibold leading-tight sm:text-[52px]">
            A rescue console for <KeywordChip>surplus</KeywordChip> food.
          </h2>
          <p className="mt-4 text-base leading-[1.9] text-muted">
            Everything the store needs to move from “this expires tomorrow” to “an NGO is picking
            it up”, without spreadsheets or phone tag.
          </p>
        </div>

        <div className="mt-12 grid gap-6 md:grid-cols-3">
          {features.map(({ icon: Icon, title, copy }) => (
            <Card className="p-7" key={title}>
              <span className="grid h-11 w-11 place-items-center rounded-xl border border-hairline bg-violet-deep/40 text-lime-accent">
                <Icon size={20} />
              </span>
              <h3 className="mt-5 font-display text-xl font-semibold">{title}</h3>
              <p className="mt-2 text-sm leading-relaxed text-muted">{copy}</p>
            </Card>
          ))}
        </div>

        <Card className="mt-6 grid gap-8 p-8 md:grid-cols-[1fr_auto] md:items-center" tone="spotlight">
          <div>
            <p className="text-[11px] font-semibold uppercase tracking-[0.18em] text-lime-accent">
              Human in the loop
            </p>
            <h3 className="mt-3 font-display text-3xl font-semibold leading-tight">
              The agent suggests. You decide.
            </h3>
            <p className="mt-3 max-w-2xl text-sm leading-relaxed text-white/80">
              Recommendations never send themselves. You pick the batches, choose the NGOs and
              confirm the quantities. The agent only drafts the email and validates the reply.
            </p>
          </div>
          <div className="flex flex-wrap gap-3">
            <Badge kind="success">
              <CheckCircle2 size={12} /> Manual approval
            </Badge>
            <Badge kind="success">
              <CheckCircle2 size={12} /> Quantity checks
            </Badge>
            <Badge kind="success">
              <CheckCircle2 size={12} /> First-come-first-served
            </Badge>
          </div>
          <Sprout className="hidden h-24 w-24 md:block" />
        </Card>
      </section>

      <section className="relative overflow-hidden border-y border-hairline bg-night" id="how">
        <div className="pointer-events-none absolute inset-0 starfield opacity-25" />
        <div className="relative mx-auto w-full max-w-[1180px] px-5 py-24 lg:px-8">
          <div className="flex flex-wrap items-end justify-between gap-6">
            <div>
              <p className="eyebrow">Workflow</p>
              <h2 className="mt-3 font-display text-4xl font-semibold sm:text-[52px]">
                Five steps from shelf to <KeywordChip>shelter</KeywordChip>.
              </h2>
            </div>
            <ConeMascot className="h-32 w-32 animate-float" />
          </div>

          <ol className="mt-12 grid gap-5 sm:grid-cols-2 lg:grid-cols-5">
            {steps.map(([title, copy], index) => (
              <li className="relative rounded-xl border border-hairline bg-ink-deep p-5" key={title}>
                <span className="inline-grid h-7 w-7 place-items-center rounded-xs bg-lime-accent text-xs font-bold text-ink-deep">
                  {index + 1}
                </span>
                <p className="mt-4 text-sm font-semibold text-white">{title}</p>
                <p className="mt-1.5 text-xs leading-relaxed text-muted">{copy}</p>
              </li>
            ))}
          </ol>
        </div>
      </section>

      <section className="mx-auto w-full max-w-[1180px] px-5 py-24 lg:px-8" id="impact">
        <div className="grid gap-10 lg:grid-cols-[1fr_1fr] lg:items-center">
          <div>
            <p className="eyebrow">Impact, not decoration</p>
            <h2 className="mt-3 font-display text-4xl font-semibold leading-tight sm:text-[52px]">
              Less waste. More <KeywordChip>dignity</KeywordChip>.
            </h2>
            <p className="mt-5 text-base leading-[1.9] text-muted">
              The dashboard tracks units rescued, donations in flight and inventory at risk, so a
              store can see the difference a week of small decisions makes.
            </p>
            <div className="mt-8 flex flex-wrap gap-3">
              <Link className="btn btn-primary" to="/register">
                <Store size={16} /> Register your store
              </Link>
              <Link className="btn btn-secondary" to="/login">
                Explore the demo
              </Link>
            </div>
          </div>
          <div className="grid gap-4 sm:grid-cols-2">
            {[
              { icon: Radar, label: "Units at risk", value: "140", note: "surfaced this week" },
              { icon: BellRing, label: "Alerts drafted", value: "12", note: "expiry reminders" },
              { icon: Inbox, label: "NGO replies", value: "5", note: "in the simulated inbox" },
              { icon: CheckCircle2, label: "Human approvals", value: "100%", note: "before any send" },
            ].map(({ icon: Icon, label, value, note }) => (
              <Card className="p-5" key={label}>
                <Icon size={18} className="text-lime-accent" />
                <p className="mt-4 text-[11px] uppercase tracking-[0.12em] text-muted">{label}</p>
                <p className="mt-1 font-display text-3xl font-semibold">{value}</p>
                <p className="mt-1 text-xs text-muted/70">{note}</p>
              </Card>
            ))}
          </div>
        </div>
      </section>

      <footer className="relative bg-white text-ink-deep">
        <div className="mx-auto w-full max-w-[1180px] px-5 lg:px-8">
          <LimeSquiggle className="-mt-1 h-6 w-full" />
          <div className="grid gap-10 py-14 sm:grid-cols-2 lg:grid-cols-4">
            <div>
              <p className="font-display text-xl font-bold">
                Waste Hunter <span className="text-violet">AI</span>
              </p>
              <p className="mt-3 max-w-xs text-sm leading-relaxed text-ink-deep/70">
                An AI-assisted food donation platform for retail stores and local NGOs. Built as a
                BCA summer training project.
              </p>
            </div>
            {[
              ["Product", ["Dashboard", "Inventory", "AI suggestions", "Email logs"]],
              ["Platform", ["FastAPI", "React 19", "SQLAlchemy", "Simulated inbox"]],
              ["Project", ["Overview", "Workflow", "Synopsis", "Team VOID"]],
            ].map(([heading, links]) => (
              <div key={heading as string}>
                <p className="text-[11px] font-semibold uppercase tracking-[0.16em] text-ink-deep/50">
                  {heading as string}
                </p>
                <ul className="mt-3 space-y-2 text-sm text-ink-deep/80">
                  {(links as string[]).map((link) => (
                    <li key={link}>{link}</li>
                  ))}
                </ul>
              </div>
            ))}
          </div>
          <div className="flex flex-col gap-2 border-t border-hairline-cloud py-6 text-xs text-ink-deep/60 sm:flex-row sm:items-center sm:justify-between">
            <p>© {new Date().getFullYear()} Waste Hunter AI. Demo build.</p>
            <p>No real emails are sent. All NGO replies are simulated.</p>
          </div>
        </div>
      </footer>
    </div>
  );
}
