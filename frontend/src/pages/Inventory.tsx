import { useMemo, useState } from "react";
import { useSearchParams } from "react-router-dom";
import { AlertTriangle, Package, Pencil, Plus, Search, Trash2 } from "lucide-react";
import { useForm } from "react-hook-form";
import { z } from "zod";

import {
  Badge,
  Button,
  Card,
  Field,
  Input,
  PageHeader,
  StatCard,
} from "../components/common/ui";
import { EmptyState } from "../components/common/states";
import { Modal } from "../components/common/Modal";
import { useToast } from "../contexts/ToastContext";
import { useInventory, useInventoryActions } from "../hooks/queries";
import type { InventoryDto, InventoryInput } from "../types/api";
import { QueryState, daysLeft, expiryState, formatDate } from "./shared";

const inventorySchema = z.object({
  item_name: z.string().trim().min(1, "Item name is required"),
  quantity: z.coerce.number().int().positive("Quantity must be greater than 0"),
  expiry_date: z.string().min(1, "Expiry date is required"),
});
type InventoryForm = z.infer<typeof inventorySchema>;

function InventoryFormModal({
  item,
  onClose,
}: {
  item?: InventoryDto;
  onClose: () => void;
}) {
  const actions = useInventoryActions();
  const { showToast } = useToast();
  const {
    register,
    handleSubmit,
    formState: { errors },
  } = useForm<InventoryForm>({
    defaultValues: item
      ? { item_name: item.item_name, quantity: item.quantity, expiry_date: item.expiry_date }
      : { item_name: "", quantity: 1, expiry_date: "" },
  });

  const submit = (values: InventoryForm) => {
    const parsed = inventorySchema.safeParse(values);
    if (!parsed.success) {
      showToast(parsed.error.issues[0]?.message ?? "Check the form fields.", "warning");
      return;
    }
    const data: InventoryInput = parsed.data;
    const options = {
      onSuccess: () => {
        showToast(item ? "Inventory batch updated." : "Inventory batch added.", "success");
        onClose();
      },
      onError: () => showToast("Unable to save this inventory batch.", "error"),
    };
    if (item) actions.update.mutate({ id: item.id, data }, options);
    else actions.create.mutate(data, options);
  };

  return (
    <Modal
      description={
        item
          ? "Adjust the batch details. Saving re-runs the expiry pipeline."
          : "Location comes from your store profile, so nearby NGO matching keeps working."
      }
      onClose={onClose}
      title={item ? "Edit inventory batch" : "Add inventory batch"}
    >
      <form className="space-y-4 p-6" onSubmit={handleSubmit(submit)}>
        <Field label="Item name" error={errors.item_name?.message}>
          <Input placeholder="Whole Wheat Bread" {...register("item_name")} />
        </Field>
        <div className="grid grid-cols-2 gap-4">
          <Field label="Quantity" error={errors.quantity?.message}>
            <Input min={1} type="number" {...register("quantity")} />
          </Field>
          <Field label="Expiry date" error={errors.expiry_date?.message}>
            <Input type="date" {...register("expiry_date")} />
          </Field>
        </div>
        <div className="flex justify-end gap-3 pt-1">
          <Button onClick={onClose} variant="secondary">
            Cancel
          </Button>
          <Button disabled={actions.create.isPending || actions.update.isPending} type="submit">
            {item ? "Save changes" : "Add batch"}
          </Button>
        </div>
      </form>
    </Modal>
  );
}

