import { useEffect, useState } from "react";
import { Link, useNavigate, useParams } from "react-router-dom";
import {
  Building2,
  CheckCircle2,
  Circle,
  MapPin,
  MapPinned,
  Package,
  Phone,
  ShieldCheck,
  ShieldX,
  Trash2,
  Truck,
  User as UserIcon,
} from "lucide-react";

import { FreshnessBadge, StatusBadge } from "@/components/donation/FreshnessBadge";
import { Button } from "@/components/ui/button";
import { Card, CardContent } from "@/components/ui/card";
import { Input, Label } from "@/components/ui/input";
import { ErrorState, LoadingState } from "@/components/common/states";
import { useAuth } from "@/hooks/useAuth";
import {
  useApproveMatch,
  useCancelDonation,
  useClaimDonation,
  useDonation,
  useDonationClaims,
  useRejectClaim,
  useUpdateDonationStatus,
} from "@/hooks/queries";
import { absoluteImageUrl, formatDate, formatHours } from "@/lib/utils";
import { API_BASE_URL, extractErrorMessage } from "@/services/api/axiosClient";
import type { Donation } from "@/types";


const TIMELINE_STEPS = [
  { key: "created_at", label: "Listed" },
  { key: "matched_at", label: "Claimed by NGO" },
  { key: "accepted_at", label: "Donor verified NGO" },
  { key: "picked_up_at", label: "Picked up" },
  { key: "completed_at", label: "Completed" },
] as const;

