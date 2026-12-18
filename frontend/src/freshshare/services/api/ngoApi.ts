import { axiosClient } from "@/services/api/axiosClient";
import type { DonationListResponse, DonationStatus, Ngo } from "@/types";

export const ngoApi = {
  async list(params: { lat?: number; lng?: number; radius_km?: number } = {}): Promise<Ngo[]> {
    const { data } = await axiosClient.get<Ngo[]>("/ngos", { params });
    return data;
  },

  async get(id: string): Promise<Ngo> {
    const { data } = await axiosClient.get<Ngo>(`/ngos/${id}`);
    return data;
  },

  async myDonations(params: { status?: DonationStatus; page?: number; page_size?: number } = {}): Promise<DonationListResponse> {
    const { data } = await axiosClient.get<DonationListResponse>("/ngos/me/donations", { params });
    return data;
  },
};
