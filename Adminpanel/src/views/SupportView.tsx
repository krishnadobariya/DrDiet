"use client";

import { LuxurySelect } from "@/components/LuxurySelect";
import React, { useCallback, useEffect, useMemo, useState } from "react";
import Link from "next/link";
import { ConfirmModal } from "@/components/ConfirmModal";
import { AdminEmptyState } from "@/components/AdminEmptyState";
import { FormModal } from "@/components/FormModal";
import { showAdminToast } from "@/components/AdminToast";
import { createSupabaseBrowserClient } from "@/lib/supabase/client";
import type {
  SupportPageDataDto,
  SupportTicketDto,
  TicketUiStatus,
} from "@/services/support.service";

function statusPillClass(status: TicketUiStatus): string {
  switch (status) {
    case "Open":
      return "bg-[#fef3c7] text-[#b45309]";
    case "Waiting":
      return "bg-[#e0f2fe] text-[#0369a1]";
    case "Resolved":
      return "bg-[#dcfce7] text-[#15803d]";
  }
}

interface SupportViewProps {
  initialData: SupportPageDataDto;
}

export function SupportView({ initialData }: SupportViewProps) {
  const [data, setData] = useState<SupportPageDataDto>(initialData);
  const [activeTab, setActiveTab] = useState<TicketUiStatus>("Open");
  const [search, setSearch] = useState("");
  const [selectedId, setSelectedId] = useState<string | null>(
    () => initialData.tickets[0]?.id ?? null,
  );
  const [composeMode, setComposeMode] = useState<"reply" | "internal">("reply");
  const [composerText, setComposerText] = useState("");
  const [busy, setBusy] = useState(false);

  const [showNewModal, setShowNewModal] = useState(false);
  const [newCustomerId, setNewCustomerId] = useState(initialData.customers[0]?.id ?? "");
  const [newCategory, setNewCategory] = useState("Delivery");
  const [newPriority, setNewPriority] = useState<"normal" | "high" | "low">("normal");
  const [newSubject, setNewSubject] = useState("");
  const [newMessage, setNewMessage] = useState("");

  const [resolveModalOpen, setResolveModalOpen] = useState(false);

  const refreshSupport = useCallback(async () => {
    try {
      const res = await fetch("/api/support", { cache: "no-store" });
      if (!res.ok) return;
      const json = (await res.json()) as SupportPageDataDto;
      setData(json);
    } catch {
      // Ignore transient errors
    }
  }, []);

  useEffect(() => {
    let channel: ReturnType<ReturnType<typeof createSupabaseBrowserClient>["channel"]> | null =
      null;
    try {
      const supabase = createSupabaseBrowserClient();
      const handleRealtime = () => {
        void refreshSupport();
      };
      channel = supabase
        .channel("admin-support-live")
        .on("postgres_changes", { event: "*", schema: "public", table: "support_tickets" }, handleRealtime)
        .on("postgres_changes", { event: "*", schema: "public", table: "support_messages" }, handleRealtime)
        .subscribe();
    } catch {
      // Ignore realtime init errors
    }
    return () => {
      if (channel) {
        try {
          const supabase = createSupabaseBrowserClient();
          void supabase.removeChannel(channel);
        } catch {
          // Ignore cleanup errors
        }
      }
    };
  }, [refreshSupport]);

  const counts = useMemo(
    () => ({
      Open: data.tickets.filter((t) => t.status === "Open").length,
      Waiting: data.tickets.filter((t) => t.status === "Waiting").length,
      Resolved: data.tickets.filter((t) => t.status === "Resolved").length,
    }),
    [data.tickets],
  );

  const filteredTickets = useMemo(() => {
    const q = search.trim().toLowerCase();
    return data.tickets.filter((t) => {
      if (t.status !== activeTab) return false;
      if (
        q &&
        !t.subject.toLowerCase().includes(q) &&
        !t.customerName.toLowerCase().includes(q) &&
        !t.displayCode.toLowerCase().includes(q)
      ) {
        return false;
      }
      return true;
    });
  }, [data.tickets, activeTab, search]);

  const selectedTicket: SupportTicketDto | null = useMemo(() => {
    if (filteredTickets.length === 0) return null;
    return filteredTickets.find((t) => t.id === selectedId) ?? filteredTickets[0] ?? null;
  }, [filteredTickets, selectedId]);

  const postSupportAction = async (
    payload: Record<string, unknown>,
    successTitle: string,
  ) => {
    if (busy) return;
    setBusy(true);
    try {
      const res = await fetch("/api/support", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify(payload),
      });
      const json = (await res.json()) as { error?: string };
      if (!res.ok) throw new Error(json.error ?? "Support action failed");
      showAdminToast(successTitle, "Synced with Supabase.");
      await refreshSupport();
    } catch (err) {
      showAdminToast(err instanceof Error ? err.message : "Action failed", "error");
    } finally {
      setBusy(false);
    }
  };

  const handleSendMessage = async () => {
    if (!selectedTicket || !composerText.trim() || busy) return;
    await postSupportAction(
      {
        action: "send_message",
        ticketId: selectedTicket.id,
        body: composerText.trim(),
        isInternalNote: composeMode === "internal",
      },
      composeMode === "internal" ? "Internal note added" : "Reply sent to customer",
    );
    setComposerText("");
  };

  const handleCreateTicket = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!newCustomerId || !newSubject.trim() || busy) return;
    await postSupportAction(
      {
        action: "create_ticket",
        customerId: newCustomerId,
        category: newCategory,
        priority: newPriority,
        subject: newSubject.trim(),
        initialMessage: newMessage.trim(),
      },
      "Support ticket created",
    );
    setShowNewModal(false);
    setNewSubject("");
    setNewMessage("");
    setActiveTab("Open");
  };

  return (
    <div className="grid w-full grid-cols-1 gap-3.5 lg:grid-cols-[270px_1fr_290px]">
      {/* Left Column: Ticket Queue */}
      <section className="flex flex-col justify-between rounded-[18px] border border-[#ebe0c9] bg-white p-3.5">
        <div className="space-y-2.5">
          <div className="inline-flex w-full rounded-full border border-[#ebe0c9] bg-[#fcfaf6] p-1">
            {(
              [
                { key: "Open", label: `Open ${counts.Open}` },
                { key: "Waiting", label: `Waiting ${counts.Waiting}` },
                { key: "Resolved", label: "Resolved" },
              ] as const
            ).map((tab) => (
              <button
                key={tab.key}
                type="button"
                onClick={() => setActiveTab(tab.key)}
                className={`flex-1 cursor-pointer rounded-full px-2 py-1 text-[11px] font-medium transition ${
                  activeTab === tab.key
                    ? "bg-[#414c3c] text-white"
                    : "text-[#5a6554] hover:text-[#1a1818]"
                }`}
              >
                {tab.label}
              </button>
            ))}
          </div>

          <input
            type="search"
            aria-label="Search tickets"
            value={search}
            onChange={(e) => setSearch(e.target.value)}
            placeholder="Search tickets"
            className="h-8 w-full rounded-xl border border-[#e2ddd0] bg-[#fcfaf6] px-3 text-[12px] text-[#1a1818] focus:border-[#414c3c] focus:bg-white focus:outline-none"
          />

          <div className="space-y-2">
            {filteredTickets.length === 0 ? (
              <AdminEmptyState
                title={`No ${activeTab.toLowerCase()} tickets`}
                description="Tickets matching this status will appear here."
              />
            ) : (
              filteredTickets.map((t) => {
                const isSelected = selectedTicket?.id === t.id;
                return (
                  <button
                    key={t.id}
                    type="button"
                    onClick={() => setSelectedId(t.id)}
                    className={`w-full cursor-pointer rounded-2xl border px-3.5 py-2.5 text-left transition ${
                      isSelected
                        ? "border-[#1a1818] bg-white shadow-xs"
                        : "border-[#ebe0c9] bg-[#fcfaf6]/60 hover:bg-white"
                    }`}
                  >
                    <p className="truncate text-[13px] font-semibold text-[#1a1818]">{t.subject}</p>
                    <p className="mt-0.5 text-[11px] text-[#5a6554]">
                      {t.customerName} · {t.category}
                    </p>
                    <div className="mt-1.5 flex items-center justify-between text-[10.5px]">
                      <span className="text-[#8d887e]">
                        {t.displayCode} · {t.createdAt}
                      </span>
                      <span
                        className={`rounded-full px-2 py-0.5 font-medium ${statusPillClass(
                          t.status,
                        )}`}
                      >
                        {t.status}
                      </span>
                    </div>
                  </button>
                );
              })
            )}
          </div>
        </div>

        <button
          type="button"
          onClick={() => setShowNewModal(true)}
          className="mt-3 w-full cursor-pointer rounded-full border border-[#d6cfc0] bg-white py-2 text-[12px] font-medium text-[#1a1818] transition hover:bg-[#f8f4ec]"
        >
          + New ticket
        </button>
      </section>

      {/* Center Column: Conversation Thread */}
      <section className="flex min-h-[540px] flex-col justify-between rounded-[18px] border border-[#ebe0c9] bg-white p-5">
        {!selectedTicket ? (
          <div className="flex flex-1 items-center justify-center text-[13px] text-[#7b7b7b]">
            Select a ticket from the queue to view messages and reply.
          </div>
        ) : (
          <>
            <div>
              <h2 className="text-[16px] font-semibold text-[#1a1818]">{selectedTicket.subject}</h2>
              <p className="mt-0.5 text-[11.5px] text-[#7b7b7b]">
                {selectedTicket.displayCode} · {selectedTicket.customerName}
              </p>

              <div className="mt-4 space-y-3">
                {selectedTicket.messages.length === 0 ? (
                  <p className="py-6 text-center text-[12px] text-[#8d887e]">
                    No messages yet. Send a reply or add an internal note below.
                  </p>
                ) : (
                  selectedTicket.messages.map((m) => (
                    <div
                      key={m.id}
                      className={`rounded-2xl px-4 py-3 text-[12.5px] ${
                        m.senderType === "internal"
                          ? "border border-[#f3d9a4] bg-[#fef7e6]"
                          : m.senderType === "staff"
                            ? "ml-auto max-w-[85%] bg-[#f1f5ef]"
                            : "max-w-[85%] bg-[#f8f4ec]"
                      }`}
                    >
                      <p
                        className={`text-[10.5px] font-medium ${
                          m.senderType === "internal" ? "text-[#b45309]" : "text-[#7b7b7b]"
                        }`}
                      >
                        {m.header}
                      </p>
                      <p className="mt-1 whitespace-pre-line text-[#1a1818]">{m.body}</p>
                    </div>
                  ))
                )}
              </div>
            </div>

            <div className="mt-4 space-y-2.5 border-t border-[#ebe0c9]/70 pt-3.5">
              <div className="inline-flex rounded-full border border-[#ebe0c9] bg-[#fcfaf6] p-0.5">
                <button
                  type="button"
                  onClick={() => setComposeMode("reply")}
                  className={`cursor-pointer rounded-full px-3 py-1 text-[11.5px] font-medium ${
                    composeMode === "reply" ? "bg-[#414c3c] text-white" : "text-[#5a6554]"
                  }`}
                >
                  Reply
                </button>
                <button
                  type="button"
                  onClick={() => setComposeMode("internal")}
                  className={`cursor-pointer rounded-full px-3 py-1 text-[11.5px] font-medium ${
                    composeMode === "internal" ? "bg-[#fef3c7] text-[#92400e]" : "text-[#5a6554]"
                  }`}
                >
                  Internal note
                </button>
              </div>

              <textarea
                rows={3}
                value={composerText}
                onChange={(e) => setComposerText(e.target.value)}
                placeholder={
                  composeMode === "internal"
                    ? "Add an internal note (not sent to customer)..."
                    : `Write a reply to ${selectedTicket.customerName}...`
                }
                className="w-full rounded-xl border border-[#d6cfc0] px-3 py-2 text-[12.5px] text-[#1a1818] focus:border-[#414c3c] focus:outline-none"
              />

              <button
                type="button"
                disabled={busy || !composerText.trim()}
                onClick={() => void handleSendMessage()}
                className="w-full cursor-pointer rounded-full bg-[#414c3c] py-2 text-[12.5px] font-medium text-white transition hover:bg-[#343d30] disabled:opacity-50"
              >
                {busy ? "Sending..." : composeMode === "internal" ? "Save note" : "Send response"}
              </button>
            </div>
          </>
        )}
      </section>

      {/* Right Column: Ticket Details & History */}
      <aside className="space-y-3.5">
        {selectedTicket ? (
          <>
            <section className="space-y-3 rounded-[18px] border border-[#ebe0c9] bg-white p-4">
              <h2 className="text-[14px] font-semibold text-[#1a1818]">Ticket details</h2>

              <div>
                <label className="block text-[10.5px] text-[#7b7b7b]">Status</label>
                <LuxurySelect
                  value={
                    selectedTicket.status === "Resolved"
                      ? "resolved"
                      : selectedTicket.status === "Waiting"
                        ? "waiting_on_customer"
                        : "open"
                  }
                  onChange={(e) =>
                    void postSupportAction(
                      {
                        action: "update_ticket",
                        ticketId: selectedTicket.id,
                        status: e.target.value,
                        category: selectedTicket.category,
                        priority: selectedTicket.dbPriority,
                      },
                      "Ticket status updated",
                    )
                  }
                  className="mt-0.5 w-full rounded-lg border border-[#d6cfc0] bg-white px-2.5 py-1.5 text-[12px]"
                >
                  <option value="open">Open</option>
                  <option value="waiting_on_customer">Waiting</option>
                  <option value="resolved">Resolved</option>
                </LuxurySelect>
              </div>

              <div>
                <label className="block text-[10.5px] text-[#7b7b7b]">Category</label>
                <input
                  type="text"
                  readOnly
                  value={selectedTicket.category}
                  className="mt-0.5 w-full rounded-lg border border-[#e2ddd0] bg-[#fcfaf6] px-2.5 py-1.5 text-[12px]"
                />
              </div>

              <div>
                <label className="block text-[10.5px] text-[#7b7b7b]">Assigned to</label>
                <input
                  type="text"
                  readOnly
                  value={selectedTicket.assignedTo}
                  className="mt-0.5 w-full rounded-lg border border-[#e2ddd0] bg-[#fcfaf6] px-2.5 py-1.5 text-[12px]"
                />
              </div>

              <div>
                <label className="block text-[10.5px] text-[#7b7b7b]">Priority</label>
                <LuxurySelect
                  value={selectedTicket.dbPriority}
                  onChange={(e) =>
                    void postSupportAction(
                      {
                        action: "update_ticket",
                        ticketId: selectedTicket.id,
                        status:
                          selectedTicket.status === "Resolved"
                            ? "resolved"
                            : selectedTicket.status === "Waiting"
                              ? "waiting_on_customer"
                              : "open",
                        category: selectedTicket.category,
                        priority: e.target.value,
                      },
                      "Priority updated",
                    )
                  }
                  className="mt-0.5 w-full rounded-lg border border-[#d6cfc0] bg-white px-2.5 py-1.5 text-[12px]"
                >
                  <option value="high">High</option>
                  <option value="normal">Normal</option>
                  <option value="low">Low</option>
                  <option value="urgent">Urgent</option>
                </LuxurySelect>
              </div>

              <dl className="space-y-1 border-t border-[#ebe0c9]/70 pt-2 text-[11.5px]">
                <div className="flex justify-between">
                  <dt className="text-[#7b7b7b]">Linked order</dt>
                  <dd className="font-medium text-[#1a1818]">{selectedTicket.linkedOrder}</dd>
                </div>
                <div className="flex justify-between">
                  <dt className="text-[#7b7b7b]">Order status</dt>
                  <dd className="font-medium capitalize text-[#1a1818]">
                    {selectedTicket.orderStatus}
                  </dd>
                </div>
                <div className="flex justify-between">
                  <dt className="text-[#7b7b7b]">Plan</dt>
                  <dd className="font-medium text-[#1a1818]">{selectedTicket.plan}</dd>
                </div>
              </dl>

              <div className="grid grid-cols-2 gap-2">
                <Link
                  href="/orders"
                  className="rounded-full border border-[#d6cfc0] py-1.5 text-center text-[11.5px] font-medium text-[#1a1818] hover:bg-[#f8f4ec]"
                >
                  View order
                </Link>
                <Link
                  href="/customers"
                  className="rounded-full border border-[#d6cfc0] py-1.5 text-center text-[11.5px] font-medium text-[#1a1818] hover:bg-[#f8f4ec]"
                >
                  View customer
                </Link>
              </div>

              {selectedTicket.status !== "Resolved" ? (
                <button
                  type="button"
                  disabled={busy}
                  onClick={() => setResolveModalOpen(true)}
                  className="w-full cursor-pointer rounded-full bg-[#414c3c] py-2 text-[12px] font-medium text-white hover:bg-[#343d30] disabled:opacity-50"
                >
                  Mark resolved
                </button>
              ) : null}
            </section>

            <section className="rounded-[18px] border border-[#ebe0c9] bg-white p-4">
              <h2 className="text-[14px] font-semibold text-[#1a1818]">History</h2>
              <ul className="mt-2.5 space-y-2 text-[11.5px]">
                {selectedTicket.history.map((h, idx) => (
                  <li key={`${h.time}-${idx}`}>
                    <p className="font-medium text-[#7b7b7b]">{h.time}</p>
                    <p className="text-[#1a1818]">{h.text}</p>
                  </li>
                ))}
              </ul>
            </section>
          </>
        ) : null}
      </aside>

      {/* New Ticket Modal */}
      <FormModal
        open={showNewModal}
        title="Create support ticket"
        submitLabel={busy ? "Creating..." : "Create ticket"}
        onCancel={() => setShowNewModal(false)}
        onSubmit={(e) => {
          e.preventDefault();
          void handleCreateTicket(e);
        }}
      >
        <div className="space-y-3">
          <div>
            <label className="block text-[11px] font-medium text-[#1a1818]">Customer *</label>
            <LuxurySelect
              value={newCustomerId}
              onChange={(e) => setNewCustomerId(e.target.value)}
              className="mt-1 w-full rounded-lg border border-[#d6cfc0] bg-white px-3 py-1.5 text-[12.5px]"
            >
              {data.customers.map((c) => (
                <option key={c.id} value={c.id}>
                  {c.full_name}
                </option>
              ))}
            </LuxurySelect>
          </div>
          <div className="grid grid-cols-2 gap-3">
            <div>
              <label className="block text-[11px] font-medium text-[#1a1818]">Category</label>
              <LuxurySelect
                value={newCategory}
                onChange={(e) => setNewCategory(e.target.value)}
                className="mt-1 w-full rounded-lg border border-[#d6cfc0] bg-white px-3 py-1.5 text-[12.5px]"
              >
                <option value="Delivery">Delivery</option>
                <option value="Meals">Meals</option>
                <option value="Account">Account</option>
                <option value="Billing">Billing</option>
              </LuxurySelect>
            </div>
            <div>
              <label className="block text-[11px] font-medium text-[#1a1818]">Priority</label>
              <LuxurySelect
                value={newPriority}
                onChange={(e) => setNewPriority(e.target.value as "normal" | "high" | "low")}
                className="mt-1 w-full rounded-lg border border-[#d6cfc0] bg-white px-3 py-1.5 text-[12.5px]"
              >
                <option value="normal">Normal</option>
                <option value="high">High</option>
                <option value="low">Low</option>
              </LuxurySelect>
            </div>
          </div>
          <div>
            <label className="block text-[11px] font-medium text-[#1a1818]">Subject *</label>
            <input
              type="text"
              required
              value={newSubject}
              onChange={(e) => setNewSubject(e.target.value)}
              placeholder="e.g. Delivery slot inquiry"
              className="mt-1 w-full rounded-lg border border-[#d6cfc0] px-3 py-1.5 text-[12.5px]"
            />
          </div>
          <div>
            <label className="block text-[11px] font-medium text-[#1a1818]">Initial message</label>
            <textarea
              rows={3}
              value={newMessage}
              onChange={(e) => setNewMessage(e.target.value)}
              placeholder="Describe the issue..."
              className="mt-1 w-full rounded-lg border border-[#d6cfc0] px-3 py-1.5 text-[12.5px]"
            />
          </div>
        </div>
      </FormModal>

      {/* Confirm Resolve */}
      <ConfirmModal
        open={resolveModalOpen && Boolean(selectedTicket)}
        title={`Mark ${selectedTicket?.displayCode ?? "ticket"} as resolved?`}
        description="Resolved tickets keep their full message and audit history."
        cancelLabel="Cancel"
        confirmLabel={busy ? "Resolving..." : "Mark resolved"}
        variant="primary"
        onCancel={() => {
          if (!busy) setResolveModalOpen(false);
        }}
        onConfirm={() => {
          if (!selectedTicket) return;
          void postSupportAction(
            {
              action: "update_ticket",
              ticketId: selectedTicket.id,
              status: "resolved",
              category: selectedTicket.category,
              priority: selectedTicket.dbPriority,
            },
            "Ticket marked resolved",
          ).then(() => setResolveModalOpen(false));
        }}
      />
    </div>
  );
}
