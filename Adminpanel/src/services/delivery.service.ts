import "server-only";
import { formatShortIstDate, getIstDateString } from "@/lib/time";
import { listDeliveryGroupsRaw } from "@/models/delivery.model";

export type DeliveryUiStatus = "Ready" | "Dispatched" | "Failed" | "Delivered";

export interface StatusHistoryItemDto {
  label: string;
  time: string;
  tone: "green" | "red";
}

export interface DeliveryGroupDto {
  id: string;
  displayCode: string;
  orderCode: string;
  customer: string;
  area: string;
  mealsSummary: string;
  slot: string;
  mode: "Separate" | "Consolidated";
  bookingRef: string;
  riderName: string | null;
  riderPhone: string | null;
  status: DeliveryUiStatus;
  ticketCode: string | null;
  history: StatusHistoryItemDto[];
}

export interface DeliveryPageDataDto {
  serviceDate: string;
  serviceDateLabel: string;
  groups: DeliveryGroupDto[];
}

function formatIstTime(iso: string): string {
  return new Intl.DateTimeFormat("en-IN", {
    timeZone: "Asia/Kolkata",
    hour: "numeric",
    minute: "2-digit",
    hour12: true,
  }).format(new Date(iso));
}

function capitalize(str: string): string {
  return str ? str.charAt(0).toUpperCase() + str.slice(1) : "";
}

function mapStatus(dbStatus: string): DeliveryUiStatus {
  if (dbStatus === "delivered") return "Delivered";
  if (dbStatus === "failed") return "Failed";
  if (dbStatus === "booked" || dbStatus === "in_transit") return "Dispatched";
  return "Ready";
}

export async function getDeliveryPageData(params: {
  serviceDate: string | null;
  outletId: string | null;
}): Promise<DeliveryPageDataDto> {
  const todayIst = getIstDateString();
  const serviceDate =
    params.serviceDate && /^\d{4}-\d{2}-\d{2}$/.test(params.serviceDate)
      ? params.serviceDate
      : todayIst;

  const raw = await listDeliveryGroupsRaw({
    serviceDate,
    outletId: params.outletId,
  });

  const groups: DeliveryGroupDto[] = raw.groups.map((g) => {
    const latestBooking = [...g.delivery_bookings].sort((a, b) =>
      b.created_at.localeCompare(a.created_at),
    )[0];

    const groupEvents = latestBooking
      ? raw.events.filter((e) => e.delivery_booking_id === latestBooking.id)
      : [];

    const firstOrderId = g.delivery_group_items[0]?.meal_order_id ?? null;
    const ticket = firstOrderId
      ? raw.tickets.find((t) => t.meal_order_id === firstOrderId)
      : null;

    const mealCount = g.delivery_group_items.length || 1;
    const slotLabel = capitalize(g.dispatch_slot);
    const uiStatus = mapStatus(g.status);

    const history: StatusHistoryItemDto[] = groupEvents.map((e) => ({
      label: e.event_type.replace(/\./g, " "),
      time: formatIstTime(e.event_time),
      tone: e.mapped_status === "failed" ? "red" : "green",
    }));

    if (history.length === 0) {
      history.push({
        label: uiStatus === "Ready" ? "Prepared and ready to book" : `Status: ${uiStatus}`,
        time: formatIstTime(g.created_at),
        tone: uiStatus === "Failed" ? "red" : "green",
      });
    }

    return {
      id: g.id,
      displayCode: `DG-${g.id.slice(0, 4).toUpperCase()}`,
      orderCode: firstOrderId ? `O-${firstOrderId.slice(0, 5).toUpperCase()}` : "—",
      customer: g.customers?.full_name ?? "Customer",
      area: g.drop_snapshot?.locality ?? g.outlets?.name ?? "—",
      mealsSummary: `${slotLabel} · ${mealCount} meal${mealCount === 1 ? "" : "s"}`,
      slot: slotLabel,
      mode: g.delivery_mode === "consolidated" ? "Consolidated" : "Separate",
      bookingRef: latestBooking?.provider_booking_id ?? "Not booked",
      riderName: latestBooking?.rider_name ?? null,
      riderPhone: latestBooking?.rider_phone ?? null,
      status: uiStatus,
      ticketCode: ticket ? `T-${ticket.id.slice(0, 4).toUpperCase()}` : null,
      history,
    };
  });

  return {
    serviceDate,
    serviceDateLabel:
      serviceDate === todayIst
        ? `Today, ${formatShortIstDate(serviceDate)}`
        : formatShortIstDate(serviceDate),
    groups,
  };
}
