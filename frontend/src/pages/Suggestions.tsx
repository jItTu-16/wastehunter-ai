import { Link } from "react-router-dom";
import { ArrowRight, CheckCircle2, MapPin, Package, Send, Sparkles } from "lucide-react";

import { Badge, Button, Card, PageHeader } from "../components/common/ui";
import { EmptyState } from "../components/common/states";
import { useToast } from "../contexts/ToastContext";
import { useDonationActions, useDonationSuggestions, useNGOs } from "../hooks/queries";
import { QueryState, expiryState, formatDate } from "./shared";

export default function SuggestionsPage() {
  const suggestions = useDonationSuggestions();
  const ngos = useNGOs();
  const actions = useDonationActions();
  const { showToast } = useToast();

  const send = (inventoryId: number, quantity: number, foodBank: string) => {
    const ngo = ngos.data?.find((item) => item.name === foodBank);
    if (!ngo) {
      showToast("The recommended NGO is unavailable in the directory.", "warning");
      return;
    }
    actions.send.mutate(
      {
        inventory_ids: [inventoryId],
        food_bank_ids: [ngo.id],
        donation_quantities: { [inventoryId]: quantity },
      },
      {
        onSuccess: () =>
          showToast("Donation offer generated in the simulated inbox.", "success"),
        onError: () => showToast("Unable to generate the donation offer.", "error"),
      },
    );
  };

  const approve = (inventoryId: number, foodBank: string) => {
    const ngo = ngos.data?.find((item) => item.name === foodBank);
    if (!ngo) {
      showToast("The recommended NGO is unavailable in the directory.", "warning");
      return;
    }
    actions.approve.mutate(
      { inventory_ids: [inventoryId], food_bank_ids: [ngo.id] },
      {
        onSuccess: () =>
          showToast("Recommendation reviewed. Send it when you are ready.", "success"),
        onError: () => showToast("Unable to record this review.", "error"),
      },
    );
  };

  return (
    <div className="space-y-8">
      <PageHeader
        eyebrow="Agent output"
        title="Suggestions ranked by urgency."
        subtitle="Each card is a batch the agent matched to the nearest NGO using distance, capacity and days remaining. Review, then send when you agree."
        actions={
          <Link className="btn btn-secondary" to="/inventory">
            <Package size={15} /> Inventory
          </Link>
        }
      />

      <Card className="flex flex-col gap-3 border-violet/40 bg-violet-deep/20 p-5 sm:flex-row sm:items-center">
        <Sparkles className="shrink-0 text-lime-accent" size={18} />
        <p className="text-sm leading-relaxed text-white/80">
          <span className="font-semibold text-white">How scoring works:</span> urgency (days left)
          and distance are combined into a 0–100 score. Sending an offer is still a manual action;
          approving only records your review.
        </p>
      </Card>

      <QueryState loading={suggestions.isLoading || ngos.isLoading} error={suggestions.error ?? ngos.error}>
        {suggestions.data?.length ? (
          <div className="grid grid-cols-1 gap-5 md:grid-cols-2 xl:grid-cols-3">
            {suggestions.data.map((item) => {
              const expiry = expiryState(item.expiry_date);
              return (
                <Card className="flex flex-col overflow-hidden" key={item.id}>
                  <div className="flex-1 p-5">
                    <div className="flex items-start justify-between gap-3">
                      <div>
                        <p className="font-mono text-[11px] uppercase tracking-[0.12em] text-muted">
                          Suggestion #{item.id}
                        </p>
                        <h2 className="mt-2 font-display text-xl font-semibold text-white">
                          {item.item_name}
                        </h2>
                      </div>
                      <Badge kind={expiry.kind}>{expiry.label}</Badge>
                    </div>

                    <dl className="mt-5 grid grid-cols-2 gap-3 text-sm">
                      <div className="rounded-lg border border-hairline bg-night/60 p-3">
                        <dt className="text-[10px] uppercase tracking-[0.12em] text-muted">
                          Quantity
                        </dt>
                        <dd className="mt-1 font-mono text-lg text-white">{item.quantity}</dd>
                      </div>
                      <div className="rounded-lg border border-hairline bg-night/60 p-3">
                        <dt className="text-[10px] uppercase tracking-[0.12em] text-muted">
                          AI score
                        </dt>
                        <dd className="mt-1 font-mono text-lg text-lime-accent">
                          {item.score.toFixed(0)}
                        </dd>
                      </div>
                    </dl>

                    <div className="mt-4 space-y-1.5 text-xs text-muted">
                      <p className="flex items-center gap-1.5">
                        <MapPin size={12} className="text-lime-accent" />
                        {item.food_bank} · {item.distance_km.toFixed(1)} km away
                      </p>
                      <p className="flex items-center gap-1.5">
                        <CheckCircle2 size={12} className="text-violet" />
                        Expires {formatDate(item.expiry_date)} · {item.urgency} urgency
                      </p>
                    </div>

                    {item.pickup_summary && (
                      <p className="mt-4 rounded-lg border border-hairline bg-night/70 p-3 text-[11px] leading-relaxed text-muted">
                        {item.pickup_summary}
                      </p>
                    )}
                  </div>

                  <div className="flex gap-2 border-t border-hairline bg-night/40 p-4">
                    <Button
                      className="flex-1"
                      disabled={actions.approve.isPending}
                      onClick={() => approve(item.inventory_id, item.food_bank)}
                      size="sm"
                      variant="secondary"
                    >
                      Review
                    </Button>
                    <Button
                      className="flex-1"
                      disabled={actions.send.isPending}
                      onClick={() => send(item.inventory_id, item.quantity, item.food_bank)}
                      size="sm"
                    >
                      <Send size={13} /> Send
                    </Button>
                  </div>
                </Card>
              );
            })}
          </div>
        ) : (
          <EmptyState
            action={
              <Link className="btn btn-secondary" to="/inventory">
                Manage inventory <ArrowRight size={14} />
              </Link>
            }
            icon={<Sparkles size={22} />}
            message="No pending suggestions. The agent creates one automatically whenever a batch enters the expiry window."
          />
        )}
      </QueryState>
    </div>
  );
}
