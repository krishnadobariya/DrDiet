import "server-only";
import { formatShortIstDate } from "@/lib/time";
import { listReviewsRaw, listSupportDataRaw } from "@/models/support.model";

export type TicketUiStatus = "Open" | "Waiting" | "Resolved";

export interface ThreadMessageDto {
  id: string;
  senderType: "customer" | "staff" | "internal";
  header: string;
  body: string;
}

export interface HistoryEntryDto {
  time: string;
  text: string;
}

export interface SupportTicketDto {
  id: string;
  displayCode: string;
  subject: string;
  customerName: string;
  category: string;
  createdAt: string;
  status: TicketUiStatus;
  assignedTo: string;
  priority: "High" | "Medium" | "Low";
  dbPriority: "low" | "normal" | "high" | "urgent";
  linkedOrder: string;
  orderStatus: string;
  plan: string;
  messages: ThreadMessageDto[];
  history: HistoryEntryDto[];
}

export interface SupportPageDataDto {
  tickets: SupportTicketDto[];
  customers: Array<{ id: string; full_name: string }>;
}

export interface MealReviewDto {
  id: string;
  mealName: string;
  customerName: string;
  rating: number;
  orderId: string;
  dateLabel: string;
  comment: string;
  status: "Waiting" | "Published" | "Hidden";
}

function formatIstTime(iso: string): string {
  return new Intl.DateTimeFormat("en-IN", {
    timeZone: "Asia/Kolkata",
    hour: "numeric",
    minute: "2-digit",
    hour12: true,
  }).format(new Date(iso));
}

function formatIstDateTime(iso: string): string {
  return new Intl.DateTimeFormat("en-IN", {
    timeZone: "Asia/Kolkata",
    day: "numeric",
    month: "short",
    hour: "numeric",
    minute: "2-digit",
    hour12: true,
  }).format(new Date(iso));
}

function mapStatus(dbStatus: string): TicketUiStatus {
  if (dbStatus === "resolved" || dbStatus === "closed") return "Resolved";
  if (dbStatus === "waiting_on_customer") return "Waiting";
  return "Open";
}

function mapPriority(dbPriority: string): "High" | "Medium" | "Low" {
  if (dbPriority === "high" || dbPriority === "urgent") return "High";
  if (dbPriority === "low") return "Low";
  return "Medium";
}

export async function getSupportPageData(): Promise<SupportPageDataDto> {
  const raw = await listSupportDataRaw();
  const staffMap = new Map(raw.staffUsers.map((s) => [s.id, s.full_name]));

  const tickets: SupportTicketDto[] = raw.tickets.map((t) => {
    const custName = t.customers?.full_name ?? "Customer";
    const assignedName = t.assigned_to ? (staffMap.get(t.assigned_to) ?? "Admin") : "Unassigned";

    const ticketMsgs = raw.messages
      .filter((m) => m.ticket_id === t.id)
      .map<ThreadMessageDto>((m) => {
        if (m.is_internal_note) {
          return {
            id: m.id,
            senderType: "internal",
            header: `Internal note · ${formatIstTime(m.created_at)}`,
            body: m.body,
          };
        }
        const isCustomer = m.sender_role === "customer";
        return {
          id: m.id,
          senderType: isCustomer ? "customer" : "staff",
          header: `${isCustomer ? custName : assignedName} · ${formatIstTime(m.created_at)}`,
          body: m.body,
        };
      });

    const ticketLogs = raw.auditLogs
      .filter((l) => l.entity_id === t.id)
      .map<HistoryEntryDto>((l) => ({
        time: formatIstTime(l.created_at),
        text: l.reason || l.action,
      }));

    return {
      id: t.id,
      displayCode: `T-${t.id.slice(0, 4).toUpperCase()}`,
      subject: t.subject,
      customerName: custName,
      category: t.category,
      createdAt: formatIstDateTime(t.created_at),
      status: mapStatus(t.status),
      assignedTo: assignedName,
      priority: mapPriority(t.priority),
      dbPriority: t.priority,
      linkedOrder: t.meal_orders?.id ? `O-${t.meal_orders.id.slice(0, 5).toUpperCase()}` : "None",
      orderStatus: t.meal_orders?.status ? t.meal_orders.status.replace(/_/g, " ") : "—",
      plan: t.subscriptions?.subscription_plans?.name ?? (t.subscriptions ? "Custom Plan" : "—"),
      messages: ticketMsgs,
      history:
        ticketLogs.length > 0
          ? ticketLogs
          : [{ time: formatIstTime(t.created_at), text: "Ticket created" }],
    };
  });

  return {
    tickets,
    customers: raw.customers,
  };
}

export async function getReviewsList(): Promise<MealReviewDto[]> {
  const rows = await listReviewsRaw();
  return rows.map((r) => ({
    id: r.id,
    mealName: r.meals?.name ?? "Meal",
    customerName: r.customers?.full_name ?? "Customer",
    rating: r.rating,
    orderId: r.meal_orders?.id ? `O-${r.meal_orders.id.slice(0, 5).toUpperCase()}` : "—",
    dateLabel: formatShortIstDate(r.created_at.slice(0, 10)),
    comment: r.comment ?? "",
    status:
      r.moderation_status === "approved"
        ? "Published"
        : r.moderation_status === "rejected"
          ? "Hidden"
          : "Waiting",
  }));
}