export default function InventoryPage() {
  const [params, setParams] = useSearchParams();
  const search = params.get("search") ?? "";
  const inventory = useInventory(search);
  const actions = useInventoryActions();
  const { showToast } = useToast();
  const [formItem, setFormItem] = useState<InventoryDto | null | undefined>(undefined);
  const [deleting, setDeleting] = useState<InventoryDto | null>(null);

  const summary = useMemo(() => {
    const items = inventory.data ?? [];
    return {
      batches: items.length,
      units: items.reduce((sum, item) => sum + item.quantity, 0),
      soon: items.filter((item) => daysLeft(item.expiry_date) <= 3).length,
    };
  }, [inventory.data]);

  const updateSearch = (value: string) => {
    const next = new URLSearchParams(params);
    if (value) next.set("search", value);
    else next.delete("search");
    setParams(next, { replace: true });
  };

  return (
    <div className="space-y-8">
      <PageHeader
        eyebrow="Inventory"
        title={
          <>
            Every batch, one expiry clock.
          </>
        }
        subtitle="Add surplus stock, keep quantities accurate, and let the agent watch the expiry window for you."
        actions={
          <Button onClick={() => setFormItem(null)}>
            <Plus size={15} /> Add batch
          </Button>
        }
      />

      <div className="grid grid-cols-1 gap-4 sm:grid-cols-3">
        <StatCard accent="violet" hint="matching your search" label="Batches" value={summary.batches} />
        <StatCard accent="lime" hint="units on hand" label="Total units" value={summary.units} />
        <StatCard
          accent="pink"
          hint="within the expiry window"
          label="Expiring soon"
          value={summary.soon}
        />
      </div>

      <Card>
        <div className="flex flex-col gap-3 border-b border-hairline p-4 sm:flex-row sm:items-center sm:justify-between">
          <label className="flex w-full max-w-sm items-center gap-2 rounded-lg border border-hairline bg-night px-3 py-2 focus-within:border-lime-accent/60">
            <Search size={15} className="text-muted" />
            <input
              aria-label="Search inventory"
              className="w-full bg-transparent text-sm text-white outline-none placeholder:text-muted/70"
              onChange={(event) => updateSearch(event.target.value)}
              placeholder="Search by item name…"
              value={search}
            />
          </label>
          <p className="text-xs text-muted">
            Sorted by nearest expiry. Exhausted batches are removed automatically.
          </p>
        </div>

        <QueryState loading={inventory.isLoading} error={inventory.error} rows={4}>
          {inventory.data?.length ? (
            <>
              <div className="hidden overflow-x-auto md:block">
                <table className="w-full text-left text-sm">
                  <thead>
                    <tr className="border-b border-hairline text-[11px] uppercase tracking-[0.12em] text-muted">
                      <th className="px-5 py-3.5 font-semibold">Item</th>
                      <th className="px-5 py-3.5 font-semibold">Quantity</th>
                      <th className="px-5 py-3.5 font-semibold">Expiry</th>
                      <th className="px-5 py-3.5 font-semibold">Status</th>
                      <th className="px-5 py-3.5 text-right font-semibold">Actions</th>
                    </tr>
                  </thead>
                  <tbody>
                    {inventory.data.map((item) => {
                      const expiry = expiryState(item.expiry_date);
                      return (
                        <tr className="border-b border-hairline/60 last:border-0" key={item.id}>
                          <td className="px-5 py-4">
                            <span className="flex items-center gap-2 font-medium text-white">
                              <Package size={14} className="text-muted" />
                              {item.item_name}
                            </span>
                          </td>
                          <td className="px-5 py-4 font-mono text-white">{item.quantity}</td>
                          <td className="px-5 py-4 text-muted">
                            {formatDate(item.expiry_date)}
                            <span className="mt-0.5 block text-xs text-muted/70">
                              {expiry.label}
                            </span>
                          </td>
                          <td className="px-5 py-4">
                            <Badge kind={expiry.kind}>
                              {expiry.days <= 3 ? <AlertTriangle size={11} /> : null}
                              {expiry.days < 0
                                ? "expired"
                                : expiry.days <= 3
                                  ? "action needed"
                                  : "healthy"}
                            </Badge>
                          </td>
                          <td className="px-5 py-4">
                            <div className="flex justify-end gap-1">
                              <Button
                                aria-label={`Edit ${item.item_name}`}
                                onClick={() => setFormItem(item)}
                                size="sm"
                                variant="ghost"
                              >
                                <Pencil size={14} />
                              </Button>
                              <Button
                                aria-label={`Delete ${item.item_name}`}
                                onClick={() => setDeleting(item)}
                                size="sm"
                                variant="ghost"
                              >
                                <Trash2 size={14} />
                              </Button>
                            </div>
                          </td>
                        </tr>
                      );
                    })}
                  </tbody>
                </table>
              </div>

              <div className="divide-y divide-hairline md:hidden">
                {inventory.data.map((item) => {
                  const expiry = expiryState(item.expiry_date);
                  return (
                    <div className="p-4" key={item.id}>
                      <div className="flex items-start justify-between gap-3">
                        <div>
                          <p className="font-medium text-white">{item.item_name}</p>
                          <p className="mt-1 text-xs text-muted">
                            {item.quantity} units · expires {formatDate(item.expiry_date)}
                          </p>
                        </div>
                        <Badge kind={expiry.kind}>{expiry.label}</Badge>
                      </div>
                      <div className="mt-3 flex gap-2">
                        <Button onClick={() => setFormItem(item)} size="sm" variant="secondary">
                          <Pencil size={13} /> Edit
                        </Button>
                        <Button onClick={() => setDeleting(item)} size="sm" variant="danger">
                          <Trash2 size={13} /> Delete
                        </Button>
                      </div>
                    </div>
                  );
                })}
              </div>
            </>
          ) : (
            <div className="p-4">
              <EmptyState
                action={
                  <Button onClick={() => setFormItem(null)}>
                    <Plus size={14} /> Add your first batch
                  </Button>
                }
                icon={<Package size={22} />}
                message={
                  search
                    ? `No batches match “${search}”. Try a different search.`
                    : "No inventory yet. Add surplus food with its expiry date to start the rescue pipeline."
                }
              />
            </div>
          )}
        </QueryState>
      </Card>

      {formItem !== undefined && (
        <InventoryFormModal item={formItem ?? undefined} onClose={() => setFormItem(undefined)} />
      )}

      {deleting && (
        <Modal
          description="This removes the batch from inventory. Existing allocations stay in history."
          onClose={() => setDeleting(null)}
          title="Delete batch?"
        >
          <div className="space-y-5 p-6">
            <p className="text-sm text-muted">
              <span className="font-medium text-white">{deleting.item_name}</span> ·{" "}
              {deleting.quantity} units · expires {formatDate(deleting.expiry_date)}
            </p>
            <div className="flex justify-end gap-3">
              <Button onClick={() => setDeleting(null)} variant="secondary">
                Cancel
              </Button>
              <Button
                disabled={actions.remove.isPending}
                onClick={() =>
                  actions.remove.mutate(deleting.id, {
                    onSuccess: () => {
                      showToast("Inventory batch deleted.", "success");
                      setDeleting(null);
                    },
                    onError: () => showToast("Unable to delete this batch.", "error"),
                  })
                }
                variant="danger"
              >
                <Trash2 size={14} />
                {actions.remove.isPending ? "Deleting…" : "Delete batch"}
              </Button>
            </div>
          </div>
        </Modal>
      )}
    </div>
  );
}
