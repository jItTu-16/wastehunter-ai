import { Link } from "react-router-dom";
import { AlertTriangle, ArrowRight, Bell, CheckCircle2, Package, Sparkles } from "lucide-react";

import { Badge, Card, PageHeader } from "../components/common/ui";
import { EmptyState } from "../components/common/states";
import { useNotifications } from "../hooks/queries";
import { QueryState, formatLocalTime } from "./shared";

const kinds: Record<string, { label: string; icon: typeof Bell; tone: string }> = {
  expiry_alert: { label: "Expiry alert", icon: AlertTriangle, tone: "text-pink-accent" },
  donation_generated: { label: "Donation drafted", icon: Sparkles, tone: "text-lime-accent" },
  allocation: { label: "Allocation", icon: CheckCircle2, tone: "text-lime-accent" },
  inventory_exhausted: { label: "Inventory exhausted", icon: Package, tone: "text-violet" },
};

export default function NotificationsPage() {
  const notifications = useNotifications();
  const unread = notifications.data?.filter((item) => !item.read).length ?? 0;

  return (
    <div className="max-w-4xl space-y-8">
      <PageHeader
        eyebrow="Notification centre"
        title="What the agent noticed."
        subtitle="Expiry alerts, drafted offers, allocations and exhausted-stock notices, newest first."
        actions={<Badge kind="warning">{unread} unread</Badge>}
      />

      <QueryState loading={notifications.isLoading} error={notifications.error}>
        {notifications.data?.length ? (
          <div className="space-y-3">
            {notifications.data.map((notification) => {
              const meta = kinds[notification.kind] ?? {
                label: notification.kind.replace(/_/g, " "),
                icon: Bell,
                tone: "text-muted",
              };
              const Icon = meta.icon;
              return (
                <Card className="flex items-start gap-4 p-4" key={notification.id}>
                  <span className="mt-0.5 grid h-9 w-9 shrink-0 place-items-center rounded-lg border border-hairline bg-night">
                    <Icon className={meta.tone} size={16} />
                  </span>
                  <div className="min-w-0 flex-1">
                    <div className="flex flex-wrap items-center gap-2">
                      <Badge>{meta.label}</Badge>
                      {!notification.read && (
                        <span className="flex items-center gap-1 text-[10px] font-semibold uppercase tracking-[0.1em] text-lime-accent">
                          <span className="h-1.5 w-1.5 rounded-full bg-lime-accent" /> new
                        </span>
                      )}
                    </div>
                    <p className="mt-2 text-sm leading-relaxed text-white">{notification.message}</p>
                    <p className="mt-1.5 text-xs text-muted/70">
                      {formatLocalTime(notification.created_at)}
                    </p>
                  </div>
                </Card>
              );
            })}
          </div>
        ) : (
          <EmptyState
            action={
              <Link className="btn btn-secondary" to="/inventory">
                View inventory <ArrowRight size={14} />
              </Link>
            }
            icon={<Bell size={22} />}
            message="No notifications yet. Alerts appear when stock enters the expiry window or a donation changes state."
          />
        )}
      </QueryState>
    </div>
  );
}
