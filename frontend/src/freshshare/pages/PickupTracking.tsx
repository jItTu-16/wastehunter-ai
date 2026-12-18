import { useState } from "react";
import { Link } from "react-router-dom";
import { CheckCircle2, Truck } from "lucide-react";

import { FreshnessBadge, StatusBadge } from "@/components/donation/FreshnessBadge";
import { Button } from "@/components/ui/button";
import { Card, CardContent } from "@/components/ui/card";
import { EmptyState, ErrorState, LoadingState } from "@/components/common/states";
import { useMyClaimedDonations, useUpdateDonationStatus } from "@/hooks/queries";
import { absoluteImageUrl, cn, formatDate } from "@/lib/utils";
import { API_BASE_URL } from "@/services/api/axiosClient";
import type { DonationStatus } from "@/types";


const FILTERS: { label: string; value: DonationStatus | undefined }[] = [
  { label: "All", value: undefined },
  { label: "Accepted", value: "accepted" },
  { label: "Picked up", value: "picked_up" },
  { label: "Completed", value: "completed" },
];

export function PickupTracking() {
  const [filter, setFilter] = useState<DonationStatus | undefined>(undefined);
  const { data, isLoading, isError } = useMyClaimedDonations(filter);
  const updateStatus = useUpdateDonationStatus();

  return (
    <div className="flex flex-col gap-6">
      <div>
        <h1 className="text-2xl font-bold text-gray-900 dark:text-gray-100">Pickup tracking</h1>
        <p className="text-sm text-gray-500 dark:text-gray-400">Donations your organization has claimed.</p>
      </div>

      <div className="flex gap-2">
        {FILTERS.map((option) => (
          <button
            key={option.label}
            onClick={() => setFilter(option.value)}
            className={cn(
              "rounded-full px-3 py-1.5 text-sm font-medium",
              filter === option.value
                ? "bg-brand-600 text-white"
                : "bg-gray-100 text-gray-600 dark:bg-gray-800 dark:text-gray-300",
            )}
          >
            {option.label}
          </button>
        ))}
      </div>

      {isLoading && <LoadingState label="Loading your pickups..." />}
      {isError && <ErrorState message="Could not load your pickups." />}
      {!isLoading && !isError && data && data.items.length === 0 && (
        <EmptyState title="No pickups here yet" description="Claimed donations will show up in this list." />
      )}

      <div className="flex flex-col gap-3">
        {data?.items.map((donation) => (
          <Card key={donation.id}>
            <CardContent className="flex flex-col gap-3 sm:flex-row sm:items-center">
              <img
                src={absoluteImageUrl(donation.image_url, API_BASE_URL)}
                alt={donation.food_name}
                className="h-20 w-20 shrink-0 rounded-lg object-cover"
              />
              <div className="flex-1">
                <Link to={`/donations/${donation.id}`} className="font-semibold text-gray-900 hover:underline dark:text-gray-100">
                  {donation.food_name}
                </Link>
                <div className="mt-1 flex flex-wrap items-center gap-2">
                  <StatusBadge status={donation.status} />
                  <FreshnessBadge label={donation.freshness_label} />
                </div>
                <p className="mt-1 text-xs text-gray-400">
                  {donation.quantity_servings} servings · Claimed {donation.accepted_at ? formatDate(donation.accepted_at) : "—"}
                </p>
              </div>

              <div className="flex gap-2">
                {donation.status === "accepted" && (
                  <Button
                    size="sm"
                    onClick={() => updateStatus.mutate({ donationId: donation.id, status: "picked_up" })}
                    isLoading={updateStatus.isPending}
                  >
                    <Truck className="h-4 w-4" />
                    Picked up
                  </Button>
                )}
                {donation.status === "picked_up" && (
                  <Button
                    size="sm"
                    onClick={() => updateStatus.mutate({ donationId: donation.id, status: "completed" })}
                    isLoading={updateStatus.isPending}
                  >
                    <CheckCircle2 className="h-4 w-4" />
                    Completed
                  </Button>
                )}
              </div>
            </CardContent>
          </Card>
        ))}
      </div>
    </div>
  );
}
