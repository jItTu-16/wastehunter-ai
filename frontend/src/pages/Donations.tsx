import { Link } from "react-router-dom";
import { ArrowRight, CheckCircle2, History as HistoryIcon, MapPin, Package } from "lucide-react";

import { Badge, Card, PageHeader, StatCard } from "../components/common/ui";
import { EmptyState } from "../components/common/states";
import { useDonationHistory } from "../hooks/queries";
import { QueryState, formatLocalTime } from "./shared";

function AllocationCard({
  item,
}: {
  item: {
    id: number;
    item_name: string;
    food_bank: string;
    requested_quantity: number;
    allocated_quantity: number;
    remaining_quantity: number;
    status: string;
    created_at: string;
  };
}) {
  const progress = item.requested_quantity
    ? Math.min(100, Math.round((item.allocated_quantity / item.requested_quantity) * 100))
    : 0;
  const exhausted = item.status === "exhausted";

  return (
    <Card className="overflow-hidden">
      <div className="flex flex-col gap-4 border-b border-hairline p-5 sm:flex-row sm:items-start sm:justify-between">
        <div className="min-w-0">
          <div className="flex flex-wrap items-center gap-2">
            <p className="font-mono text-sm text-muted">Allocation #{item.id}</p>
            <Badge kind={exhausted ? "critical" : "success"}>{item.status}</Badge>
          </div>
          <h3 className="mt-2 font-display text-xl font-semibold text-white">{item.item_name}</h3>
          <p className="mt-1.5 flex items-center gap-1.5 text-sm text-muted">
            <MapPin size={13} className="text-lime-accent" />
            {item.food_bank}
          </p>
        </div>
        <div className="text-left sm:text-right">
          <p className="text-[10px] uppercase tracking-[0.12em] text-muted">Allocated</p>
          <p className="mt-1 font-display text-2xl font-semibold text-white">
            {item.allocated_quantity}
            <span className="text-base text-muted">/{item.requested_quantity}</span>
          </p>
        </div>
      </div>

      <div className="p-5">
        <div className="h-1.5 overflow-hidden rounded-full bg-white/10">
          <div
            className={`h-full rounded-full ${exhausted ? "bg-pink-accent" : "bg-lime-accent"}`}
            style={{ width: `${progress}%` }}
          />
        </div>
        <div className="mt-3 flex flex-wrap items-center justify-between gap-2 text-xs text-muted">
          <span>{item.remaining_quantity} units remaining in stock</span>
          <span>{formatLocalTime(item.created_at)}</span>
        </div>
      </div>
    </Card>
  );
}

export function ActiveDonationsPage() {
  const allocations = useDonationHistory();
  const active = (allocations.data ?? []).filter((item) => item.status !== "exhausted");

  return (
    <div className="space-y-8">
      <PageHeader
        eyebrow="Donation workflows"
        title="Donations still in motion."
        subtitle="Allocations where stock remains available. Finish the conversation in the simulated inbox or keep the remaining units in inventory."
        actions={
          <Link className="btn btn-secondary" to="/emails">
            Open inbox <ArrowRight size={14} />
          </Link>
        }
      />

      <div className="grid grid-cols-1 gap-4 sm:grid-cols-3">
        <StatCard accent="lime" label="Active allocations" value={active.length} />
        <StatCard
          accent="violet"
          label="Units allocated"
          value={active.reduce((sum, item) => sum + item.allocated_quantity, 0)}
        />
        <StatCard
          accent="none"
          label="Units still in stock"
          value={active.reduce((sum, item) => sum + item.remaining_quantity, 0)}
        />
      </div>

      <QueryState loading={allocations.isLoading} error={allocations.error}>
        {active.length ? (
          <div className="grid gap-5 lg:grid-cols-2">
            {active.map((item) => (
              <AllocationCard item={item} key={item.id} />
            ))}
          </div>
        ) : (
          <EmptyState
            action={
              <Link className="btn btn-secondary" to="/">
                Go to dashboard
              </Link>
            }
            icon={<HistoryIcon size={22} />}
            message="No active donations yet. Generate an offer from the dashboard or AI suggestions to start a workflow."
          />
        )}
      </QueryState>
    </div>
  );
}

export function HistoryPage() {
  const allocations = useDonationHistory();
  const completed = (allocations.data ?? []).filter((item) => item.status === "exhausted");

  return (
    <div className="space-y-8">
      <PageHeader
        eyebrow="History"
        title="Fully allocated, fully delivered."
        subtitle="Batches where the NGO's request consumed the remaining stock. The inventory item is retired automatically."
      />

      <div className="grid grid-cols-1 gap-4 sm:grid-cols-3">
        <StatCard accent="lime" label="Completed allocations" value={completed.length} />
        <StatCard
          accent="violet"
          label="Units rescued"
          value={completed.reduce((sum, item) => sum + item.allocated_quantity, 0)}
        />
        <StatCard accent="pink" label="Partner NGOs" value={new Set(completed.map((item) => item.food_bank)).size} />
      </div>

      <QueryState loading={allocations.isLoading} error={allocations.error}>
        {completed.length ? (
          <div className="grid gap-5 lg:grid-cols-2">
            {completed.map((item) => (
              <AllocationCard item={item} key={item.id} />
            ))}
          </div>
        ) : allocations.data?.length ? (
          <Card className="flex items-start gap-3 p-5">
            <CheckCircle2 className="mt-0.5 text-lime-accent" size={18} />
            <p className="text-sm leading-relaxed text-muted">
              Some donations are in flight but no batch has been fully consumed yet. Check{" "}
              <Link className="link-underline" to="/active">
                active workflows
              </Link>{" "}
              for allocations that still have stock remaining.
            </p>
          </Card>
        ) : (
          <EmptyState
            action={
              <Link className="btn btn-secondary" to="/inventory">
                <Package size={14} /> View inventory
              </Link>
            }
            icon={<HistoryIcon size={22} />}
            message="No completed donations yet. History fills in as NGOs request and receive near-expiry batches."
          />
        )}
      </QueryState>
    </div>
  );
}
