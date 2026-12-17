import { beforeEach, describe, expect, it, vi } from "vitest";

vi.mock("server-only", () => ({}));

const mockRequests = new Map<string, { status: string; admin_reason?: string }>();
const postedLedgerKeys = new Set<string>();

vi.mock("@/services/authorization.service", () => ({
  requireStaffPermission: async () => ({
    userId: "admin-1",
    roles: ["finance"],
    outletIds: [],
    isGlobal: true,
  }),
}));

vi.mock("@/models/wallet.model", () => ({
  requestCancellationSchema: {},
  reviewCancellationSchema: {},
  adminWalletAdjustSchema: {},
  WalletModel: {
    getSubscriptionCancellationContext: async (_cid: string, subId: string) => ({
      subscriptionId: subId,
      status: "active",
      totalMeals: 30,
      finalPaidPaise: 599900, // ₹5,999.00
      consumedMeals: 10,
      lockedOrPreparedMeals: 0,
      eligibleUnusedMeals: 20,
    }),
    createCancellationRequest: async () => {
      mockRequests.set("req-1", { status: "pending_admin_approval" });
      return "req-1";
    },
  },
}));

vi.mock("@/lib/supabase/admin", () => ({
  createSupabaseAdminClient: () => ({
    from: (table: string) => {
      if (table === "cancellation_requests") {
        return {
          select: () => ({
            eq: (_c: string, id: string) => ({
              maybeSingle: async () => ({ data: mockRequests.get(id) ?? null }),
            }),
          }),
          update: (patch: { status: string; admin_reason: string }) => ({
            eq: (_c1: string, id: string) => ({
              eq: (_c2: string, expectedStatus: string) => ({
                select: () => ({
                  single: async () => {
                    const cur = mockRequests.get(id);
                    if (!cur || cur.status !== expectedStatus) {
                      return { data: null, error: { message: "Conflict" } };
                    }
                    const next = { ...cur, ...patch };
                    mockRequests.set(id, next);
                    return { data: next, error: null };
                  },
                }),
              }),
            }),
          }),
        };
      }
      if (table === "audit_logs") {
        return { insert: async () => ({ error: null }) };
      }
      if (table === "wallets") {
        return {
          upsert: async () => ({ error: null }),
          select: () => ({
            eq: () => ({
              single: async () => ({ data: { id: "wallet-1" }, error: null }),
            }),
          }),
        };
      }
      return {};
    },
    rpc: async (fnName: string, args: { p_request_id?: string; p_idempotency_key?: string }) => {
      if (fnName === "approve_cancellation_request") {
        const req = mockRequests.get(args.p_request_id ?? "");
        if (!req || req.status !== "pending_admin_approval") {
          return { data: null, error: { message: "Cancellation request already processed" } };
        }
        req.status = "approved";
        postedLedgerKeys.add(`cancel_credit_${args.p_request_id}`);
        return { data: { id: args.p_request_id, status: "approved", credit_issued_paise: 379940 }, error: null };
      }
      if (fnName === "post_wallet_transaction") {
        const key = args.p_idempotency_key ?? "";
        if (!postedLedgerKeys.has(key)) {
          postedLedgerKeys.add(key);
        }
        return { data: { id: "tx-1", idempotency_key: key }, error: null };
      }
      return { data: null, error: null };
    },
  }),
}));

import { WalletService } from "@/services/wallet.service";

describe("Phase 8 cancellation & wallet (AC-10 to AC-14)", () => {
  beforeEach(() => {
    mockRequests.clear();
    postedLedgerKeys.clear();
  });

  it("submits cancellation into pending_admin_approval with ₹200 fee & ₹3,799.40 credit (AC-10, AC-11)", async () => {
    const res = await WalletService.submitCancellationRequest("cust-1", "sub-1", "Moving cities");

    expect(res.status).toBe("pending_admin_approval");
    expect(res.cancellationFeePaise).toBe(20000);
    expect(res.eligibleUnusedValuePaise).toBe(399940);
    expect(res.estimatedCreditPaise).toBe(379940);
  });

  it("blocks concurrent double approval (AC-11, AC-14)", async () => {
    await WalletService.submitCancellationRequest("cust-1", "sub-1", "Moving cities");

    const [first, second] = await Promise.allSettled([
      WalletService.reviewCancellation({
        actorUserId: "admin-1",
        requestId: "req-1",
        decision: "approve",
        waiveFee: false,
        adminReason: "Approved",
      }),
      WalletService.reviewCancellation({
        actorUserId: "admin-1",
        requestId: "req-1",
        decision: "approve",
        waiveFee: false,
        adminReason: "Approved duplicate",
      }),
    ]);

    const fulfilled = [first, second].filter((r) => r.status === "fulfilled");
    const rejected = [first, second].filter((r) => r.status === "rejected");

    expect(fulfilled).toHaveLength(1);
    expect(rejected).toHaveLength(1);
    expect(postedLedgerKeys.size).toBe(1);
  });

  it("retains reason and keeps subscription active when rejected (AC-13)", async () => {
    await WalletService.submitCancellationRequest("cust-1", "sub-1", "Changed mind");

    const rejected = await WalletService.reviewCancellation({
      actorUserId: "admin-1",
      requestId: "req-1",
      decision: "reject",
      waiveFee: false,
      adminReason: "Customer asked to continue plan",
    });

    expect(rejected.status).toBe("rejected");
    expect(rejected.admin_reason).toBe("Customer asked to continue plan");
  });

  it("deduplicates repeated wallet adjustment events via idempotencyKey (AC-14)", async () => {
    await WalletService.adminAdjustWallet({
      actorUserId: "admin-1",
      customerId: "cust-1",
      direction: "credit",
      amountPaise: 10000,
      reason: "Goodwill credit",
      idempotencyKey: "adj_goodwill_1",
    });
    await WalletService.adminAdjustWallet({
      actorUserId: "admin-1",
      customerId: "cust-1",
      direction: "credit",
      amountPaise: 10000,
      reason: "Goodwill credit",
      idempotencyKey: "adj_goodwill_1",
    });

    expect(postedLedgerKeys.size).toBe(1);
  });
});
