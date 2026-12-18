import { Badge } from "@/components/ui/badge";
import { freshnessMeta, statusMeta } from "@/lib/utils";
import type { DonationStatus, FreshnessLabel } from "@/types";

export function FreshnessBadge({ label }: { label: FreshnessLabel }) {
  const meta = freshnessMeta(label);
  return <Badge className={meta.className}>{meta.label}</Badge>;
}

export function StatusBadge({ status }: { status: DonationStatus }) {
  const meta = statusMeta(status);
  return <Badge className={meta.className}>{meta.label}</Badge>;
}
