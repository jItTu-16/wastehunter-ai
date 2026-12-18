import { useMemo } from "react";
import { Link } from "react-router-dom";
import { CheckCircle2, Clock, Package, Plus } from "lucide-react";

import { DonationCard } from "@/components/donation/DonationCard";
import { Button } from "@/components/ui/button";
import { Card, CardContent } from "@/components/ui/card";
import { EmptyState, ErrorState, LoadingState } from "@/components/common/states";
import { useAuth } from "@/hooks/useAuth";
import { useDonations, useMyClaimedDonations } from "@/hooks/queries";

function StatTile({ icon: Icon, label, value }: { icon: typeof Package; label: string; value: number | string }) {
  return (
    <Card>
      <CardContent className="flex items-center gap-4">
        <span className="flex h-10 w-10 items-center justify-center rounded-full bg-brand-100 text-brand-700 dark:bg-brand-900 dark:text-brand-300">
          <Icon className="h-5 w-5" />
        </span>
        <div>
          <p className="text-2xl font-semibold text-gray-900 dark:text-gray-100">{value}</p>
          <p className="text-sm text-gray-500 dark:text-gray-400">{label}</p>
        </div>
      </CardContent>
    </Card>
  );
}

function DonorDashboard() {
  const { data, isLoading, isError } = useDonations({ page: 1, page_size: 50 });

  const stats = useMemo(() => {
    const items = data?.items ?? [];
    return {
      active: items.filter((d) => !["completed", "rejected", "expired"].includes(d.status)).length,
      completed: items.filter((d) => d.status === "completed").length,
      servings: items.reduce((sum, d) => sum + d.quantity_servings, 0),
    };
  }, [data]);

  return (
    <div className="flex flex-col gap-8">
      <div className="flex items-center justify-between">
        <div>
          <h1 className="text-2xl font-bold text-gray-900 dark:text-gray-100">Your donations</h1>
          <p className="text-sm text-gray-500 dark:text-gray-400">Track every donation you've listed.</p>
        </div>
        <Link to="/donations/new">
          <Button>
            <Plus className="h-4 w-4" />
            New donation
          </Button>
        </Link>
      </div>

      <div className="grid gap-4 sm:grid-cols-3">
        <StatTile icon={Package} label="Active donations" value={stats.active} />
        <StatTile icon={CheckCircle2} label="Completed" value={stats.completed} />
        <StatTile icon={Clock} label="Total servings donated" value={stats.servings} />
      </div>

      {isLoading && <LoadingState label="Loading your donations..." />}
      {isError && <ErrorState message="Could not load your donations." />}
      {!isLoading && !isError && data && data.items.length === 0 && (
        <EmptyState
          title="No donations yet"
          description="Upload a photo of surplus food to get started."
          action={
            <Link to="/donations/new">
              <Button className="mt-2">Create your first donation</Button>
            </Link>
          }
        />
      )}
      {!isLoading && !isError && data && data.items.length > 0 && (
        <div className="grid gap-4 sm:grid-cols-2 lg:grid-cols-3">
          {data.items.map((donation) => (
            <DonationCard key={donation.id} donation={donation} />
          ))}
        </div>
      )}
    </div>
  );
}

function NgoDashboard() {
  // No status filter: the backend defaults to donations still open for claims
  // (PENDING and MATCHED) so NGOs keep seeing donations other NGOs have already
  // claimed but the donor hasn't decided on yet.
  const nearby = useDonations({ page: 1, page_size: 50 });
  const claimed = useMyClaimedDonations();

  const stats = useMemo(() => {
    const claimedItems = claimed.data?.items ?? [];
    const today = new Date().toDateString();
    return {
      nearbyOpen: nearby.data?.total ?? 0,
      claimedToday: claimedItems.filter((d) => d.accepted_at && new Date(d.accepted_at).toDateString() === today)
        .length,
      completed: claimedItems.filter((d) => d.status === "completed").length,
    };
  }, [nearby.data, claimed.data]);

  return (
    <div className="flex flex-col gap-8">
      <div>
        <h1 className="text-2xl font-bold text-gray-900 dark:text-gray-100">Nearby donations</h1>
        <p className="text-sm text-gray-500 dark:text-gray-400">
          Donations open to claim within your service area — including ones other NGOs have already claimed but
          the donor hasn't decided on yet.
        </p>
      </div>

      <div className="grid gap-4 sm:grid-cols-3">
        <StatTile icon={Package} label="Nearby open" value={stats.nearbyOpen} />
        <StatTile icon={Clock} label="Claimed today" value={stats.claimedToday} />
        <StatTile icon={CheckCircle2} label="Completed" value={stats.completed} />
      </div>

      {nearby.isLoading && <LoadingState label="Finding nearby donations..." />}
      {nearby.isError && <ErrorState message="Could not load nearby donations." />}
      {!nearby.isLoading && !nearby.isError && nearby.data && nearby.data.items.length === 0 && (
        <EmptyState title="No open donations nearby" description="Check back soon — new donations appear here as they're listed." />
      )}
      {!nearby.isLoading && !nearby.isError && nearby.data && nearby.data.items.length > 0 && (
        <div className="grid gap-4 sm:grid-cols-2 lg:grid-cols-3">
          {nearby.data.items.map((donation) => (
            <DonationCard key={donation.id} donation={donation} />
          ))}
        </div>
      )}
    </div>
  );
}

export function Dashboard() {
  const { user } = useAuth();
  if (!user) return null;
  return user.role === "donor" ? <DonorDashboard /> : <NgoDashboard />;
}
