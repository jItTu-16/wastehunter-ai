import { ErrorState, LoadingState } from "../components/common/states";

export function QueryState({
  loading,
  error,
  children,
  rows = 3,
}: {
  loading: boolean;
  error: unknown;
  children: React.ReactNode;
  rows?: number;
}) {
  if (loading) return <LoadingState rows={rows} />;
  if (error)
    return <ErrorState message="Unable to load data. Check that the API is running, then refresh." />;
  return <>{children}</>;
}

const utcDate = (value: string) =>
  new Date(/(?:Z|[+-]\d{2}:\d{2})$/i.test(value) ? value : `${value}Z`);

export const formatLocalTime = (value: string) =>
  utcDate(value).toLocaleString(undefined, {
    year: "numeric",
    month: "short",
    day: "numeric",
    hour: "numeric",
    minute: "2-digit",
    timeZoneName: "short",
  });

export const formatDate = (value: string) =>
  new Date(`${value}T00:00:00`).toLocaleDateString(undefined, {
    day: "numeric",
    month: "short",
    year: "numeric",
  });

export const relativeTime = (value: string | null) =>
  value
    ? new Intl.RelativeTimeFormat("en", { numeric: "auto" }).format(
        Math.round((utcDate(value).getTime() - Date.now()) / 60000),
        "minute",
      )
    : "Just now";

export function daysLeft(expiry: string) {
  const today = new Date();
  today.setHours(0, 0, 0, 0);
  const target = new Date(`${expiry}T00:00:00`);
  return Math.round((target.getTime() - today.getTime()) / 86_400_000);
}

export function expiryState(expiry: string) {
  const days = daysLeft(expiry);
  if (days < 0) return { label: `Expired ${Math.abs(days)}d ago`, kind: "critical", days };
  if (days === 0) return { label: "Expires today", kind: "critical", days };
  if (days === 1) return { label: "1 day left", kind: "critical", days };
  if (days <= 3) return { label: `${days} days left`, kind: "warning", days };
  return { label: `${days} days left`, kind: "default", days };
}

export const statusLabel = (status: string) => status.split("_").join(" ");

export const statusKind = (status: string) =>
  status === "AWAITING_REPLY"
    ? "warning"
    : status === "REPLIED" || status === "CONFIRMED" || status === "COMPLETED"
      ? "success"
      : "default";

export const todayLabel = () =>
  new Date().toLocaleDateString(undefined, {
    weekday: "long",
    day: "numeric",
    month: "long",
    year: "numeric",
  });
