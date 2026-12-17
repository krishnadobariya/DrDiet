import fs from "node:fs";
import path from "node:path";
import { describe, expect, it } from "vitest";

const MIGRATIONS_DIR = path.resolve(process.cwd(), "supabase/migrations");

function readMigrations(): string {
  const files = fs
    .readdirSync(MIGRATIONS_DIR)
    .filter((f) => f.endsWith(".sql"))
    .sort();
  return files.map((f) => fs.readFileSync(path.join(MIGRATIONS_DIR, f), "utf8")).join("\n");
}

describe("Database migrations, RLS & security invariants", () => {
  const allSql = readMigrations();

  it("enables ROW LEVEL SECURITY on every created table", () => {
    const createMatches = [...allSql.matchAll(/CREATE TABLE public\.([a-z_]+)/g)].map((m) => m[1]);
    expect(createMatches.length).toBeGreaterThan(40);

    for (const table of createMatches) {
      const rlsRegex = new RegExp(`ALTER TABLE public\\.${table} ENABLE ROW LEVEL SECURITY;`);
      expect(allSql, `Missing RLS enable on table: ${table}`).toMatch(rlsRegex);
    }
  });

  it("revokes direct RPC execution from PUBLIC, anon, and authenticated", () => {
    const rpcs = [
      "post_wallet_transaction",
      "approve_cancellation_request",
      "activate_subscription_from_payment",
      "generate_daily_orders_for_date",
    ];
    for (const fn of rpcs) {
      const revokeRegex = new RegExp(`REVOKE ALL ON FUNCTION public\\.${fn}\\([^)]+\\) FROM PUBLIC, anon, authenticated;`);
      expect(allSql, `Missing REVOKE on RPC: ${fn}`).toMatch(revokeRegex);
    }
  });

  it("never grants UPDATE or DELETE on immutable ledger and audit tables to authenticated/anon", () => {
    const immutableTables = [
      "wallet_transactions",
      "subscription_entitlement_ledger",
      "audit_logs",
      "order_status_events",
      "delivery_events",
      "subscription_pricing_snapshots",
    ];
    for (const table of immutableTables) {
      const badGrant = new RegExp(`GRANT[^;]*(UPDATE|DELETE)[^;]*ON[^;]*${table}`, "i");
      expect(allSql, `Immutable table ${table} must not grant UPDATE/DELETE`).not.toMatch(badGrant);
    }
  });

  it("defines AC-21 customer isolation policies on delivery, order, subscription, and wallet tables", () => {
    expect(allSql).toContain('CREATE POLICY "customer_own_delivery_groups" ON public.delivery_groups');
    expect(allSql).toContain('CREATE POLICY "customer_own_orders" ON public.meal_orders');
    expect(allSql).toContain('CREATE POLICY "customer_own_subscriptions" ON public.subscriptions');
    expect(allSql).toContain('CREATE POLICY "customer_own_wallet_tx" ON public.wallet_transactions');
  });

  it("defines AC-22 security audit logging and server-side permission checks", () => {
    const authServicePath = path.resolve(process.cwd(), "src/services/authorization.service.ts");
    const authService = fs.readFileSync(authServicePath, "utf8");
    expect(authService).toContain("logDeniedSecurityAction");
    expect(authService).toContain('from("audit_logs").insert');
    expect(authService).toContain('throw new AppError("FORBIDDEN"');
  });
});
