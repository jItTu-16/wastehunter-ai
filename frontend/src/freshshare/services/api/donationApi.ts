import { axiosClient } from "@/services/api/axiosClient";
import type { UploadFoodFormValues } from "@/lib/validators";
import type {
  ApproveMatchResult,
  Donation,
  DonationClaim,
  DonationCreateResult,
  DonationListResponse,
  DonationStatus,
  NgoMatch,
} from "@/types";

export interface ListDonationsParams {
  status?: DonationStatus;
  page?: number;
  page_size?: number;
}

export const donationApi = {
  async create(payload: UploadFoodFormValues, image: File): Promise<DonationCreateResult> {
    const formData = new FormData();
    formData.append("food_name", payload.food_name);
    if (payload.description) formData.append("description", payload.description);
    formData.append("quantity_servings", String(payload.quantity_servings));
    formData.append("image", image);

    const { data } = await axiosClient.post<DonationCreateResult>("/donations", formData, {
      headers: { "Content-Type": "multipart/form-data" },
    });
    return data;
  },

  async list(params: ListDonationsParams = {}): Promise<DonationListResponse> {
    const { data } = await axiosClient.get<DonationListResponse>("/donations", { params });
    return data;
  },

  async get(id: string): Promise<Donation> {
    const { data } = await axiosClient.get<Donation>(`/donations/${id}`);
    return data;
  },

  async nearbyNgos(id: string): Promise<NgoMatch[]> {
    const { data } = await axiosClient.get<NgoMatch[]>(`/donations/${id}/nearby-ngos`);
    return data;
  },

  async claim(id: string, requestedServings: number): Promise<Donation> {
    const { data } = await axiosClient.post<Donation>(`/donations/${id}/claim`, {
      requested_servings: requestedServings,
    });
    return data;
  },

  async listClaims(id: string): Promise<DonationClaim[]> {
    const { data } = await axiosClient.get<DonationClaim[]>(`/donations/${id}/claims`);
    return data;
  },

  async approveMatch(id: string, ngoId: string, acceptedServings: number): Promise<ApproveMatchResult> {
    const { data } = await axiosClient.post<ApproveMatchResult>(`/donations/${id}/claims/${ngoId}/approve`, {
      accepted_servings: acceptedServings,
    });
    return data;
  },

  async rejectClaim(id: string, ngoId: string): Promise<Donation> {
    const { data } = await axiosClient.post<Donation>(`/donations/${id}/claims/${ngoId}/reject`);
    return data;
  },

  async updateStatus(id: string, status: DonationStatus): Promise<Donation> {
    const { data } = await axiosClient.patch<Donation>(`/donations/${id}/status`, { status });
    return data;
  },

  async cancel(id: string): Promise<void> {
    await axiosClient.delete(`/donations/${id}`);
  },
};
