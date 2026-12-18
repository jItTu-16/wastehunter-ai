export type UserRole = "donor" | "ngo";

export interface User {
  id: string;
  email: string;
  full_name: string;
  phone: string;
  role: UserRole;
  is_active: boolean;
}

export interface DonorProfile {
  organization_name: string | null;
  address_line: string;
  latitude: number;
  longitude: number;
}

export interface NgoProfile {
  organization_name: string;
  registration_number: string;
  address_line: string;
  latitude: number;
  longitude: number;
  service_radius_km: number;
  daily_capacity_kg: number;
  is_verified: boolean;
}

export interface Me extends User {
  donor_profile?: DonorProfile | null;
  ngo_profile?: NgoProfile | null;
}

export interface AuthResponse {
  access_token: string;
  token_type: string;
  user: User;
}

export type FreshnessLabel = "fresh" | "moderately_fresh" | "consume_soon" | "not_recommended";

export type DonationStatus =
  | "pending"
  | "matched"
  | "accepted"
  | "picked_up"
  | "completed"
  | "expired"
  | "rejected";

export interface Donation {
  id: string;
  donor_id: string;
  ngo_id: string | null;
  food_name: string;
  description: string | null;
  quantity_servings: number;
  image_url: string;
  latitude: number;
  longitude: number;
  donor_address_line: string;
  donor_name: string | null;
  donor_phone: string | null;
  ngo_organization_name: string | null;
  ngo_registration_number: string | null;
  ngo_address_line: string | null;
  ngo_name: string | null;
  ngo_phone: string | null;
  viewer_has_claimed: boolean;
  freshness_label: FreshnessLabel;
  freshness_score: number;
  confidence_score: number;
  estimated_safe_hours: number;
  status: DonationStatus;
  matched_at: string | null;
  accepted_at: string | null;
  picked_up_at: string | null;
  completed_at: string | null;
  expires_at: string;
  created_at: string;
}

export interface DonationCreateResult extends Donation {
  matched_ngo_count: number;
}

export interface DonationListResponse {
  items: Donation[];
  total: number;
  page: number;
  page_size: number;
}

export interface DonationClaim {
  ngo_id: string;
  organization_name: string;
  registration_number: string;
  address_line: string;
  contact_name: string;
  contact_phone: string;
  requested_servings: number;
  claimed_at: string;
}

export interface ApproveMatchResult {
  accepted: Donation;
  remainder: Donation | null;
}

export interface NgoMatch {
  ngo_id: string;
  organization_name: string;
  address_line: string;
  latitude: number;
  longitude: number;
  distance_km: number;
  match_score: number;
}

export interface Ngo {
  id: string;
  organization_name: string;
  registration_number: string;
  address_line: string;
  latitude: number;
  longitude: number;
  service_radius_km: number;
  daily_capacity_kg: number;
  is_verified: boolean;
}

export interface ApiErrorBody {
  error: {
    code: string;
    message: string;
    status_code: number;
    details?: unknown;
  };
}
