import clsx from "clsx";
import type {
  ButtonHTMLAttributes,
  InputHTMLAttributes,
  PropsWithChildren,
  ReactNode,
  SelectHTMLAttributes,
} from "react";

type ButtonVariant = "primary" | "secondary" | "ghost" | "danger" | "lime";
type ButtonSize = "sm" | "md" | "lg";

const buttonVariants: Record<ButtonVariant, string> = {
  primary: "btn-primary",
  secondary: "btn-secondary",
  ghost: "btn-ghost",
  danger: "btn-danger",
  lime: "btn-lime",
};

const buttonSizes: Record<ButtonSize, string> = {
  sm: "px-3 py-1.5 text-xs",
  md: "",
  lg: "px-6 py-3 text-sm",
};

export function Button({
  className,
  variant = "primary",
  size = "md",
  ...props
}: ButtonHTMLAttributes<HTMLButtonElement> & {
  variant?: ButtonVariant;
  size?: ButtonSize;
}) {
  return (
    <button
      type="button"
      className={clsx("btn", buttonVariants[variant], buttonSizes[size], className)}
      {...props}
    />
  );
}

export function Card({
  children,
  className,
  tone = "default",
}: PropsWithChildren<{ className?: string; tone?: "default" | "night" | "spotlight" }>) {
  return (
    <div
      className={clsx(
        tone === "night" ? "card-night" : tone === "spotlight" ? "card-spotlight" : "card",
        className,
      )}
    >
      {children}
    </div>
  );
}

const badgeKinds: Record<string, string> = {
  default: "border-hairline bg-night/70 text-muted",
  success: "border-lime-accent/40 bg-lime-accent/10 text-lime-accent",
  critical: "border-pink-accent/40 bg-pink-accent/10 text-pink-accent",
  warning: "border-lime-accent/30 bg-lime-accent/5 text-lime-accent",
  violet: "border-violet/50 bg-violet/15 text-white",
  ai: "border-violet/50 bg-violet-deep/40 text-white",
};

export function Badge({
  children,
  kind = "default",
  className,
}: PropsWithChildren<{ kind?: string; className?: string }>) {
  return (
    <span
      className={clsx(
        "inline-flex items-center gap-1.5 rounded-xs border px-2 py-0.5 text-[11px] font-semibold uppercase tracking-[0.08em]",
        badgeKinds[kind] ?? badgeKinds.default,
        className,
      )}
    >
      {children}
    </span>
  );
}

export function Eyebrow({ children, className }: PropsWithChildren<{ className?: string }>) {
  return <p className={clsx("eyebrow", className)}>{children}</p>;
}

export function KeywordChip({ children }: PropsWithChildren) {
  return <span className="chip-lime">{children}</span>;
}

export function PageHeader({
  eyebrow,
  title,
  subtitle,
  actions,
  chip,
}: {
  eyebrow?: string;
  title: ReactNode;
  subtitle?: string;
  actions?: ReactNode;
  chip?: string;
}) {
  return (
    <div className="flex flex-col gap-5 sm:flex-row sm:items-end sm:justify-between">
      <div className="min-w-0">
        {eyebrow && <Eyebrow className="mb-3">{eyebrow}</Eyebrow>}
        <h1 className="font-display text-3xl font-semibold leading-tight text-balance sm:text-4xl">
          {title} {chip && <KeywordChip>{chip}</KeywordChip>}
        </h1>
        {subtitle && <p className="mt-2 max-w-2xl text-sm leading-relaxed text-muted">{subtitle}</p>}
      </div>
      {actions && <div className="flex shrink-0 flex-wrap items-center gap-3">{actions}</div>}
    </div>
  );
}

export function SectionTitle({
  icon,
  title,
  description,
  action,
}: {
  icon?: ReactNode;
  title: string;
  description?: string;
  action?: ReactNode;
}) {
  return (
    <div className="mb-4 flex items-end justify-between gap-4">
      <div>
        <h2 className="flex items-center gap-2 text-sm font-semibold uppercase tracking-[0.12em] text-white">
          {icon}
          {title}
        </h2>
        {description && <p className="mt-1 text-sm text-muted">{description}</p>}
      </div>
      {action}
    </div>
  );
}

export function StatCard({
  label,
  value,
  hint,
  accent,
  className,
}: {
  label: string;
  value: ReactNode;
  hint?: string;
  accent?: "lime" | "pink" | "violet" | "none";
  className?: string;
}) {
  const bar =
    accent === "lime"
      ? "bg-lime-accent"
      : accent === "pink"
        ? "bg-pink-accent"
        : accent === "violet"
          ? "bg-violet"
          : "bg-hairline";
  return (
    <Card className={clsx("relative overflow-hidden p-5", className)}>
      <span className={clsx("absolute inset-x-0 top-0 h-[3px]", bar)} />
      <p className="text-[11px] font-semibold uppercase tracking-[0.14em] text-muted">{label}</p>
      <p className="mt-3 font-display text-3xl font-semibold leading-none text-white">{value}</p>
      {hint && <p className="mt-2 text-xs text-muted/80">{hint}</p>}
    </Card>
  );
}

export function Field({
  label,
  error,
  hint,
  children,
}: PropsWithChildren<{ label: string; error?: string; hint?: string }>) {
  return (
    <label className="block">
      <span className="field-label">{label}</span>
      {children}
      {error ? (
        <small className="mt-1 block text-xs text-pink-accent">{error}</small>
      ) : hint ? (
        <small className="mt-1 block text-xs text-muted/70">{hint}</small>
      ) : null}
    </label>
  );
}

export function Input(props: InputHTMLAttributes<HTMLInputElement>) {
  return <input {...props} className={clsx("input", props.className)} />;
}

export function Select(props: SelectHTMLAttributes<HTMLSelectElement>) {
  return <select {...props} className={clsx("input appearance-none", props.className)} />;
}

export function Logo({ compact = false }: { compact?: boolean }) {
  return (
    <span className="flex items-center gap-3">
      <span className="grid h-10 w-10 shrink-0 place-items-center rounded-xl border border-hairline bg-night">
        <img alt="" className="h-8 w-8 object-contain" src="/daan-1.svg" />
      </span>
      {!compact && (
        <span className="leading-tight">
          <span className="block font-display text-[17px] font-semibold tracking-tight text-white">
            Waste Hunter <span className="text-lime-accent">AI</span>
          </span>
          <span className="block text-[10px] font-medium uppercase tracking-[0.18em] text-muted">
            Food rescue platform
          </span>
        </span>
      )}
    </span>
  );
}
