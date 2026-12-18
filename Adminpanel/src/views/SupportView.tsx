"use client";

import React, { useMemo, useState } from "react";
import Link from "next/link";
import { ConfirmModal } from "@/components/ConfirmModal";
import { AdminEmptyState } from "@/components/AdminEmptyState";
import { FormModal } from "@/components/FormModal";
import { showAdminToast } from "@/components/AdminToast";

type TicketStatus = "Open" | "Waiting" | "Resolved";

interface ThreadMessage {
  id: string;
  senderType: "customer" | "staff" | "internal";
  header: string;
  body: string;
}

interface HistoryEntry {
  time: string;
  text: string;
}

interface SupportTicket {
  id: string;
  subject: string;
  customerName: string;
  category: string;
  createdAt: string;
  status: TicketStatus;
  assignedTo: string;
  priority: "High" | "Medium" | "Low";
  linkedOrder: string;
  orderStatus: string;
  plan: string;
  messages: ThreadMessage[];
  history: HistoryEntry[];
}

const INITIAL_TICKETS: SupportTicket[] = [
  {
    id: "T-318",
    subject: "Breakfast not delivered",
    customerName: "Vikram Iyer",
    category: "Delivery",
    createdAt: "Today, 9:20 AM",
    status: "Open",
    assignedTo: "Priya Nair",
    priority: "High",
    linkedOrder: "O-27058",
    orderStatus: "Failed delivery",
    plan: "Monthly",
    messages: [
      {
        id: "m1",
        senderType: "customer",
        header: "Vikram · 9:20 AM",
        body: "My breakfast has not arrived.\nThe slot ended at 9.",
      },
      {
        id: "m2",
        senderType: "staff",
        header: "Priya · 9:32 AM",
        body: "Sorry about this. We are checking with the delivery partner.",
      },
      {
        id: "m3",
        senderType: "internal",
        header: "Internal note · not sent to customer",
        body: "Order O-27058 marked failed.\nRetry or credit to be decided.",
      },
    ],
    history: [
      { time: "9:32 AM", text: "Reply sent by Priya Nair" },
      { time: "9:25 AM", text: "Assigned to Priya Nair" },
      { time: "9:20 AM", text: "Ticket created by customer" },
      { time: "9:05 AM", text: "Delivery marked failed" },
    ],
  },
  {
    id: "T-317",
    subject: "Change office address",
    customerName: "Meera Das",
    category: "Account",
    createdAt: "Today, 8:05 AM",
    status: "Open",
    assignedTo: "Priya Nair",
    priority: "Medium",
    linkedOrder: "O-27103",
    orderStatus: "Prepared",
    plan: "Quarterly",
    messages: [
      {
        id: "m4",
        senderType: "customer",
        header: "Meera · 8:05 AM",
        body: "Please update my weekday lunch delivery address to Sector 2, HSR Layout starting tomorrow.",
      },
    ],
    history: [
      { time: "8:10 AM", text: "Assigned to Priya Nair" },
      { time: "8:05 AM", text: "Ticket created by customer" },
    ],
  },
  {
    id: "T-315",
    subject: "Money debited, plan not active",
    customerName: "Lata Joshi",
    category: "Payment",
    createdAt: "26 Jan, 7:40 PM",
    status: "Waiting",
    assignedTo: "Priya Nair",
    priority: "High",
    linkedOrder: "—",
    orderStatus: "Payment failed",
    plan: "Monthly",
    messages: [
      {
        id: "m5",
        senderType: "customer",
        header: "Lata · 26 Jan, 7:40 PM",
        body: "My card was charged ₹5,544 but the subscription still shows payment failed.",
      },
      {
        id: "m6",
        senderType: "staff",
        header: "Priya · 26 Jan, 8:00 PM",
        body: "We are reconciling pay_demo_1047 with the gateway. Could you share the bank reference number?",
      },
    ],
    history: [
      { time: "8:00 PM", text: "Reply sent by Priya Nair" },
      { time: "7:40 PM", text: "Ticket created by customer" },
    ],
  },
  {
    id: "T-311",
    subject: "Less spicy lunch please",
    customerName: "Neha Rao",
    category: "Meals",
    createdAt: "25 Jan, 2:15 PM",
    status: "Open",
    assignedTo: "Priya Nair",
    priority: "Low",
    linkedOrder: "O-27104",
    orderStatus: "In preparation",
    plan: "Weekly",
    messages: [
      {
        id: "m7",
        senderType: "customer",
        header: "Neha · 25 Jan, 2:15 PM",
        body: "Could you mark my profile as less spicy for upcoming lunch deliveries?",
      },
    ],
    history: [{ time: "2:15 PM", text: "Ticket created by customer" }],
  },
  {
    id: "T-302",
    subject: "Change delivery slot",
    customerName: "Ashish Sharma",
    category: "Delivery",
    createdAt: "18 Jan, 11:00 AM",
    status: "Resolved",
    assignedTo: "Priya Nair",
    priority: "Low",
    linkedOrder: "O-27102",
    orderStatus: "Prepared",
    plan: "Monthly",
    messages: [
      {
        id: "m8",
        senderType: "customer",
        header: "Ashish · 18 Jan, 11:00 AM",
        body: "Please shift my lunch slot to 12:30 PM.",
      },
      {
        id: "m9",
        senderType: "staff",
        header: "Priya · 18 Jan, 11:20 AM",
        body: "Updated your lunch slot preference. Changes apply from tomorrow's batch.",
      },
    ],
    history: [
      { time: "11:22 AM", text: "Marked resolved by Priya Nair" },
      { time: "11:20 AM", text: "Reply sent by Priya Nair" },
      { time: "11:00 AM", text: "Ticket created by customer" },
    ],
  },
];

