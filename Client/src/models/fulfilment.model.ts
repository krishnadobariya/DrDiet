import "server-only";
import { z } from "zod";
import { createSupabaseAdminClient } from "@/lib/supabase/admin";
import { createSupabaseServerClient } from "@/lib/supabase/server";

export const ORDER_STATUS_VALUES = [
  "scheduled",
  "confirmed",
  "locked",
  "in_preparation",
  "prepared",
  "dispatched",
  "delivered",
  "skipped",
  "cancelled",
  "failed_delivery",
] as const;

export type OrderStatus = (typeof ORDER_STATUS_VALUES)[number];

export const ALLOWED_ORDER_TRANSITIONS: Record<OrderStatus, OrderStatus[]> = {
  scheduled: ["confirmed", "locked", "in_preparation", "skipped", "cancelled"],
  confirmed: ["locked", "in_preparation", "skipped", "cancelled"],
  locked: ["in_preparation", "cancelled"],
  in_preparation: ["prepared", "cancelled"],
  prepared: ["dispatched", "cancelled"],
  dispatched: ["delivered", "failed_delivery"],
  delivered: [],
  skipped: [],
  cancelled: [],
  failed_delivery: ["dispatched", "cancelled"],
};

export const adminUpdateOrderSchema = z.object({
  status: z.enum(ORDER_STATUS_VALUES).optional(),
  deliveryPartnerName: z.string().trim().min(2).max(80).optional(),
  deliveryPartnerPhone: z
    .string()
    .trim()
    .regex(/^[0-9+\-\s]{10,15}$/, "Invalid partner phone.")
    .optional(),
  reason: z.string().trim().min(3, "Please provide a short reason.").max(250),
});

export interface AdminOrderRow {
  id: string;
  customerId: string;
  subscriptionId: string;
  serviceDate: string;
  mealSlot: string;
  status: string;
  mealName: string | null;
  deliveryPartnerName: string | null;
  deliveryPartnerPhone: string | null;
}

export interface OrderPartnerDetails {
  partnerName: string | null;
  partnerPhone: string | null;
  deliveryInstructions: string | null;
}

export const FulfilmentModel = {
  async listOrdersAdmin(statusFilter?: string): Promise<AdminOrderRow[]> {
    const admin = createSupabaseAdminClient();
    let query = admin
      .from("meal_orders")
      .select(
        "id, customer_id, subscription_id, service_date, meal_slot, status, delivery_partner_name, delivery_partner_phone, meals(name)"
      )
      .order("service_date", { ascending: true })
      .limit(100);

    if (statusFilter && ORDER_STATUS_VALUES.includes(statusFilter as OrderStatus)) {
      query = query.eq("status", statusFilter);
    }

    const { data, error } = await query;
    if (error || !data) return [];

    return data.map((row) => {
      const mealObj = Array.isArray(row.meals) ? row.meals[0] : row.meals;
      return {
        id: row.id,
        customerId: row.customer_id,
        subscriptionId: row.subscription_id,
        serviceDate: row.service_date,
        mealSlot: row.meal_slot,
        status: row.status,
        mealName: (mealObj as { name?: string } | null)?.name ?? null,
        deliveryPartnerName: (row.delivery_partner_name as string | null) ?? null,
        deliveryPartnerPhone: (row.delivery_partner_phone as string | null) ?? null,
      };
    });
  },

  async getOrderForAdmin(orderId: string): Promise<{ id: string; status: OrderStatus } | null> {
    const admin = createSupabaseAdminClient();
    const { data, error } = await admin
      .from("meal_orders")
      .select("id, status")
      .eq("id", orderId)
      .maybeSingle();

    if (error || !data) return null;
    return { id: data.id, status: data.status as OrderStatus };
  },

  async updateOrderAdmin(
    orderId: string,
    patch: {
      status?: OrderStatus;
      deliveryPartnerName?: string;
      deliveryPartnerPhone?: string;
    }
  ): Promise<void> {
    const admin = createSupabaseAdminClient();
    const updateData: Record<string, unknown> = {
      status_updated_at: new Date().toISOString(),
    };
    if (patch.status) updateData.status = patch.status;
    if (patch.deliveryPartnerName !== undefined) {
      updateData.delivery_partner_name = patch.deliveryPartnerName;
    }
    if (patch.deliveryPartnerPhone !== undefined) {
      updateData.delivery_partner_phone = patch.deliveryPartnerPhone;
    }

    const { error } = await admin.from("meal_orders").update(updateData).eq("id", orderId);
    if (error) {
      throw new Error(error.message);
    }
  },

  async getOrderPartnerDetails(orderId: string): Promise<OrderPartnerDetails> {
    const supabase = await createSupabaseServerClient();
    const { data, error } = await supabase
      .from("meal_orders")
      .select("delivery_partner_name, delivery_partner_phone, delivery_instructions")
      .eq("id", orderId)
      .maybeSingle();

    if (error || !data) {
      return {
        partnerName: null,
        partnerPhone: null,
        deliveryInstructions: null,
      };
    }

    return {
      partnerName: (data.delivery_partner_name as string | null) ?? null,
      partnerPhone: (data.delivery_partner_phone as string | null) ?? null,
      deliveryInstructions: (data.delivery_instructions as string | null) ?? null,
    };
  },
};
