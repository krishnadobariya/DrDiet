import "server-only";
import { z } from "zod";
import { createSupabaseServerClient } from "@/lib/supabase/server";
import { uuidLikeSchema } from "@/lib/validation";
import { softDeleteCustomerInDb, updateCustomerStatusInDb } from "@/models/customers.model";
import { getCustomersList } from "@/services/customers.service";

const outletQuerySchema = z.object({
  outletId: uuidLikeSchema.nullable().optional(),
});

const statusUpdateSchema = z.object({
  customerId: uuidLikeSchema,
  action: z.enum(["suspend", "reactivate", "inactive", "delete"]),
  reason: z.string().trim().min(1, "A reason is required for the audit log").max(500),
});

async function getOptionalAdminUserId(): Promise<string | null> {
  try {
    const supabase = await createSupabaseServerClient();
    const { data } = await supabase.auth.getUser();
    return data.user?.id ?? null;
  } catch {
    return null;
  }
}

export async function handleListCustomers(rawOutletId: string | null) {
  const parsed = outletQuerySchema.safeParse({
    outletId: rawOutletId && rawOutletId !== "all" ? rawOutletId : null,
  });
  const outletId = parsed.success ? (parsed.data.outletId ?? null) : null;
  return getCustomersList(outletId);
}

export async function handleCustomerStatusUpdate(body: unknown) {
  const parsed = statusUpdateSchema.safeParse(body);
  if (!parsed.success) {
    throw new Error(parsed.error.issues[0]?.message ?? "Invalid customer status payload");
  }
  const adminId = await getOptionalAdminUserId();
  if (parsed.data.action === "delete") {
    return softDeleteCustomerInDb({
      customerId: parsed.data.customerId,
      reason: parsed.data.reason,
      adminId,
    });
  }
  const nextStatus =
    parsed.data.action === "suspend"
      ? "suspended"
      : parsed.data.action === "inactive"
        ? "inactive"
        : "active";
  return updateCustomerStatusInDb({
    customerId: parsed.data.customerId,
    status: nextStatus,
    reason: parsed.data.reason,
    adminId,
  });
}
