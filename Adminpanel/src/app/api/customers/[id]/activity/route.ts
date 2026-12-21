import { NextRequest, NextResponse } from "next/server";
import { createSupabaseAdminClient } from "@/lib/supabase/admin";
import { uuidLikeSchema } from "@/lib/validation";

export const dynamic = "force-dynamic";

export async function GET(
  _request: NextRequest,
  context: { params: Promise<{ id: string }> },
) {
  try {
    const { id } = await context.params;
    const idCheck = uuidLikeSchema.safeParse(id);
    if (!idCheck.success) {
      return NextResponse.json({ error: "Invalid customer ID" }, { status: 400 });
    }

    const supabase = createSupabaseAdminClient();
    const customerId = idCheck.data;

    const [ordersRes, walletRes] = await Promise.all([
      supabase
        .from("meal_orders")
        .select(
          "id, service_date, meal_slot, status, outlets ( name ), meal_selections ( meal_snapshot )",
        )
        .eq("customer_id", customerId)
        .order("service_date", { ascending: false })
        .limit(30),
      supabase
        .from("wallets")
        .select("id")
        .eq("customer_id", customerId)
        .maybeSingle(),
    ]);

    if (ordersRes.error) throw new Error(ordersRes.error.message);
    if (walletRes.error) throw new Error(walletRes.error.message);

    let walletTransactions: Array<{
      id: string;
      direction: "credit" | "debit";
      amount_paise: number;
      source: string;
      reason: string;
      created_at: string;
    }> = [];
    let walletBalancePaise = 0;

    if (walletRes.data?.id) {
      const { data: txData, error: txErr } = await supabase
        .from("wallet_transactions")
        .select("id, direction, amount_paise, source, reason, created_at")
        .eq("wallet_id", walletRes.data.id)
        .order("created_at", { ascending: false })
        .limit(50);
      if (txErr) throw new Error(txErr.message);

      walletTransactions = (txData ?? []) as typeof walletTransactions;
      for (const tx of walletTransactions) {
        walletBalancePaise =
          tx.direction === "credit"
            ? walletBalancePaise + tx.amount_paise
            : walletBalancePaise - tx.amount_paise;
      }
      walletBalancePaise = Math.max(0, walletBalancePaise);
    }

    const orders = (ordersRes.data ?? []).map((o) => {
      const row = o as unknown as {
        id: string;
        service_date: string;
        meal_slot: string;
        status: string;
        outlets: { name: string } | null;
        meal_selections:
          | { meal_snapshot: { name?: string } | null }
          | Array<{ meal_snapshot: { name?: string } | null }>
          | null;
      };
      const sel = Array.isArray(row.meal_selections)
        ? row.meal_selections[0]
        : row.meal_selections;
      return {
        id: row.id,
        serviceDate: row.service_date,
        mealSlot: row.meal_slot,
        status: row.status,
        outletName: row.outlets?.name ?? "Kitchen",
        mealName: sel?.meal_snapshot?.name ?? "Scheduled Meal",
      };
    });

    return NextResponse.json(
      {
        orders,
        walletBalancePaise,
        walletTransactions,
      },
      { headers: { "Cache-Control": "no-store" } },
    );
  } catch (error) {
    const message = error instanceof Error ? error.message : "Failed to load customer activity";
    return NextResponse.json({ error: message }, { status: 500 });
  }
}
