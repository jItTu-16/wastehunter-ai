import { useState } from "react";
import { Link, useLocation } from "react-router-dom";
import { MapPinned } from "lucide-react";

import { NgoMap } from "@/components/map/NgoMap";
import { Button } from "@/components/ui/button";
import { Card, CardContent } from "@/components/ui/card";
import { EmptyState, ErrorState, LoadingState } from "@/components/common/states";
import { useDonation, useNearbyNgos } from "@/hooks/queries";
import { formatDistance } from "@/lib/utils";

interface LocationState {
  donationId?: string;
}

export function NearbyNgos() {
  const location = useLocation();
  const donationId = (location.state as LocationState | null)?.donationId;
  const [selectedNgoId, setSelectedNgoId] = useState<string | undefined>();

  const { data: donation, isLoading: donationLoading } = useDonation(donationId);
  const { data: matches, isLoading: matchesLoading, isError } = useNearbyNgos(donationId);

  if (!donationId) {
    return (
      <EmptyState
        title="No donation selected"
        description="Open a donation from your dashboard to see its matched NGOs."
        action={
          <Link to="/dashboard">
            <Button className="mt-2">Go to dashboard</Button>
          </Link>
        }
      />
    );
  }

  if (donationLoading || matchesLoading) return <LoadingState label="Finding nearby NGOs..." />;
  if (isError || !donation) return <ErrorState message="Could not load matched NGOs." />;

  return (
    <div className="flex flex-col gap-6">
      <div>
        <h1 className="text-2xl font-bold text-gray-900 dark:text-gray-100">NGOs matched to {donation.food_name}</h1>
        <p className="text-sm text-gray-500 dark:text-gray-400">
          Ranked by distance and pickup urgency. {matches?.length ?? 0} NGO{matches?.length === 1 ? "" : "s"} found.
        </p>
      </div>

      <div className="grid gap-6 lg:grid-cols-5">
        <div className="lg:col-span-3">
          <NgoMap
            originLat={donation.latitude}
            originLng={donation.longitude}
            matches={matches ?? []}
            selectedNgoId={selectedNgoId}
            onSelectNgo={setSelectedNgoId}
          />
        </div>

        <div className="flex flex-col gap-3 lg:col-span-2">
          {(matches ?? []).length === 0 && (
            <EmptyState title="No NGOs matched" description="Try again once more NGOs are registered nearby." />
          )}
          {matches?.map((match) => (
            <Card
              key={match.ngo_id}
              className={selectedNgoId === match.ngo_id ? "border-brand-500 ring-1 ring-brand-500" : undefined}
              onMouseEnter={() => setSelectedNgoId(match.ngo_id)}
            >
              <CardContent className="flex flex-col gap-1">
                <div className="flex items-center justify-between">
                  <h3 className="font-semibold text-gray-900 dark:text-gray-100">{match.organization_name}</h3>
                  <span className="flex items-center gap-1 text-xs text-gray-500 dark:text-gray-400">
                    <MapPinned className="h-3.5 w-3.5" />
                    {formatDistance(match.distance_km)}
                  </span>
                </div>
                <p className="text-sm text-gray-500 dark:text-gray-400">{match.address_line}</p>
                <p className="text-xs text-gray-400">Match score: {(match.match_score * 100).toFixed(0)}%</p>
              </CardContent>
            </Card>
          ))}
        </div>
      </div>
    </div>
  );
}
