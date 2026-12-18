import { useMutation, useQuery, useQueryClient } from "@tanstack/react-query";

import { donationApi, type ListDonationsParams } from "@/services/api/donationApi";
import { ngoApi } from "@/services/api/ngoApi";
import type { UploadFoodFormValues } from "@/lib/validators";
import type { DonationStatus } from "@/types";

export const queryKeys = {
  donations: (params: ListDonationsParams) => ["donations", params] as const,
  donation: (id: string) => ["donation", id] as const,
  donationClaims: (id: string) => ["donation-claims", id] as const,
  nearbyNgos: (id: string) => ["nearby-ngos", id] as const,
  ngos: (params: { lat?: number; lng?: number; radius_km?: number }) => ["ngos", params] as const,
  myClaimedDonations: (params: { status?: DonationStatus }) => ["ngo-claimed-donations", params] as const,
};

export function useDonations(params: ListDonationsParams = {}) {
  return useQuery({
    queryKey: queryKeys.donations(params),
    queryFn: () => donationApi.list(params),
  });
}

export function useDonation(id: string | undefined) {
  return useQuery({
    queryKey: queryKeys.donation(id ?? ""),
    queryFn: () => donationApi.get(id as string),
    enabled: Boolean(id),
  });
}

export function useDonationClaims(donationId: string | undefined, enabled = true) {
  return useQuery({
    queryKey: queryKeys.donationClaims(donationId ?? ""),
    queryFn: () => donationApi.listClaims(donationId as string),
    enabled: Boolean(donationId) && enabled,
  });
}

export function useNearbyNgos(donationId: string | undefined) {
  return useQuery({
    queryKey: queryKeys.nearbyNgos(donationId ?? ""),
    queryFn: () => donationApi.nearbyNgos(donationId as string),
    enabled: Boolean(donationId),
  });
}

export function useNgos(params: { lat?: number; lng?: number; radius_km?: number } = {}) {
  return useQuery({
    queryKey: queryKeys.ngos(params),
    queryFn: () => ngoApi.list(params),
    enabled: params.lat !== undefined && params.lng !== undefined,
  });
}

export function useMyClaimedDonations(status?: DonationStatus) {
  return useQuery({
    queryKey: queryKeys.myClaimedDonations({ status }),
    queryFn: () => ngoApi.myDonations({ status }),
  });
}

export function useCreateDonation() {
  const queryClient = useQueryClient();
  return useMutation({
    mutationFn: ({ payload, image }: { payload: UploadFoodFormValues; image: File }) =>
      donationApi.create(payload, image),
    onSuccess: () => {
      queryClient.invalidateQueries({ queryKey: ["donations"] });
    },
  });
}

export function useClaimDonation() {
  const queryClient = useQueryClient();
  return useMutation({
    mutationFn: ({ donationId, requestedServings }: { donationId: string; requestedServings: number }) =>
      donationApi.claim(donationId, requestedServings),
    onSuccess: (donation) => {
      queryClient.invalidateQueries({ queryKey: ["donations"] });
      queryClient.invalidateQueries({ queryKey: queryKeys.donation(donation.id) });
      queryClient.invalidateQueries({ queryKey: ["ngo-claimed-donations"] });
    },
  });
}

export function useApproveMatch() {
  const queryClient = useQueryClient();
  return useMutation({
    mutationFn: ({
      donationId,
      ngoId,
      acceptedServings,
    }: {
      donationId: string;
      ngoId: string;
      acceptedServings: number;
    }) => donationApi.approveMatch(donationId, ngoId, acceptedServings),
    onSuccess: (result) => {
      queryClient.invalidateQueries({ queryKey: ["donations"] });
      queryClient.invalidateQueries({ queryKey: queryKeys.donation(result.accepted.id) });
      queryClient.invalidateQueries({ queryKey: queryKeys.donationClaims(result.accepted.id) });
      queryClient.invalidateQueries({ queryKey: ["ngo-claimed-donations"] });
    },
  });
}

export function useRejectClaim() {
  const queryClient = useQueryClient();
  return useMutation({
    mutationFn: ({ donationId, ngoId }: { donationId: string; ngoId: string }) =>
      donationApi.rejectClaim(donationId, ngoId),
    onSuccess: (donation) => {
      queryClient.invalidateQueries({ queryKey: ["donations"] });
      queryClient.invalidateQueries({ queryKey: queryKeys.donation(donation.id) });
      queryClient.invalidateQueries({ queryKey: queryKeys.donationClaims(donation.id) });
      queryClient.invalidateQueries({ queryKey: ["ngo-claimed-donations"] });
    },
  });
}

export function useUpdateDonationStatus() {
  const queryClient = useQueryClient();
  return useMutation({
    mutationFn: ({ donationId, status }: { donationId: string; status: DonationStatus }) =>
      donationApi.updateStatus(donationId, status),
    onSuccess: (donation) => {
      queryClient.invalidateQueries({ queryKey: queryKeys.donation(donation.id) });
      queryClient.invalidateQueries({ queryKey: ["ngo-claimed-donations"] });
      queryClient.invalidateQueries({ queryKey: ["donations"] });
    },
  });
}

export function useCancelDonation() {
  const queryClient = useQueryClient();
  return useMutation({
    mutationFn: (donationId: string) => donationApi.cancel(donationId),
    onSuccess: () => {
      queryClient.invalidateQueries({ queryKey: ["donations"] });
    },
  });
}
