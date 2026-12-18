import { type ClassValue, clsx } from "clsx";
import { twMerge } from "tailwind-merge";

import type { DonationStatus, FreshnessLabel } from "@/types";

export function cn(...inputs: ClassValue[]): string {
  return twMerge(clsx(inputs));
}

export function formatDate(iso: string): string {
  return new Date(iso).toLocaleString(undefined, {
    dateStyle: "medium",
    timeStyle: "short",
  });
}

export function formatDistance(km: number): string {
  if (km < 1) return `${Math.round(km * 1000)} m`;
  return `${km.toFixed(1)} km`;
}

export function formatHours(hours: number): string {
  if (hours < 1) return `${Math.round(hours * 60)} min`;
  return `${hours.toFixed(1)} hr`;
}

const FRESHNESS_META: Record<FreshnessLabel, { label: string; className: string }> = {
  fresh: { label: "Fresh", className: "bg-brand-100 text-brand-800 dark:bg-brand-900 dark:text-brand-200" },
  moderately_fresh: {
    label: "Moderately Fresh",
    className: "bg-amber-100 text-amber-800 dark:bg-amber-900 dark:text-amber-200",
  },
  consume_soon: {
    label: "Consume Soon",
    className: "bg-orange-100 text-orange-800 dark:bg-orange-900 dark:text-orange-200",
  },
  not_recommended: {
    label: "Not Recommended",
    className: "bg-red-100 text-red-800 dark:bg-red-900 dark:text-red-200",
  },
};

export function freshnessMeta(label: FreshnessLabel) {
  return FRESHNESS_META[label];
}

const STATUS_META: Record<DonationStatus, { label: string; className: string }> = {
  pending: { label: "Pending", className: "bg-blue-100 text-blue-800 dark:bg-blue-900 dark:text-blue-200" },
  matched: { label: "Matched", className: "bg-blue-100 text-blue-800 dark:bg-blue-900 dark:text-blue-200" },
  accepted: {
    label: "Accepted",
    className: "bg-purple-100 text-purple-800 dark:bg-purple-900 dark:text-purple-200",
  },
  picked_up: {
    label: "Picked Up",
    className: "bg-indigo-100 text-indigo-800 dark:bg-indigo-900 dark:text-indigo-200",
  },
  completed: {
    label: "Completed",
    className: "bg-brand-100 text-brand-800 dark:bg-brand-900 dark:text-brand-200",
  },
  expired: { label: "Expired", className: "bg-gray-200 text-gray-700 dark:bg-gray-800 dark:text-gray-300" },
  rejected: { label: "Rejected", className: "bg-red-100 text-red-800 dark:bg-red-900 dark:text-red-200" },
};

export function statusMeta(status: DonationStatus) {
  return STATUS_META[status];
}

export function absoluteImageUrl(imagePath: string, apiBaseUrl: string): string {
  if (imagePath.startsWith("http")) return imagePath;
  const origin = apiBaseUrl.replace(/\/api\/v1\/?$/, "");
  return `${origin}${imagePath}`;
}
