import { useState } from "react";
import { Link } from "react-router-dom";
import {
  ArrowRight,
  Building2,
  CheckCircle2,
  Mail,
  Package,
  Pencil,
  Sparkles,
} from "lucide-react";
import { useForm } from "react-hook-form";

import {
  Badge,
  Button,
  Card,
  Field,
  Input,
  PageHeader,
  SectionTitle,
  StatCard,
} from "../components/common/ui";
import { EmptyState } from "../components/common/states";
import { Modal } from "../components/common/Modal";
import { useToast } from "../contexts/ToastContext";
import { useAuth } from "../contexts/AuthContext";
import {
  useDashboard,
  useDonationActions,
  useDonationSuggestions,
  useNGOs,
} from "../hooks/queries";
import type { RecommendationDto } from "../types/api";
import { QueryState, expiryState, formatDate, todayLabel } from "./shared";

function DonationQuantityModal({
  item,
  onClose,
  onSave,
}: {
  item: RecommendationDto;
  onClose: () => void;
  onSave: (quantity: number) => void;
}) {
  const {
    register,
    handleSubmit,
    formState: { errors },
  } = useForm<{ quantity: number }>({ defaultValues: { quantity: item.quantity } });

  return (
    <Modal
      description={`Choose how many ${item.item_name} units to offer. Maximum: ${item.quantity}.`}
      onClose={onClose}
      title="Edit donation quantity"
    >
      <form className="space-y-5 p-6" onSubmit={handleSubmit(({ quantity }) => onSave(quantity))}>
        <Field label="Donation quantity" error={errors.quantity?.message}>
          <Input
            max={item.quantity}
            min={1}
            type="number"
            {...register("quantity", {
              valueAsNumber: true,
              validate: (value) =>
                (Number.isInteger(value) && value > 0 && value <= item.quantity) ||
                `Enter a whole number from 1 to ${item.quantity}`,
            })}
          />
        </Field>
        <div className="flex justify-end gap-3">
          <Button onClick={onClose} variant="secondary">
            Cancel
          </Button>
          <Button type="submit">Save quantity</Button>
        </div>
      </form>
    </Modal>
  );
}

const statMeta: Record<string, { label: string; accent: "lime" | "pink" | "violet" | "none"; hint: string }> = {
  inventory_count: { label: "Active batches", accent: "violet", hint: "visible in inventory" },
  near_expiry_count: { label: "Expiring in 3 days", accent: "pink", hint: "needs a decision" },
  recommendation_count: { label: "AI suggestions", accent: "lime", hint: "pending review" },
  emails_sent: { label: "Emails generated", accent: "violet", hint: "simulated inbox" },
  units_at_risk: { label: "Units at risk", accent: "pink", hint: "near expiry" },
};