function ticketBadgeClass(status: TicketStatus): string {
  switch (status) {
    case "Open":
    case "Waiting":
      return "bg-[#fef3c7] text-[#b45309]";
    case "Resolved":
      return "bg-[#dcfce7] text-[#15803d]";
  }
}

export function SupportView() {
  const [tickets, setTickets] = useState<SupportTicket[]>(INITIAL_TICKETS);
  const [statusFilter, setStatusFilter] = useState<TicketStatus | "All">("Open");
  const [search, setSearch] = useState<string>("");
  const [selectedId, setSelectedId] = useState<string>(INITIAL_TICKETS[0]?.id ?? "");

  const [composerMode, setComposerMode] = useState<"Reply" | "Internal note">("Reply");
  const [draftText, setDraftText] = useState<string>("");
  const [toast, setToast] = useState<string | null>(null);
  const [confirmResolveOpen, setConfirmResolveOpen] = useState<boolean>(false);
  const [showNewTicketModal, setShowNewTicketModal] = useState<boolean>(false);
  const [ntCustomer, setNtCustomer] = useState("");
  const [ntCategory, setNtCategory] = useState("");
  const [ntPriority, setNtPriority] = useState<"Low" | "Medium" | "High">("Medium");
  const [ntOrder, setNtOrder] = useState("");
  const [ntAssignee, setNtAssignee] = useState("Priya Nair");
  const [ntProblem, setNtProblem] = useState("");
  const [ntError, setNtError] = useState<string | null>(null);

  const counts = useMemo(() => {
    return {
      Open: tickets.filter((t) => t.status === "Open").length,
      Waiting: tickets.filter((t) => t.status === "Waiting").length,
      Resolved: tickets.filter((t) => t.status === "Resolved").length,
    };
  }, [tickets]);

  const filteredTickets = useMemo(() => {
    const q = search.trim().toLowerCase();
    return tickets.filter((t) => {
      if (statusFilter !== "All" && t.status !== statusFilter) return false;
      if (q) {
        const match =
          t.subject.toLowerCase().includes(q) ||
          t.customerName.toLowerCase().includes(q) ||
          t.id.toLowerCase().includes(q);
        if (!match) return false;
      }
      return true;
    });
  }, [tickets, statusFilter, search]);

  const selected = useMemo(() => {
    const match = tickets.find((t) => t.id === selectedId);
    return match ?? filteredTickets[0] ?? tickets[0] ?? null;
  }, [tickets, filteredTickets, selectedId]);

  const handleSend = () => {
    if (!selected || !draftText.trim()) return;
    const isInternal = composerMode === "Internal note";
    const newMsg: ThreadMessage = {
      id: `m-${Date.now()}`,
      senderType: isInternal ? "internal" : "staff",
      header: isInternal ? "Internal note · not sent to customer" : "Priya · Just now",
      body: draftText.trim(),
    };
    const newHistory: HistoryEntry = {
      time: "Just now",
      text: isInternal ? "Internal note added by Priya Nair" : "Reply sent by Priya Nair",
    };

    setTickets((prev) =>
      prev.map((t) =>
        t.id === selected.id
          ? {
              ...t,
              messages: [...t.messages, newMsg],
              history: [newHistory, ...t.history],
            }
          : t,
      ),
    );
    setDraftText("");
    if (!isInternal) {
      showAdminToast("Response sent", "It is added to the ticket history.");
    }
    setToast(isInternal ? "Saved internal note." : `Reply sent to ${selected.customerName}.`);
  };

  const handleMarkResolved = () => {
    if (!selected) return;
    setTickets((prev) =>
      prev.map((t) =>
        t.id === selected.id
          ? {
              ...t,
              status: "Resolved",
              history: [{ time: "Just now", text: "Marked resolved by Priya Nair" }, ...t.history],
            }
          : t,
      ),
    );
    showAdminToast("Ticket marked resolved", "Its history is kept.");
    setToast(`Marked ${selected.id} resolved.`);
  };

  const handleNewTicket = () => {
    setNtError(null);
    setShowNewTicketModal(true);
  };

  const handleCreateTicketSubmit = (e: React.FormEvent) => {
    e.preventDefault();
    if (!ntCustomer.trim() || !ntCategory || !ntProblem.trim()) {
      setNtError("Please fill in customer, category, and what happened.");
      return;
    }
    const newId = `T-${319 + tickets.length}`;
    const created: SupportTicket = {
      id: newId,
      subject: ntProblem.trim().slice(0, 48),
      customerName: ntCustomer.trim(),
      category: ntCategory,
      createdAt: "Just now",
      status: "Open",
      assignedTo: ntAssignee,
      priority: ntPriority,
      linkedOrder: ntOrder.trim() || "O-27102",
      orderStatus: "Prepared",
      plan: "Monthly",
      messages: [
        {
          id: `m-${Date.now()}`,
          senderType: "customer",
          header: `${ntCustomer.trim()} · Just now`,
          body: ntProblem.trim(),
        },
      ],
      history: [{ time: "Just now", text: `Ticket created by ${ntAssignee}` }],
    };
    setTickets((prev) => [created, ...prev]);
    setStatusFilter("Open");
    setSelectedId(created.id);
    setNtCustomer("");
    setNtCategory("");
    setNtPriority("Medium");
    setNtOrder("");
    setNtAssignee("Priya Nair");
    setNtProblem("");
    setNtError(null);
    setShowNewTicketModal(false);
    showAdminToast("Ticket created", "It is now in the open list.");
    setToast(`Created ticket ${created.id}.`);
  };

  const updateSelectedField = <K extends keyof SupportTicket>(
    field: K,
    value: SupportTicket[K],
  ) => {
    if (!selected) return;
    setTickets((prev) =>
      prev.map((t) => (t.id === selected.id ? { ...t, [field]: value } : t)),
    );
  };

  return (
    <div className="flex flex-col gap-3 lg:min-h-[calc(100vh-84px)]">
      {toast ? (
        <div
          role="status"
          className="flex items-center justify-between gap-3 rounded-xl border border-[#c7d3bf] bg-[#f1f5ef] px-4 py-1.5 text-[12px] text-[#414c3c]"
        >
          <span>{toast}</span>
          <button
            type="button"
            onClick={() => setToast(null)}
            className="text-[11px] font-medium underline"
          >
            Dismiss
          </button>
        </div>
      ) : null}

      {counts.Open === 0 && statusFilter === "Open" && !search.trim() ? (
        <AdminEmptyState
          title="No open tickets"
          description={"New requests from customers appear here.\nYou can also create one for a caller."}
          actionLabel="+ New ticket"
          onAction={handleNewTicket}
        />
      ) : (
      <div className="grid flex-1 grid-cols-1 gap-3.5 lg:grid-cols-[310px_1fr_300px] xl:grid-cols-[330px_1fr_320px]">
        {/* Column 1: Ticket Queue */}
        <section
          aria-label="Support tickets queue"
          className="flex flex-col justify-between rounded-[18px] border border-[#ebe0c9] bg-white p-3.5"
        >
          <div>
            {/* Filter Pills */}
            <div role="tablist" aria-label="Ticket status filter" className="flex flex-wrap gap-1.5">
              {(
                [
                  { key: "Open", label: `Open ${counts.Open}` },
                  { key: "Waiting", label: `Waiting ${counts.Waiting}` },
                  { key: "Resolved", label: "Resolved" },
                ] as const
              ).map((tab) => {
                const active = statusFilter === tab.key;
                return (
                  <button
                    key={tab.key}
                    type="button"
                    role="tab"
                    aria-selected={active}
                    onClick={() => setStatusFilter(tab.key)}
                    className={`rounded-full px-3.5 py-1 text-[11.5px] font-medium transition ${
                      active
                        ? "bg-[#414c3c] text-white"
                        : "border border-[#d6cfc0] bg-white text-[#1a1818] hover:bg-[#f8f4ec]"
                    }`}
                  >
                    {tab.label}
                  </button>
                );
              })}
            </div>

            <input
              type="search"
              aria-label="Search tickets"
              value={search}
              onChange={(e) => setSearch(e.target.value)}
              placeholder="Search tickets"
              className="mt-2.5 w-full rounded-xl border border-[#e2ddd0] bg-white px-3 py-1.5 text-[12px] text-[#1a1818] placeholder:text-[#9c968b] focus:border-[#414c3c] focus:outline-none"
            />

            {/* Ticket Cards */}
            <div className="mt-2.5 space-y-2">
              {filteredTickets.length === 0 ? (
                <p className="py-8 text-center text-[12px] text-[#7b7b7b]">
                  No tickets in {statusFilter}.
                </p>
              ) : (
                filteredTickets.map((t) => {
                  const isSelected = selected?.id === t.id;
                  return (
                    <button
                      key={t.id}
                      type="button"
                      onClick={() => setSelectedId(t.id)}
                      className={`w-full rounded-xl border px-3 py-2.5 text-left transition ${
                        isSelected
                          ? "border-[#414c3c] bg-[#f4f6f0]"
                          : "border-[#ebe0c9] bg-white hover:border-[#c8bfae]"
                      }`}
                    >
                      <p className="truncate text-[12.5px] font-medium text-[#1a1818]">
                        {t.subject}
                      </p>
                      <p className="mt-0.5 text-[11px] text-[#7b7b7b]">
                        {t.customerName} · {t.category}
                      </p>
                      <div className="mt-1.5 flex items-center justify-between gap-2">
                        <span className="text-[10.5px] text-[#8d887e]">
                          {t.id} · {t.createdAt}
                        </span>
                        <span
                          className={`rounded-full px-2 py-0.5 text-[10px] font-medium ${ticketBadgeClass(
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
            onClick={handleNewTicket}
            className="mt-3 w-full rounded-full border border-[#414c3c]/60 bg-white py-2 text-[12px] font-medium text-[#1a1818] transition hover:bg-[#f8f4ec]"
          >
            + New ticket
          </button>
        </section>

        {/* Column 2: Conversation Thread & Composer */}
        <section
          aria-label="Ticket conversation"
          className="flex flex-col justify-between rounded-[18px] border border-[#ebe0c9] bg-white px-5 py-3.5"
        >
          {!selected ? (
            <p className="py-10 text-center text-[13px] text-[#7b7b7b]">
              Select a ticket to view the conversation.
            </p>
          ) : (
            <>
              <div>
                <h2 className="text-[15px] font-semibold text-[#1a1818]">{selected.subject}</h2>
                <p className="mt-0.5 text-[11px] text-[#7b7b7b]">
                  {selected.id} · {selected.customerName}
                </p>

                <div className="mt-3.5 space-y-3">
                  {selected.messages.map((msg) => {
                    if (msg.senderType === "customer") {
                      return (
                        <div key={msg.id} className="flex justify-start">
                          <div className="max-w-[85%] rounded-2xl bg-[#f8f4ec] px-3.5 py-2.5">
                            <p className="text-[10.5px] text-[#7b7b7b]">{msg.header}</p>
                            <p className="mt-1 whitespace-pre-line text-[12px] leading-[17px] text-[#1a1818]">
                              {msg.body}
                            </p>
                          </div>
                        </div>
                      );
                    }
                    if (msg.senderType === "staff") {
                      return (
                        <div key={msg.id} className="flex justify-end">
                          <div className="max-w-[85%] rounded-2xl bg-[#f1f5ef] px-3.5 py-2.5">
                            <p className="text-[10.5px] text-[#5a6554]">{msg.header}</p>
                            <p className="mt-1 whitespace-pre-line text-[12px] leading-[17px] text-[#1a1818]">
                              {msg.body}
                            </p>
                          </div>
                        </div>
                      );
                    }
                    return (
                      <div key={msg.id} className="flex justify-start">
                        <div className="w-full max-w-[90%] rounded-2xl bg-[#fdf5df] px-3.5 py-2.5">
                          <p className="text-[10.5px] font-medium text-[#b45309]">{msg.header}</p>
                          <p className="mt-1 whitespace-pre-line text-[12px] leading-[17px] text-[#1a1818]">
                            {msg.body}
                          </p>
                        </div>
                      </div>
                    );
                  })}
                </div>
              </div>

              {/* Composer */}
              <div className="mt-4 space-y-2 border-t border-[#ebe0c9]/60 pt-3">
                <div className="flex items-center gap-2">
                  {(["Reply", "Internal note"] as const).map((mode) => {
                    const active = composerMode === mode;
                    return (
                      <button
                        key={mode}
                        type="button"
                        onClick={() => setComposerMode(mode)}
                        className={`rounded-full px-4 py-1 text-[11.5px] font-medium transition ${
                          active
                            ? "bg-[#414c3c] text-white"
                            : "border border-[#d6cfc0] bg-white text-[#1a1818] hover:bg-[#f8f4ec]"
                        }`}
                      >
                        {mode}
                      </button>
                    );
                  })}
                </div>

                <textarea
                  rows={4}
                  aria-label={composerMode}
                  value={draftText}
                  onChange={(e) => setDraftText(e.target.value)}
                  placeholder={
                    composerMode === "Reply"
                      ? `Write a reply to ${selected.customerName.split(" ")[0]}`
                      : "Add an internal note (not visible to customer)"
                  }
                  className="w-full rounded-xl border border-[#d6cfc0] bg-white px-3 py-2 text-[12px] text-[#1a1818] placeholder:text-[#9c968b] focus:border-[#414c3c] focus:outline-none"
                />

                <button
                  type="button"
                  onClick={handleSend}
                  className="w-full rounded-full bg-[#414c3c] py-2 text-[12px] font-medium text-white transition hover:bg-[#343d30]"
                >
                  {composerMode === "Reply" ? "Send response" : "Save internal note"}
                </button>
              </div>
            </>
          )}
        </section>

        {/* Column 3: Ticket Details & History */}
        <aside aria-label="Ticket details and history" className="flex flex-col gap-3.5">
          {selected ? (
            <>
              {/* Ticket Details Card */}
              <section className="rounded-[18px] border border-[#ebe0c9] bg-white px-4 py-3.5">
                <h2 className="text-[14px] font-semibold text-[#1a1818]">Ticket details</h2>

                <div className="mt-2 space-y-2">
                  <div>
                    <label htmlFor="tk-status" className="block text-[10px] text-[#7b7b7b]">
                      Status
                    </label>
                    <select
                      id="tk-status"
                      value={selected.status}
                      onChange={(e) =>
                        updateSelectedField("status", e.target.value as TicketStatus)
                      }
                      className="mt-0.5 w-full rounded-lg border border-[#d6cfc0] bg-white px-2.5 py-1 text-[11.5px] text-[#1a1818] focus:border-[#414c3c] focus:outline-none"
                    >
                      <option value="Open">Open</option>
                      <option value="Waiting">Waiting</option>
                      <option value="Resolved">Resolved</option>
                    </select>
                  </div>

                  <div>
                    <label htmlFor="tk-cat" className="block text-[10px] text-[#7b7b7b]">
                      Category
                    </label>
                    <input
                      id="tk-cat"
                      type="text"
                      value={selected.category}
                      onChange={(e) => updateSelectedField("category", e.target.value)}
                      className="mt-0.5 w-full rounded-lg border border-[#d6cfc0] px-2.5 py-1 text-[11.5px] text-[#1a1818] focus:border-[#414c3c] focus:outline-none"
                    />
                  </div>

                  <div>
                    <label htmlFor="tk-assign" className="block text-[10px] text-[#7b7b7b]">
                      Assigned to
                    </label>
                    <input
                      id="tk-assign"
                      type="text"
                      value={selected.assignedTo}
                      onChange={(e) => updateSelectedField("assignedTo", e.target.value)}
                      className="mt-0.5 w-full rounded-lg border border-[#d6cfc0] px-2.5 py-1 text-[11.5px] text-[#1a1818] focus:border-[#414c3c] focus:outline-none"
                    />
                  </div>

                  <div>
                    <label htmlFor="tk-prio" className="block text-[10px] text-[#7b7b7b]">
                      Priority
                    </label>
                    <select
                      id="tk-prio"
                      value={selected.priority}
                      onChange={(e) =>
                        updateSelectedField(
                          "priority",
                          e.target.value as SupportTicket["priority"],
                        )
                      }
                      className="mt-0.5 w-full rounded-lg border border-[#d6cfc0] bg-white px-2.5 py-1 text-[11.5px] text-[#1a1818] focus:border-[#414c3c] focus:outline-none"
                    >
                      <option value="High">High</option>
                      <option value="Medium">Medium</option>
                      <option value="Low">Low</option>
                    </select>
                  </div>
                </div>

                <dl className="mt-2.5 space-y-1 border-t border-[#ebe0c9]/70 pt-2 text-[11.5px]">
                  <div className="flex justify-between">
                    <dt className="text-[#8d887e]">Linked order</dt>
                    <dd className="font-medium text-[#1a1818]">{selected.linkedOrder}</dd>
                  </div>
                  <div className="flex justify-between">
                    <dt className="text-[#8d887e]">Order status</dt>
                    <dd className="font-medium text-[#1a1818]">{selected.orderStatus}</dd>
                  </div>
                  <div className="flex justify-between">
                    <dt className="text-[#8d887e]">Plan</dt>
                    <dd className="font-medium text-[#1a1818]">{selected.plan}</dd>
                  </div>
                </dl>

                <div className="mt-2.5 space-y-1.5">
                  <div className="grid grid-cols-2 gap-2">
                    <Link
                      href="/orders"
                      className="rounded-full border border-[#414c3c]/60 bg-white py-1.5 text-center text-[11.5px] font-medium text-[#1a1818] transition hover:bg-[#f8f4ec]"
                    >
                      View order
                    </Link>
                    <Link
                      href="/customers"
                      className="rounded-full border border-[#414c3c]/60 bg-white py-1.5 text-center text-[11.5px] font-medium text-[#1a1818] transition hover:bg-[#f8f4ec]"
                    >
                      View customer
                    </Link>
                  </div>
                  <button
                    type="button"
                    onClick={() => setConfirmResolveOpen(true)}
                    className="w-full rounded-full bg-[#414c3c] py-1.5 text-[11.5px] font-medium text-white transition hover:bg-[#343d30]"
                  >
                    Mark resolved
                  </button>
                </div>
              </section>

              {/* History Card */}
              <section className="flex flex-1 flex-col justify-between rounded-[18px] border border-[#ebe0c9] bg-white px-4 py-3.5">
                <div>
                  <h2 className="text-[14px] font-semibold text-[#1a1818]">History</h2>
                  <ul className="mt-2 space-y-2 text-[11px]">
                    {selected.history.slice(0, 4).map((h, idx) => (
                      <li key={`${h.time}-${idx}`}>
                        <p className="text-[10px] text-[#8d887e]">{h.time}</p>
                        <p className="text-[#1a1818]">{h.text}</p>
                      </li>
                    ))}
                  </ul>
                </div>

                <p className="mt-2.5 text-[10px] text-[#8d887e]">
                  Resolved tickets keep their full history.
                </p>
              </section>
            </>
          ) : null}
        </aside>
      </div>
      )}

      {/* Popup - Resolve ticket */}
      <ConfirmModal
        open={confirmResolveOpen && Boolean(selected)}
        title="Mark this ticket resolved?"
        description={
          selected
            ? `The linked delivery for order ${selected.linkedOrder} is still marked ${selected.orderStatus.toLowerCase()}. Check that the customer has an answer.`
            : ""
        }
        cancelLabel="Cancel"
        confirmLabel="Mark resolved"
        variant="primary"
        onCancel={() => setConfirmResolveOpen(false)}
        onConfirm={() => {
          handleMarkResolved();
          setConfirmResolveOpen(false);
        }}
      />

      {/* Popup - New ticket */}
      <FormModal
        open={showNewTicketModal}
        title="New support ticket"
        cancelLabel="Cancel"
        submitLabel="Create ticket"
        onCancel={() => {
          setShowNewTicketModal(false);
          setNtError(null);
        }}
        onSubmit={handleCreateTicketSubmit}
      >
        <div>
          <label htmlFor="nt-customer" className="block text-[11px] text-[#7b7b7b]">
            Customer *
          </label>
          <input
            id="nt-customer"
            type="text"
            value={ntCustomer}
            onChange={(e) => setNtCustomer(e.target.value)}
            placeholder="Search by name or phone"
            className="mt-1 w-full rounded-xl border border-[#d6cfc0] px-3 py-2 text-[12px] text-[#1a1818] placeholder:text-[#9c968b] focus:border-[#414c3c] focus:outline-none"
          />
        </div>

        <div className="grid grid-cols-2 gap-3">
          <div>
            <label htmlFor="nt-cat" className="block text-[11px] text-[#7b7b7b]">
              Category *
            </label>
            <select
              id="nt-cat"
              value={ntCategory}
              onChange={(e) => setNtCategory(e.target.value)}
              className="mt-1 w-full rounded-xl border border-[#d6cfc0] bg-white px-3 py-2 text-[12px] text-[#1a1818] focus:border-[#414c3c] focus:outline-none"
            >
              <option value="">Choose</option>
              <option value="Delivery">Delivery</option>
              <option value="Payment">Payment</option>
              <option value="Account">Account</option>
              <option value="Meals">Meals</option>
            </select>
          </div>
          <div>
            <label htmlFor="nt-prio" className="block text-[11px] text-[#7b7b7b]">
              Priority *
            </label>
            <select
              id="nt-prio"
              value={ntPriority}
              onChange={(e) =>
                setNtPriority(e.target.value as "Low" | "Medium" | "High")
              }
              className="mt-1 w-full rounded-xl border border-[#d6cfc0] bg-white px-3 py-2 text-[12px] text-[#1a1818] focus:border-[#414c3c] focus:outline-none"
            >
              <option value="Medium">Normal</option>
              <option value="High">High</option>
              <option value="Low">Low</option>
            </select>
          </div>
        </div>

        <div className="grid grid-cols-2 gap-3">
          <div>
            <label htmlFor="nt-order" className="block text-[11px] text-[#7b7b7b]">
              Linked order
            </label>
            <input
              id="nt-order"
              type="text"
              value={ntOrder}
              onChange={(e) => setNtOrder(e.target.value)}
              placeholder="Search order number"
              className="mt-1 w-full rounded-xl border border-[#d6cfc0] px-3 py-2 text-[12px] text-[#1a1818] placeholder:text-[#9c968b] focus:border-[#414c3c] focus:outline-none"
            />
          </div>
          <div>
            <label htmlFor="nt-assign" className="block text-[11px] text-[#7b7b7b]">
              Assign to
            </label>
            <select
              id="nt-assign"
              value={ntAssignee}
              onChange={(e) => setNtAssignee(e.target.value)}
              className="mt-1 w-full rounded-xl border border-[#d6cfc0] bg-white px-3 py-2 text-[12px] text-[#1a1818] focus:border-[#414c3c] focus:outline-none"
            >
              <option value="Priya Nair">Me</option>
              <option value="Support Team">Support Team</option>
              <option value="Unassigned">Unassigned</option>
            </select>
          </div>
        </div>

        <div>
          <label htmlFor="nt-problem" className="block text-[11px] text-[#7b7b7b]">
            What happened? *
          </label>
          <input
            id="nt-problem"
            type="text"
            value={ntProblem}
            onChange={(e) => setNtProblem(e.target.value)}
            placeholder="Describe the problem"
            className="mt-1 w-full rounded-xl border border-[#d6cfc0] px-3 py-2 text-[12px] text-[#1a1818] placeholder:text-[#9c968b] focus:border-[#414c3c] focus:outline-none"
          />
        </div>

        {ntError ? <p className="text-[11px] font-medium text-[#dc2626]">{ntError}</p> : null}
      </FormModal>
    </div>
  );
}
