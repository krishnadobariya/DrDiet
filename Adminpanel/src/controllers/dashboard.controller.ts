import "server-only";
import { z } from "zod";
import { uuidLikeSchema } from "@/lib/validation";
import { getDashboardOverview } from "@/services/dashboard.service";
import { getDynamicRolesAndStaff } from "@/services/roles.service";
import { fetchPendingCancellationsCount, listActiveOutlets } from "@/models/dashboard.model";

const outletQuerySchema = z.object({
  outletId: uuidLikeSchema.nullable().optional(),
});

export async function handleGetDashboard(rawOutletId: string | null) {
  const parsed = outletQuerySchema.safeParse({
    outletId: rawOutletId && rawOutletId !== "all" ? rawOutletId : null,
  });
  const outletId = parsed.success ? (parsed.data.outletId ?? null) : null;
  return getDashboardOverview(outletId);
}

export async function handleGetShellMeta() {
  const [outlets, pendingCancellations, roleData] = await Promise.all([
    listActiveOutlets(),
    fetchPendingCancellationsCount(null),
    getDynamicRolesAndStaff(),
  ]);
  return {
    outlets,
    pendingCancellations,
    roles: roleData.roles,
    staffUsers: roleData.staffUsers,
  };
}
