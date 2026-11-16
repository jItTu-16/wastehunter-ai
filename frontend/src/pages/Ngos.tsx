import { useState } from "react";
import { Building2, Mail, MapPin, Pencil } from "lucide-react";
import { useForm } from "react-hook-form";

import { Badge, Button, Card, Field, Input, PageHeader } from "../components/common/ui";
import { EmptyState } from "../components/common/states";
import { Modal } from "../components/common/Modal";
import { useToast } from "../contexts/ToastContext";
import { useNGOActions, useNGOs } from "../hooks/queries";
import type { FoodBankDto } from "../types/api";
import { QueryState } from "./shared";

function NgoEmailModal({ ngo, onClose }: { ngo: FoodBankDto; onClose: () => void }) {
  const actions = useNGOActions();
  const { showToast } = useToast();
  const {
    register,
    handleSubmit,
    formState: { errors },
  } = useForm<{ email: string }>({ defaultValues: { email: ngo.email } });

  const submit = ({ email }: { email: string }) =>
    actions.updateEmail.mutate(
      { id: ngo.id, email },
      {
        onSuccess: () => {
          showToast("NGO email updated.", "success");
          onClose();
        },
        onError: () => showToast("Unable to update NGO email.", "error"),
      },
    );

  return (
    <Modal
      description={`Update the contact address used for donation offers to ${ngo.name}.`}
      onClose={onClose}
      title="Edit NGO contact"
    >
      <form className="space-y-5 p-6" onSubmit={handleSubmit(submit)}>
        <Field label="Email" error={errors.email?.message}>
          <Input
            type="email"
            {...register("email", {
              required: "Email is required",
              pattern: { value: /^\S+@\S+\.\S+$/, message: "Enter a valid email" },
            })}
          />
        </Field>
        <div className="flex justify-end gap-3">
          <Button onClick={onClose} variant="secondary">
            Cancel
          </Button>
          <Button disabled={actions.updateEmail.isPending} type="submit">
            {actions.updateEmail.isPending ? "Saving…" : "Save email"}
          </Button>
        </div>
      </form>
    </Modal>
  );
}

export default function NgosPage() {
  const ngos = useNGOs();
  const [editing, setEditing] = useState<FoodBankDto | null>(null);
  const maxCapacity = Math.max(1, ...(ngos.data ?? []).map((ngo) => ngo.capacity));

  return (
    <div className="space-y-8">
      <PageHeader
        eyebrow="Partner network"
        title="Local NGOs, one click away."
        subtitle="The agent ranks these partners by distance for every batch. Keep contact details current so offers reach the right inbox."
      />

      <QueryState loading={ngos.isLoading} error={ngos.error}>
        {ngos.data?.length ? (
          <div className="grid gap-5 sm:grid-cols-2 xl:grid-cols-3">
            {ngos.data.map((ngo) => (
              <Card className="flex flex-col p-5" key={ngo.id}>
                <div className="flex items-start justify-between gap-3">
                  <span className="grid h-10 w-10 place-items-center rounded-xl border border-hairline bg-violet-deep/40 text-lime-accent">
                    <Building2 size={18} />
                  </span>
                  <Badge>{ngo.capacity} cap</Badge>
                </div>
                <h2 className="mt-4 font-display text-lg font-semibold leading-snug text-white">
                  {ngo.name}
                </h2>
                <p className="mt-2 flex items-center gap-1.5 text-xs text-muted">
                  <Mail size={12} className="shrink-0" />
                  <span className="truncate">{ngo.email}</span>
                </p>
                <p className="mt-1 flex items-center gap-1.5 font-mono text-[11px] text-muted/70">
                  <MapPin size={12} className="shrink-0" />
                  {ngo.latitude.toFixed(4)}, {ngo.longitude.toFixed(4)}
                </p>

                <div className="mt-auto pt-5">
                  <div className="h-1.5 overflow-hidden rounded-full bg-white/10">
                    <div
                      className="h-full rounded-full bg-violet"
                      style={{ width: `${(ngo.capacity / maxCapacity) * 100}%` }}
                    />
                  </div>
                  <div className="mt-2 flex items-center justify-between">
                    <span className="text-[10px] uppercase tracking-[0.1em] text-muted">
                      Relative capacity
                    </span>
                    <Button onClick={() => setEditing(ngo)} size="sm" variant="ghost">
                      <Pencil size={12} /> Edit email
                    </Button>
                  </div>
                </div>
              </Card>
            ))}
          </div>
        ) : (
          <EmptyState
            icon={<Building2 size={22} />}
            message="No NGO partners found. Restart the API to reseed the directory."
          />
        )}
      </QueryState>

      {editing && <NgoEmailModal ngo={editing} onClose={() => setEditing(null)} />}
    </div>
  );
}