export function DonationDetails() {
  const { id } = useParams<{ id: string }>();
  const { user } = useAuth();
  const navigate = useNavigate();
  const { data: donation, isLoading, isError } = useDonation(id);
  const claim = useClaimDonation();
  const approveMatch = useApproveMatch();
  const rejectClaim = useRejectClaim();
  const updateStatus = useUpdateDonationStatus();
  const cancel = useCancelDonation();
  const [actionError, setActionError] = useState<string | null>(null);
  const [acceptedServingsByNgo, setAcceptedServingsByNgo] = useState<Record<string, number>>({});
  const [requestedServings, setRequestedServings] = useState<number | null>(null);
  const [remainderDonation, setRemainderDonation] = useState<Donation | null>(null);

  const isOwnerDonor = user?.role === "donor" && user.id === donation?.donor_id;
  const canViewClaims = isOwnerDonor && donation?.status === "matched";
  const { data: claims } = useDonationClaims(donation?.id, canViewClaims);

  useEffect(() => {
    if (donation) setRequestedServings(donation.quantity_servings);
    setRemainderDonation(null);
    setAcceptedServingsByNgo({});
  }, [donation?.id]);

  useEffect(() => {
    if (!claims) return;
    setAcceptedServingsByNgo((current) => {
      const next = { ...current };
      for (const claimItem of claims) {
        if (!(claimItem.ngo_id in next)) next[claimItem.ngo_id] = claimItem.requested_servings;
      }
      return next;
    });
  }, [claims]);

  if (isLoading) return <LoadingState label="Loading donation..." />;
  if (isError || !donation) return <ErrorState message="Donation not found." />;

  const isAssignedNgo = user?.role === "ngo" && user.id === donation.ngo_id;
  const canClaim =
    user?.role === "ngo" &&
    (donation.status === "pending" || donation.status === "matched") &&
    !donation.viewer_has_claimed;

  const handleClaim = async () => {
    setActionError(null);
    try {
      await claim.mutateAsync({
        donationId: donation.id,
        requestedServings: requestedServings ?? donation.quantity_servings,
      });
    } catch (error) {
      setActionError(extractErrorMessage(error));
    }
  };

  const handleApprove = async (ngoId: string, defaultServings: number) => {
    setActionError(null);
    try {
      const result = await approveMatch.mutateAsync({
        donationId: donation.id,
        ngoId,
        acceptedServings: acceptedServingsByNgo[ngoId] ?? defaultServings,
      });
      setRemainderDonation(result.remainder);
    } catch (error) {
      setActionError(extractErrorMessage(error));
    }
  };

  const handleReject = async (ngoId: string) => {
    setActionError(null);
    try {
      await rejectClaim.mutateAsync({ donationId: donation.id, ngoId });
    } catch (error) {
      setActionError(extractErrorMessage(error));
    }
  };

  const handleAdvanceStatus = async (status: "picked_up" | "completed") => {
    setActionError(null);
    try {
      await updateStatus.mutateAsync({ donationId: donation.id, status });
    } catch (error) {
      setActionError(extractErrorMessage(error));
    }
  };

  const handleCancel = async () => {
    setActionError(null);
    try {
      await cancel.mutateAsync(donation.id);
      navigate("/dashboard");
    } catch (error) {
      setActionError(extractErrorMessage(error));
    }
  };

  return (
    <div className="mx-auto grid max-w-4xl gap-6 lg:grid-cols-5">
      <div className="lg:col-span-3">
        <div className="overflow-hidden rounded-xl bg-gray-100 dark:bg-gray-800">
          <img
            src={absoluteImageUrl(donation.image_url, API_BASE_URL)}
            alt={donation.food_name}
            className="max-h-96 w-full object-cover"
          />
        </div>

        <Card className="mt-6">
          <CardContent className="flex flex-col gap-4">
            <h3 className="font-semibold text-gray-900 dark:text-gray-100">Pickup timeline</h3>
            <ol className="flex flex-col gap-3">
              {TIMELINE_STEPS.map((step) => {
                const timestamp = donation[step.key];
                const done = Boolean(timestamp);
                return (
                  <li key={step.key} className="flex items-center gap-3 text-sm">
                    {done ? (
                      <CheckCircle2 className="h-5 w-5 text-brand-600" />
                    ) : (
                      <Circle className="h-5 w-5 text-gray-300 dark:text-gray-700" />
                    )}
                    <span className={done ? "text-gray-900 dark:text-gray-100" : "text-gray-400"}>{step.label}</span>
                    {timestamp && <span className="ml-auto text-xs text-gray-400">{formatDate(timestamp)}</span>}
                  </li>
                );
              })}
            </ol>
          </CardContent>
        </Card>
      </div>

      <div className="flex flex-col gap-6 lg:col-span-2">
        <Card>
          <CardContent className="flex flex-col gap-4">
            <div className="flex items-start justify-between gap-2">
              <h1 className="text-xl font-bold text-gray-900 dark:text-gray-100">{donation.food_name}</h1>
              <StatusBadge status={donation.status} />
            </div>
            {donation.description && (
              <p className="text-sm text-gray-500 dark:text-gray-400">{donation.description}</p>
            )}

            <div className="flex items-center gap-2 text-sm text-gray-500 dark:text-gray-400">
              <Package className="h-4 w-4" />
              {donation.quantity_servings} servings
            </div>

            <div className="rounded-lg border border-gray-200 p-4 dark:border-gray-800">
              <div className="mb-3 flex items-center justify-between">
                <span className="text-sm font-medium text-gray-700 dark:text-gray-300">AI freshness assessment</span>
                <FreshnessBadge label={donation.freshness_label} />
              </div>
              <div className="grid grid-cols-2 gap-3 text-sm">
                <div>
                  <p className="text-gray-500 dark:text-gray-400">Score</p>
                  <p className="font-semibold text-gray-900 dark:text-gray-100">{donation.freshness_score}/100</p>
                </div>
                <div>
                  <p className="text-gray-500 dark:text-gray-400">Confidence</p>
                  <p className="font-semibold text-gray-900 dark:text-gray-100">
                    {Math.round(donation.confidence_score * 100)}%
                  </p>
                </div>
                <div className="col-span-2">
                  <p className="text-gray-500 dark:text-gray-400">Estimated safe window</p>
                  <p className="font-semibold text-gray-900 dark:text-gray-100">
                    {formatHours(donation.estimated_safe_hours)}
                  </p>
                </div>
              </div>
            </div>

            <div className="rounded-lg border border-gray-200 p-4 dark:border-gray-800">
              <span className="text-sm font-medium text-gray-700 dark:text-gray-300">Donor details</span>
              <div className="mt-3 flex flex-col gap-2 text-sm">
                <div className="flex items-start gap-2 text-gray-700 dark:text-gray-300">
                  <MapPin className="mt-0.5 h-4 w-4 shrink-0 text-gray-400" />
                  {donation.donor_address_line}
                </div>
                {donation.donor_name ? (
                  <div className="flex items-center gap-2 text-gray-700 dark:text-gray-300">
                    <UserIcon className="h-4 w-4 shrink-0 text-gray-400" />
                    {donation.donor_name}
                  </div>
                ) : null}
                {donation.donor_phone ? (
                  <div className="flex items-center gap-2 text-gray-700 dark:text-gray-300">
                    <Phone className="h-4 w-4 shrink-0 text-gray-400" />
                    <a href={`tel:${donation.donor_phone}`} className="hover:underline">
                      {donation.donor_phone}
                    </a>
                  </div>
                ) : null}
                {!donation.donor_name && !donation.donor_phone && (
                  <p className="text-xs text-gray-400">
                    Contact details are shared once you claim this donation.
                  </p>
                )}
              </div>
            </div>

            {donation.ngo_organization_name && (
              <div className="rounded-lg border border-gray-200 p-4 dark:border-gray-800">
                <span className="text-sm font-medium text-gray-700 dark:text-gray-300">Claimed by</span>
                <div className="mt-3 flex flex-col gap-2 text-sm">
                  <div className="flex items-center gap-2 text-gray-700 dark:text-gray-300">
                    <Building2 className="h-4 w-4 shrink-0 text-gray-400" />
                    {donation.ngo_organization_name}
                  </div>
                  {donation.ngo_registration_number && (
                    <div className="flex items-center gap-2 text-gray-700 dark:text-gray-300">
                      <ShieldCheck className="h-4 w-4 shrink-0 text-gray-400" />
                      Reg. no. {donation.ngo_registration_number}
                    </div>
                  )}
                  {donation.ngo_address_line && (
                    <div className="flex items-start gap-2 text-gray-700 dark:text-gray-300">
                      <MapPin className="mt-0.5 h-4 w-4 shrink-0 text-gray-400" />
                      {donation.ngo_address_line}
                    </div>
                  )}
                  {donation.ngo_name && (
                    <div className="flex items-center gap-2 text-gray-700 dark:text-gray-300">
                      <UserIcon className="h-4 w-4 shrink-0 text-gray-400" />
                      {donation.ngo_name}
                    </div>
                  )}
                  {donation.ngo_phone && (
                    <div className="flex items-center gap-2 text-gray-700 dark:text-gray-300">
                      <Phone className="h-4 w-4 shrink-0 text-gray-400" />
                      <a href={`tel:${donation.ngo_phone}`} className="hover:underline">
                        {donation.ngo_phone}
                      </a>
                    </div>
                  )}
                </div>
              </div>
            )}

            {remainderDonation && (
              <div className="rounded-lg border border-brand-200 bg-brand-50 p-4 text-sm dark:border-brand-900 dark:bg-brand-950">
                <p className="text-gray-700 dark:text-gray-300">
                  {remainderDonation.quantity_servings} serving
                  {remainderDonation.quantity_servings === 1 ? "" : "s"} remain and are now listed as a new,
                  separate donation.
                </p>
                <Link to={`/donations/${remainderDonation.id}`} className="font-medium text-brand-700 dark:text-brand-400 hover:underline">
                  View the remaining donation →
                </Link>
              </div>
            )}

            {canViewClaims && (
              <div className="flex flex-col gap-3">
                <span className="text-sm font-medium text-gray-700 dark:text-gray-300">
                  {claims === undefined
                    ? "Loading interested NGOs..."
                    : `${claims.length} NGO${claims.length === 1 ? "" : "s"} interested — choose one to accept`}
                </span>

                {claims?.map((claimItem) => {
                  const acceptValue = acceptedServingsByNgo[claimItem.ngo_id] ?? claimItem.requested_servings;
                  return (
                    <div key={claimItem.ngo_id} className="rounded-lg border border-gray-200 p-4 dark:border-gray-800">
                      <div className="flex flex-col gap-2 text-sm">
                        <div className="flex items-center gap-2 text-gray-700 dark:text-gray-300">
                          <Building2 className="h-4 w-4 shrink-0 text-gray-400" />
                          {claimItem.organization_name}
                        </div>
                        <div className="flex items-center gap-2 text-gray-700 dark:text-gray-300">
                          <ShieldCheck className="h-4 w-4 shrink-0 text-gray-400" />
                          Reg. no. {claimItem.registration_number}
                        </div>
                        <div className="flex items-start gap-2 text-gray-700 dark:text-gray-300">
                          <MapPin className="mt-0.5 h-4 w-4 shrink-0 text-gray-400" />
                          {claimItem.address_line}
                        </div>
                        <div className="flex items-center gap-2 text-gray-700 dark:text-gray-300">
                          <UserIcon className="h-4 w-4 shrink-0 text-gray-400" />
                          {claimItem.contact_name}
                        </div>
                        <div className="flex items-center gap-2 text-gray-700 dark:text-gray-300">
                          <Phone className="h-4 w-4 shrink-0 text-gray-400" />
                          <a href={`tel:${claimItem.contact_phone}`} className="hover:underline">
                            {claimItem.contact_phone}
                          </a>
                        </div>
                        <div className="flex items-center gap-2 font-medium text-gray-900 dark:text-gray-100">
                          <Package className="h-4 w-4 shrink-0 text-gray-400" />
                          Requested {claimItem.requested_servings} of {donation.quantity_servings} servings
                        </div>
                      </div>

                      <div className="mt-3">
                        <Label htmlFor={`accept-servings-${claimItem.ngo_id}`}>Servings to give this NGO</Label>
                        <Input
                          id={`accept-servings-${claimItem.ngo_id}`}
                          type="number"
                          min={1}
                          max={donation.quantity_servings}
                          value={acceptValue}
                          onChange={(event) => {
                            const value = Number(event.target.value);
                            setAcceptedServingsByNgo((current) => ({
                              ...current,
                              [claimItem.ngo_id]: Number.isNaN(value) ? 1 : value,
                            }));
                          }}
                        />
                        {acceptValue < donation.quantity_servings && (
                          <p className="mt-1 text-xs text-gray-400">
                            The remaining {donation.quantity_servings - acceptValue} serving
                            {donation.quantity_servings - acceptValue === 1 ? "" : "s"} will be listed as a new
                            donation for other NGOs.
                          </p>
                        )}
                      </div>

                      <div className="mt-3 flex gap-2">
                        <Button
                          onClick={() => handleApprove(claimItem.ngo_id, claimItem.requested_servings)}
                          isLoading={approveMatch.isPending}
                          className="flex-1"
                        >
                          <ShieldCheck className="h-4 w-4" />
                          Accept
                        </Button>
                        <Button
                          variant="danger"
                          onClick={() => handleReject(claimItem.ngo_id)}
                          isLoading={rejectClaim.isPending}
                          className="flex-1"
                        >
                          <ShieldX className="h-4 w-4" />
                          Decline
                        </Button>
                      </div>
                    </div>
                  );
                })}
              </div>
            )}

            {actionError && <p className="text-sm text-red-600 dark:text-red-400">{actionError}</p>}

            <div className="flex flex-col gap-2">
              {isOwnerDonor && (donation.status === "pending" || donation.status === "matched") && (
                <>
                  <Link to="/ngos/nearby" state={{ donationId: donation.id }}>
                    <Button variant="secondary" className="w-full">
                      <MapPinned className="h-4 w-4" />
                      View matched NGOs
                    </Button>
                  </Link>
                  <Button variant="danger" onClick={handleCancel} isLoading={cancel.isPending} className="w-full">
                    <Trash2 className="h-4 w-4" />
                    Cancel donation
                  </Button>
                </>
              )}

              {canClaim && (
                <div className="flex flex-col gap-2 rounded-lg border border-gray-200 p-3 dark:border-gray-800">
                  <div>
                    <Label htmlFor="requested-servings">
                      Servings you want (out of {donation.quantity_servings} available)
                    </Label>
                    <Input
                      id="requested-servings"
                      type="number"
                      min={1}
                      max={donation.quantity_servings}
                      value={requestedServings ?? donation.quantity_servings}
                      onChange={(event) => {
                        const value = Number(event.target.value);
                        setRequestedServings(Number.isNaN(value) ? 1 : value);
                      }}
                    />
                  </div>
                  <Button onClick={handleClaim} isLoading={claim.isPending} className="w-full">
                    Claim this donation
                  </Button>
                </div>
              )}

              {user?.role === "ngo" && donation.status === "matched" && donation.viewer_has_claimed && (
                <p className="rounded-lg border border-gray-200 p-3 text-center text-sm text-gray-500 dark:border-gray-800 dark:text-gray-400">
                  Waiting for the donor to decide. Other NGOs may also be interested.
                </p>
              )}

              {isAssignedNgo && donation.status === "accepted" && (
                <Button
                  onClick={() => handleAdvanceStatus("picked_up")}
                  isLoading={updateStatus.isPending}
                  className="w-full"
                >
                  <Truck className="h-4 w-4" />
                  Mark as picked up
                </Button>
              )}

              {isAssignedNgo && donation.status === "picked_up" && (
                <Button
                  onClick={() => handleAdvanceStatus("completed")}
                  isLoading={updateStatus.isPending}
                  className="w-full"
                >
                  <CheckCircle2 className="h-4 w-4" />
                  Mark as completed
                </Button>
              )}
            </div>
          </CardContent>
        </Card>
      </div>
    </div>
  );
}
