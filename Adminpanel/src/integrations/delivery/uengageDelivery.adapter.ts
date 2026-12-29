import "server-only";

export interface UengageLocationDetails {
  name: string;
  contact_number: string;
  address: string;
  city: string;
  latitude: string;
  longitude: string;
}

export interface UengageOrderItem {
  id: string;
  name: string;
  quantity: number;
  price: number;
}

export interface UengageCreateTaskInput {
  vendorOrderId: string;
  customerOrderId: string;
  orderTotalInr: string;
  paid: boolean;
  pickup: UengageLocationDetails;
  drop: UengageLocationDetails;
  items: UengageOrderItem[];
  deliveryOtp?: string;
}

export interface UengageTaskResponse {
  status: string | boolean;
  vendor_order_id?: string;
  taskId?: string;
  message?: string;
  Status_code?: string;
  status_code?: string;
  data?: Record<string, unknown>;
}

export type MappedGroupStatus = "pending" | "ready" | "booked" | "in_transit" | "delivered" | "failed";
export type MappedOrderStatus = "dispatched" | "delivered" | "failed_delivery";

const GROUP_STATUS_RANK: Record<MappedGroupStatus, number> = {
  pending: 0,
  ready: 1,
  booked: 2,
  in_transit: 3,
  failed: 3,
  delivered: 4,
};

export function isTruthyUengageStatus(val: string | boolean | undefined): boolean {
  return val === true || val === "true";
}

export function mapUengageStatusCode(rawCode?: string | null): {
  groupStatus: MappedGroupStatus;
  orderStatus: MappedOrderStatus;
} {
  const code = (rawCode ?? "").trim().toUpperCase();

  if (code === "DELIVERED") {
    return { groupStatus: "delivered", orderStatus: "delivered" };
  }
  if (
    code === "CANCELLED" ||
    code === "FAILED" ||
    code === "RTO" ||
    code === "RTO_DELIVERED" ||
    code === "REJECTED"
  ) {
    return { groupStatus: "failed", orderStatus: "failed_delivery" };
  }
  if (
    code === "DISPATCHED" ||
    code === "PICKED_UP" ||
    code === "OUT_FOR_DELIVERY" ||
    code === "IN_TRANSIT"
  ) {
    return { groupStatus: "in_transit", orderStatus: "dispatched" };
  }
  return { groupStatus: "booked", orderStatus: "dispatched" };
}

/**
 * Prevents delivery status from moving backwards (e.g. never downgrade 'delivered').
 */
export function canTransitionGroupStatus(
  currentStatus: string,
  nextStatus: MappedGroupStatus
): boolean {
  const curr = (currentStatus as MappedGroupStatus) in GROUP_STATUS_RANK
    ? (currentStatus as MappedGroupStatus)
    : "pending";

  if (curr === "delivered") return false;
  if (nextStatus === "delivered") return true;
  if (nextStatus === "failed") return true;
  return GROUP_STATUS_RANK[nextStatus] >= GROUP_STATUS_RANK[curr];
}

export function isUengageEnabled(): boolean {
  return (process.env.DELIVERY_PROVIDER ?? "mock") === "uengage";
}

function getUengageConfig() {
  const baseUrl = (process.env.UENGAGE_BASE_URL ?? "https://riderapi-staging.uengage.in").replace(/\/$/, "");
  const accessToken = process.env.UENGAGE_ACCESS_TOKEN ?? "";
  const storeId = process.env.UENGAGE_STORE_ID ?? "";

  if (!accessToken || !storeId) {
    throw new Error("UENGAGE_ACCESS_TOKEN and UENGAGE_STORE_ID are required when DELIVERY_PROVIDER=uengage.");
  }

  return { baseUrl, accessToken, storeId };
}

async function postUengage<T>(path: string, body: Record<string, unknown>): Promise<T> {
  const { baseUrl, accessToken } = getUengageConfig();
  const res = await fetch(`${baseUrl}${path}`, {
    method: "POST",
    headers: {
      "Content-Type": "application/json",
      "access-token": accessToken,
    },
    body: JSON.stringify(body),
  });

  const data = (await res.json()) as T & { message?: string };
  if (!res.ok) {
    throw new Error(data?.message ?? `uEngage API ${path} failed (HTTP ${res.status}).`);
  }
  return data;
}

export const UengageDeliveryAdapter = {
  async createTask(input: UengageCreateTaskInput): Promise<UengageTaskResponse> {
    const { storeId } = getUengageConfig();
    return postUengage<UengageTaskResponse>("/createTask", {
      storeId,
      pickup_details: input.pickup,
      drop_details: input.drop,
      order_details: {
        order_total: input.orderTotalInr,
        paid: input.paid ? "true" : "false",
        vendor_order_id: input.vendorOrderId,
        order_source: "pos",
        customer_orderId: input.customerOrderId,
      },
      order_items: input.items,
      ...(input.deliveryOtp
        ? {
            authentication: {
              delivery_otp: input.deliveryOtp,
              rto_otp: "true",
            },
          }
        : {}),
    });
  },

  async trackTaskStatus(taskId: string): Promise<UengageTaskResponse> {
    const { storeId } = getUengageConfig();
    return postUengage<UengageTaskResponse>("/trackTaskStatus", {
      storeId,
      taskId,
    });
  },

  async cancelTask(taskId: string): Promise<UengageTaskResponse> {
    const { storeId } = getUengageConfig();
    return postUengage<UengageTaskResponse>("/cancelTask", {
      storeId,
      taskId,
    });
  },

  async getServiceability(params: {
    pickupDetails: Record<string, unknown>;
    dropDetails: Record<string, unknown>;
  }): Promise<Record<string, unknown>> {
    const { storeId } = getUengageConfig();
    return postUengage<Record<string, unknown>>("/getServiceability", {
      store_id: storeId,
      pickupDetails: params.pickupDetails,
      dropDetails: params.dropDetails,
    });
  },
};
