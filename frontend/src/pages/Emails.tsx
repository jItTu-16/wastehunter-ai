import { useState } from "react";
import { Link, useParams } from "react-router-dom";
import {
  ArrowLeft,
  ArrowRightLeft,
  Inbox,
  Mail,
  MailPlus,
  Reply,
  Send,
  ShieldCheck,
} from "lucide-react";

import {
  Badge,
  Button,
  Card,
  Field,
  Input,
  PageHeader,
} from "../components/common/ui";
import { EmptyState } from "../components/common/states";
import { useToast } from "../contexts/ToastContext";
import { useEmail, useEmailActions, useEmails } from "../hooks/queries";
import type { EmailDto } from "../types/api";
import {
  QueryState,
  formatLocalTime,
  relativeTime,
  statusKind,
  statusLabel,
} from "./shared";

const filters = ["ALL", "OUTGOING", "INCOMING"] as const;
type Filter = (typeof filters)[number];

export function EmailLogsPage() {
  const emails = useEmails();
  const [filter, setFilter] = useState<Filter>("ALL");
  const visible = (emails.data ?? []).filter(
    (email) => filter === "ALL" || email.direction === filter,
  );
  const awaiting = (emails.data ?? []).filter((email) => email.status === "AWAITING_REPLY").length;

  return (
    <div className="space-y-8">
      <PageHeader
        eyebrow="Simulated inbox"
        title="Every offer, every reply."
        subtitle="Outgoing donation offers and simulated NGO replies share one thread. No SMTP, no third-party mail provider."
        actions={
          <Badge kind="warning">
            <ShieldCheck size={12} /> {awaiting} awaiting reply
          </Badge>
        }
      />

      <div className="flex flex-wrap gap-2">
        {filters.map((option) => (
          <button
            className={`rounded-xs border px-3 py-1.5 text-[11px] font-semibold uppercase tracking-[0.1em] transition ${
              filter === option
                ? "border-lime-accent bg-lime-accent text-ink-deep"
                : "border-hairline bg-night text-muted hover:text-white"
            }`}
            key={option}
            onClick={() => setFilter(option)}
            type="button"
          >
            {option === "ALL" ? "All messages" : option === "OUTGOING" ? "Outgoing" : "Incoming"}
          </button>
        ))}
      </div>

      <QueryState loading={emails.isLoading} error={emails.error}>
        {visible.length ? (
          <div className="space-y-3">
            {visible.map((email) => (
              <Link className="block" key={email.id} to={`/emails/${email.id}`}>
                <Card className="group p-5 transition hover:border-violet-mid hover:bg-white/[0.03]">
                  <div className="flex items-start gap-4">
                    <span
                      className={`mt-0.5 grid h-9 w-9 shrink-0 place-items-center rounded-lg border ${
                        email.direction === "OUTGOING"
                          ? "border-violet/40 bg-violet-deep/40 text-lime-accent"
                          : "border-lime-accent/30 bg-lime-accent/10 text-lime-accent"
                      }`}
                    >
                      {email.direction === "OUTGOING" ? <Send size={16} /> : <Inbox size={16} />}
                    </span>
                    <div className="min-w-0 flex-1">
                      <div className="flex flex-wrap items-start justify-between gap-2">
                        <p className="min-w-0 truncate font-medium text-white">{email.subject}</p>
                        <Badge kind={statusKind(email.status)}>{statusLabel(email.status)}</Badge>
                      </div>
                      <p className="mt-1.5 truncate text-sm text-muted">
                        {email.direction === "OUTGOING" ? "To" : "From"}:{" "}
                        {email.direction === "OUTGOING"
                          ? email.recipient_name
                          : email.sender_name}{" "}
                        <span className="text-muted/60">
                          · {email.direction === "OUTGOING" ? email.recipient_email : email.sender_email}
                        </span>
                      </p>
                      <p className="mt-1 text-xs text-muted/70">
                        {relativeTime(email.generated_at)}
                      </p>
                    </div>
                    <ArrowRightLeft
                      className="mt-2 shrink-0 text-muted/40 transition group-hover:text-lime-accent"
                      size={16}
                    />
                  </div>
                </Card>
              </Link>
            ))}
          </div>
        ) : (
          <EmptyState
            action={
              <Link className="btn btn-secondary" to="/">
                Generate an offer
              </Link>
            }
            icon={<Mail size={22} />}
            message={
              filter === "ALL"
                ? "No generated emails yet. Approve a suggestion from the dashboard to create the first donation offer."
                : `No ${filter.toLowerCase()} messages yet.`
            }
          />
        )}
      </QueryState>
    </div>
  );
}

function ThreadMessage({ email }: { email: EmailDto }) {
  return (
    <article className="rounded-xl border border-hairline bg-ink-deep">
      <header className="flex flex-wrap items-center justify-between gap-2 border-b border-hairline px-5 py-3">
        <div className="flex items-center gap-2">
          <Badge kind={email.direction === "OUTGOING" ? "violet" : "success"}>
            {email.direction === "OUTGOING" ? <Send size={11} /> : <Inbox size={11} />}
            {email.direction}
          </Badge>
          <p className="text-sm text-white">
            {email.direction === "OUTGOING" ? email.sender_name : email.sender_name}
          </p>
        </div>
        <p className="text-xs text-muted">{formatLocalTime(email.generated_at ?? new Date().toISOString())}</p>
      </header>
      <div className="bg-white p-5">
        <div className="email-body" dangerouslySetInnerHTML={{ __html: email.body }} />
      </div>
    </article>
  );
}

