import { Link } from "react-router-dom";
import type { PropsWithChildren } from "react";
import { ArrowLeft } from "lucide-react";

import { KeywordChip, Logo } from "./common/ui";
import { DonationBox, RescueBot, StarBurst } from "./illustrations";

export function AuthShell({
  children,
  mode,
}: PropsWithChildren<{ mode: "login" | "register" }>) {
  return (
    <div className="relative min-h-screen overflow-hidden bg-night">
      <div className="pointer-events-none absolute inset-0 starfield opacity-40" />
      <div className="pointer-events-none absolute inset-0 violet-glow" />

      <div className="relative mx-auto grid min-h-screen w-full max-w-[1200px] grid-cols-1 gap-10 px-5 py-8 lg:grid-cols-[1.05fr_0.95fr] lg:items-center lg:gap-16 lg:px-10">
        <section className="hidden lg:block">
          <Link to="/welcome" className="inline-block">
            <Logo />
          </Link>

          <p className="eyebrow mt-16">Waste less · Give more</p>
          <h1 className="mt-4 font-display text-[64px] font-bold leading-[1.04] tracking-tight text-balance">
            Rescue food.
            <br />
            <KeywordChip>Feed</KeywordChip> people.
          </h1>
          <p className="mt-6 max-w-md text-base leading-[2] text-muted">
            Waste Hunter AI watches your shelves, finds the stock that expires first, and
            turns it into donation offers your local NGOs can accept in one reply.
          </p>

          <div className="relative mt-14 h-52 max-w-md">
            <RescueBot className="absolute -left-2 top-0 h-44 w-44 animate-float drop-shadow-none" />
            <DonationBox className="absolute left-40 top-10 h-32 w-32 animate-float [animation-delay:1.4s]" />
            <StarBurst className="absolute right-2 top-0 h-16 w-16 animate-float [animation-delay:0.7s]" />
          </div>

          <div className="mt-10 grid max-w-md grid-cols-3 gap-4 border-t border-hairline pt-6">
            {[
              ["AI", "expiry triage"],
              ["0", "real emails sent"],
              ["1", "reply to donate"],
            ].map(([value, label]) => (
              <div key={label}>
                <p className="font-display text-2xl font-semibold text-lime-accent">{value}</p>
                <p className="mt-1 text-[11px] uppercase tracking-[0.12em] text-muted">{label}</p>
              </div>
            ))}
          </div>
        </section>

        <section className="mx-auto w-full max-w-md">
          <div className="mb-8 flex items-center justify-between lg:hidden">
            <Link to="/welcome">
              <Logo />
            </Link>
            <Link
              className="flex items-center gap-1 text-xs text-muted hover:text-white"
              to="/welcome"
            >
              <ArrowLeft size={14} /> Home
            </Link>
          </div>

          <div className="rounded-2xl border border-hairline bg-ink-deep p-6 shadow-2xl sm:p-8">
            <p className="eyebrow">{mode === "login" ? "Store sign in" : "Register your store"}</p>
            <h2 className="mt-3 font-display text-3xl font-semibold">
              {mode === "login" ? (
                <>
                  Welcome <KeywordChip>back</KeywordChip>
                </>
              ) : (
                <>
                  Start <KeywordChip>rescuing</KeywordChip>
                </>
              )}
            </h2>
            <p className="mt-2 text-sm leading-relaxed text-muted">
              {mode === "login"
                ? "Sign in to review AI suggestions and coordinate pickups."
                : "Create your store profile. Location powers nearby NGO matching."}
            </p>
            {children}
          </div>

          <p className="mt-6 text-center text-xs text-muted/70">
            Demo environment · no real emails are sent to NGOs.
          </p>
        </section>
      </div>
    </div>
  );
}
