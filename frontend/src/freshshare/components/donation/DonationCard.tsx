import { Link } from "react-router-dom";
import { Clock, MapPin, Users } from "lucide-react";

import { FreshnessBadge, StatusBadge } from "@/components/donation/FreshnessBadge";
import { Card, CardContent } from "@/components/ui/card";
import { absoluteImageUrl, formatHours } from "@/lib/utils";
import { API_BASE_URL } from "@/services/api/axiosClient";
import type { Donation } from "@/types";


export function DonationCard({ donation }: { donation: Donation }) {
  return (
    <Link to={`/donations/${donation.id}`}>
      <Card className="overflow-hidden transition-shadow hover:shadow-md">
        <div className="aspect-video w-full overflow-hidden bg-gray-100 dark:bg-gray-800">
          <img
            src={absoluteImageUrl(donation.image_url, API_BASE_URL)}
            alt={donation.food_name}
            className="h-full w-full object-cover"
          />
        </div>
        <CardContent className="flex flex-col gap-3">
          <div className="flex items-start justify-between gap-2">
            <h3 className="font-semibold text-gray-900 dark:text-gray-100">{donation.food_name}</h3>
            <StatusBadge status={donation.status} />
          </div>

          <div className="flex flex-wrap items-center gap-3 text-xs text-gray-500 dark:text-gray-400">
            <span className="flex items-center gap-1">
              <Users className="h-3.5 w-3.5" />
              {donation.quantity_servings} servings
            </span>
            <span className="flex items-center gap-1">
              <Clock className="h-3.5 w-3.5" />
              ~{formatHours(donation.estimated_safe_hours)} left
            </span>
          </div>

          <div className="flex items-center justify-between gap-2">
            <FreshnessBadge label={donation.freshness_label} />
            <span className="flex items-center gap-1 truncate text-xs text-gray-400" title={donation.donor_address_line}>
              <MapPin className="h-3.5 w-3.5 shrink-0" />
              <span className="truncate">{donation.donor_address_line}</span>
            </span>
          </div>
        </CardContent>
      </Card>
    </Link>
  );
}