export function EmailDetailPage() {
  const { id = "" } = useParams();
  const emailId = Number(id);
  const emailQuery = useEmail(emailId);
  const actions = useEmailActions();
  const { showToast } = useToast();
  const [quantities, setQuantities] = useState<Record<number, number>>({});
  const email = emailQuery.data;

  const canReply =
    email?.direction === "OUTGOING" &&
    email.recipient_type === "FOOD_BANK" &&
    email.status === "AWAITING_REPLY";
  const hasRequestedItem = !!email?.items.some((item) => (quantities[item.inventory_id] ?? 0) > 0);

  const sendReply = () => {
    if (!email || !hasRequestedItem) {
      showToast("Select a quantity greater than zero for at least one item.", "warning");
      return;
    }
    actions.simulateReply.mutate(
      {
        id: email.id,
        data: {
          items: email.items.map((item) => ({
            inventory_id: item.inventory_id,
            requested_quantity: quantities[item.inventory_id] ?? 0,
          })),
        },
      },
      {
        onSuccess: () => {
          setQuantities({});
          showToast("Simulated NGO reply received. Allocation confirmed.", "success");
        },
        onError: () => showToast("Unable to create the simulated reply.", "error"),
      },
    );
  };

  return (
    <div className="space-y-6">
      <Link className="inline-flex items-center gap-1.5 text-sm text-muted hover:text-white" to="/emails">
        <ArrowLeft size={14} /> Back to email logs
      </Link>

      <QueryState loading={emailQuery.isLoading} error={emailQuery.error}>
        {email && (
          <>
            <PageHeader
              eyebrow={
                email.direction === "OUTGOING"
                  ? `To ${email.recipient_name}`
                  : `From ${email.sender_name}`
              }
              title={email.subject}
              actions={<Badge kind={statusKind(email.status)}>{statusLabel(email.status)}</Badge>}
            />

            <Card className="grid gap-4 p-5 text-sm sm:grid-cols-2 lg:grid-cols-4">
              <div>
                <p className="text-[10px] uppercase tracking-[0.12em] text-muted">Sender</p>
                <p className="mt-1 text-white">{email.sender_name}</p>
                <p className="text-xs text-muted">{email.sender_email}</p>
              </div>
              <div>
                <p className="text-[10px] uppercase tracking-[0.12em] text-muted">Recipient</p>
                <p className="mt-1 text-white">{email.recipient_name}</p>
                <p className="text-xs text-muted">{email.recipient_email}</p>
              </div>
              <div>
                <p className="text-[10px] uppercase tracking-[0.12em] text-muted">Generated</p>
                <p className="mt-1 text-white">
                  {email.generated_at ? formatLocalTime(email.generated_at) : "Just now"}
                </p>
              </div>
              <div>
                <p className="text-[10px] uppercase tracking-[0.12em] text-muted">Thread</p>
                <p className="mt-1 font-mono text-xs text-white">
                  {email.thread_id?.slice(0, 8) ?? "—"}
                </p>
              </div>
            </Card>

            <div className="space-y-4">
              {(email.thread.length ? email.thread : [email]).map((message) => (
                <ThreadMessage email={message} key={message.id} />
              ))}
            </div>

            {canReply && (
              <Card className="overflow-hidden">
                <div className="flex items-center gap-2 border-b border-hairline bg-violet-deep/25 px-5 py-3.5">
                  <Reply size={15} className="text-lime-accent" />
                  <p className="text-sm font-semibold text-white">Simulate the NGO reply</p>
                </div>
                <div className="space-y-4 p-5">
                  <p className="text-sm leading-relaxed text-muted">
                    Enter how many units the NGO requests. The agent validates each amount against
                    the offer, allocates stock first-come-first-served and confirms by email.
                  </p>
                  <div className="grid gap-3 sm:grid-cols-2">
                    {email.items.map((item) => (
                      <div
                        className="rounded-lg border border-hairline bg-night/60 p-3"
                        key={item.inventory_id}
                      >
                        <p className="text-sm font-medium text-white">{item.item_name}</p>
                        <p className="mt-0.5 text-xs text-muted">
                          {item.available_quantity} units offered
                        </p>
                        <div className="mt-2">
                          <Field label="Requested quantity">
                            <Input
                              max={item.available_quantity}
                              min={0}
                              onChange={(event) =>
                                setQuantities((current) => ({
                                  ...current,
                                  [item.inventory_id]: Number(event.target.value) || 0,
                                }))
                              }
                              type="number"
                              value={quantities[item.inventory_id] ?? 0}
                            />
                          </Field>
                        </div>
                      </div>
                    ))}
                  </div>
                  <div className="flex justify-end">
                    <Button
                      disabled={!hasRequestedItem || actions.simulateReply.isPending}
                      onClick={sendReply}
                    >
                      <MailPlus size={15} />
                      {actions.simulateReply.isPending ? "Sending…" : "Send simulated reply"}
                    </Button>
                  </div>
                </div>
              </Card>
            )}

            {email.status !== "AWAITING_REPLY" && email.direction === "OUTGOING" && (
              <Card className="flex items-start gap-3 p-4">
                <ShieldCheck className="mt-0.5 shrink-0 text-lime-accent" size={16} />
                <p className="text-xs leading-relaxed text-muted">
                  This message is part of an inbox thread. Replies and allocations are tracked on
                  the related discussion.
                </p>
              </Card>
            )}
          </>
        )}
      </QueryState>
    </div>
  );
}