export default function DashboardPage() {
  const dashboard = useDashboard();
  const suggestions = useDonationSuggestions();
  const ngos = useNGOs();
  const actions = useDonationActions();
  const { showToast } = useToast();
  const { user } = useAuth();

  const [selectedInventory, setSelectedInventory] = useState<number[]>([]);
  const [selectedNgos, setSelectedNgos] = useState<number[]>([]);
  const [donationQuantities, setDonationQuantities] = useState<Record<number, number>>({});
  const [editingDonation, setEditingDonation] = useState<RecommendationDto | null>(null);

  const greeting =
    new Date().getHours() < 12
      ? "Good morning"
      : new Date().getHours() < 17
        ? "Good afternoon"
        : "Good evening";

  const toggle = (id: number, selected: number[], setSelected: (ids: number[]) => void) =>
    setSelected(selected.includes(id) ? selected.filter((value) => value !== id) : [...selected, id]);

  const toggleItem = (item: RecommendationDto) => {
    toggle(item.inventory_id, selectedInventory, setSelectedInventory);
    setDonationQuantities((current) =>
      current[item.inventory_id] ? current : { ...current, [item.inventory_id]: item.quantity },
    );
  };

  const sendMail = () => {
    actions.send.mutate(
      {
        inventory_ids: selectedInventory,
        food_bank_ids: selectedNgos,
        donation_quantities: Object.fromEntries(
          selectedInventory.map((id) => [id, donationQuantities[id]]),
        ),
      },
      {
        onSuccess: () => {
          setSelectedInventory([]);
          setSelectedNgos([]);
          setDonationQuantities({});
          showToast("Donation emails generated in the simulated inbox.", "success");
        },
        onError: () => showToast("Unable to generate donation emails.", "error"),
      },
    );
  };

  const ready = selectedInventory.length > 0 && selectedNgos.length > 0;

  return (
    <div className="space-y-10">
      <PageHeader
        eyebrow={todayLabel()}
        title={
          <>
            {greeting}
            {user?.ownerName ? `, ${user.ownerName.split(" ")[0]}` : ""}.
          </>
        }
        subtitle="Here is the surplus that needs a decision today. Approve a batch, pick an NGO, and the agent drafts the rest."
        actions={
          <>
            <Link className="btn btn-secondary" to="/suggestions">
              <Sparkles size={15} /> Review suggestions
            </Link>
            <Link className="btn btn-primary" to="/inventory">
              <Package size={15} /> Manage stock
            </Link>
          </>
        }
      />

      <QueryState loading={dashboard.isLoading} error={dashboard.error} rows={1}>
        <div className="grid grid-cols-2 gap-4 lg:grid-cols-5">
          {Object.entries(dashboard.data ?? {}).map(([key, value], index, all) => {
            const meta = statMeta[key] ?? {
              label: key.replace(/_/g, " "),
              accent: "none" as const,
              hint: "",
            };
            const isLoneLastCard = all.length % 2 === 1 && index === all.length - 1;
            return (
              <StatCard
                accent={meta.accent}
                className={isLoneLastCard ? "col-span-2 lg:col-span-1" : undefined}
                hint={meta.hint}
                key={key}
                label={meta.label}
                value={value}
              />
            );
          })}
        </div>
      </QueryState>

      {(dashboard.data?.near_expiry_count ?? 0) > 0 && (
        <Card className="flex flex-col gap-4 border-violet/50 bg-violet-deep/30 p-5 sm:flex-row sm:items-center sm:justify-between">
          <div className="flex items-start gap-3">
            <Sparkles className="mt-0.5 text-lime-accent" size={18} />
            <div>
              <p className="text-sm font-semibold text-white">
                {dashboard.data?.near_expiry_count} batch
                {dashboard.data?.near_expiry_count === 1 ? "" : "es"} entered the expiry window.
              </p>
              <p className="mt-0.5 text-sm text-white/75">
                The agent has already matched each one to a nearby NGO and drafted an offer.
              </p>
            </div>
          </div>
          <Link className="btn btn-primary shrink-0" to="/suggestions">
            Open suggestions <ArrowRight size={14} />
          </Link>
        </Card>
      )}

      <div className="grid gap-8 lg:grid-cols-[1.15fr_0.85fr]">
        <section>
          <SectionTitle
            description="Select one or more batches to include in this donation."
            icon={<Sparkles className="text-lime-accent" size={16} />}
            title="Near-expiry batches"
          />
          <QueryState loading={suggestions.isLoading} error={suggestions.error}>
            {suggestions.data?.length ? (
              <div className="space-y-3">
                {suggestions.data.map((item) => {
                  const expiry = expiryState(item.expiry_date);
                  const checked = selectedInventory.includes(item.inventory_id);
                  return (
                    <label
                      className={`flex cursor-pointer items-start gap-4 rounded-xl border p-4 transition ${
                        checked
                          ? "border-lime-accent/50 bg-lime-accent/5"
                          : "border-hairline bg-ink-deep hover:border-violet-mid"
                      }`}
                      key={item.id}
                    >
                      <input
                        aria-label={`Select ${item.item_name}`}
                        checked={checked}
                        className="mt-1 h-4 w-4 shrink-0 accent-lime-accent"
                        onChange={() => toggleItem(item)}
                        type="checkbox"
                      />
                      <div className="min-w-0 flex-1">
                        <div className="flex flex-wrap items-center gap-2">
                          <b className="text-sm font-semibold text-white">{item.item_name}</b>
                          <Badge kind={expiry.kind}>{expiry.label}</Badge>
                          <Badge kind="violet">{item.urgency}</Badge>
                        </div>
                        <p className="mt-2 text-xs text-muted">
                          Offering{" "}
                          <span className="font-mono text-white">
                            {donationQuantities[item.inventory_id] ?? item.quantity}
                          </span>{" "}
                          of {item.quantity} units · expires {formatDate(item.expiry_date)}
                        </p>
                        <p className="mt-1.5 flex items-center gap-1.5 text-xs text-muted">
                          <Building2 size={12} />
                          {item.food_bank} · {item.distance_km.toFixed(1)} km · score{" "}
                          {item.score.toFixed(0)}
                        </p>
                      </div>
                      <Button
                        aria-label={`Edit quantity for ${item.item_name}`}
                        className="shrink-0"
                        onClick={(event) => {
                          event.preventDefault();
                          setEditingDonation(item);
                        }}
                        size="sm"
                        variant="secondary"
                      >
                        <Pencil size={13} /> Edit
                      </Button>
                    </label>
                  );
                })}
              </div>
            ) : (
              <EmptyState
                action={
                  <Link className="btn btn-secondary" to="/inventory">
                    Add inventory
                  </Link>
                }
                icon={<CheckCircle2 size={22} />}
                message="Nothing is close to expiry right now. Newly added stock within the expiry window will appear here automatically."
              />
            )}
          </QueryState>
        </section>

        <section>
          <SectionTitle
            description="Select the NGOs that should receive the offer."
            icon={<Building2 className="text-lime-accent" size={16} />}
            title="NGO recipients"
          />
          <QueryState loading={ngos.isLoading} error={ngos.error}>
            {ngos.data?.length ? (
              <Card className="divide-y divide-hairline">
                {ngos.data.map((ngo) => {
                  const checked = selectedNgos.includes(ngo.id);
                  return (
                    <label
                      className={`flex cursor-pointer items-center gap-3 p-4 transition ${
                        checked ? "bg-violet/10" : "hover:bg-white/5"
                      }`}
                      key={ngo.id}
                    >
                      <input
                        aria-label={`Select ${ngo.name}`}
                        checked={checked}
                        className="h-4 w-4 shrink-0 accent-lime-accent"
                        onChange={() => toggle(ngo.id, selectedNgos, setSelectedNgos)}
                        type="checkbox"
                      />
                      <span className="min-w-0 flex-1">
                        <b className="block truncate text-sm font-medium text-white">{ngo.name}</b>
                        <small className="block truncate text-xs text-muted">{ngo.email}</small>
                      </span>
                      <Badge>{ngo.capacity} cap</Badge>
                    </label>
                  );
                })}
              </Card>
            ) : (
              <EmptyState
                icon={<Building2 size={22} />}
                message="No NGO partners found. Restart the API to reseed the directory."
              />
            )}
          </QueryState>

          <Card className="mt-4 p-4">
            <p className="text-[11px] font-semibold uppercase tracking-[0.14em] text-muted">
              Human approval gate
            </p>
            <p className="mt-1.5 text-xs leading-relaxed text-muted">
              Emails are only generated after you select batches, choose recipients and press the
              send button. The reply inbox is simulated — nothing leaves the app.
            </p>
          </Card>
        </section>
      </div>

      <div className="flex flex-col gap-4 rounded-xl border border-hairline bg-ink-deep p-5 sm:flex-row sm:items-center sm:justify-between">
        <div>
          <p className="text-sm font-medium text-white">
            {selectedInventory.length} batch
            {selectedInventory.length === 1 ? "" : "es"} · {selectedNgos.length} NGO
            {selectedNgos.length === 1 ? "" : "s"} selected
          </p>
          <p className="mt-0.5 text-xs text-muted">
            {ready
              ? "Ready to draft the donation offer."
              : "Select at least one batch and one NGO to continue."}
          </p>
        </div>
        <Button disabled={!ready || actions.send.isPending} onClick={sendMail}>
          <Mail size={15} />
          {actions.send.isPending ? "Generating…" : "Generate emails"}
        </Button>
      </div>

      {editingDonation && (
        <DonationQuantityModal
          item={editingDonation}
          onClose={() => setEditingDonation(null)}
          onSave={(quantity) => {
            setDonationQuantities((current) => ({
              ...current,
              [editingDonation.inventory_id]: quantity,
            }));
            setEditingDonation(null);
          }}
        />
      )}
    </div>
  );
}
