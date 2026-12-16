import { NextResponse, type NextRequest } from "next/server";
import { z } from "zod";
import { getCurrentUser } from "@/lib/auth/session";
import { createSupabaseAdminClient } from "@/lib/supabase/admin";
import { AppError, toErrorResponse } from "@/lib/errors";

const savePlanPrefsSchema = z.object({
  goalId: z.string().uuid().nullable().optional(),
  dietStyle: z.enum(["balanced", "low_carb", "high_protein"]).optional(),
  dietaryPreferenceId: z.string().uuid().nullable().optional(),
  allergenIds: z.array(z.string().uuid()).default([]),
  proteins: z.array(z.string()).default([]),
  cuisines: z.array(z.string()).default([]),
  dislikedIngredients: z.array(z.string().uuid()).default([]),
  mealSlots: z.array(z.string()).min(1).default(["breakfast", "lunch"]),
  serveQuantity: z.number().int().min(1).max(3).default(1),
  spiceLevel: z.enum(["mild", "medium", "spicy"]).default("medium"),
});

export async function POST(request: NextRequest) {
  try {
    const user = await getCurrentUser();
    const body = await request.json().catch(() => ({}));
    const parsed = savePlanPrefsSchema.safeParse(body);

    if (!parsed.success) {
      throw new AppError("VALIDATION_ERROR", parsed.error.issues[0]?.message ?? "Invalid plan preferences.");
    }

    if (!user) {
      return NextResponse.json({ ok: true, savedToDb: false });
    }

    const admin = createSupabaseAdminClient();
    const nowIso = new Date().toISOString();

    await admin.from("customers").upsert(
      {
        id: user.id,
        phone: user.phone,
        email: user.email,
        full_name: `Customer ${user.phone?.slice(-4) ?? ""}`.trim(),
      },
      { onConflict: "id", ignoreDuplicates: true }
    );

    await admin.from("customer_profiles").upsert(
      {
        customer_id: user.id,
        goal_id: parsed.data.goalId ?? null,
        dietary_preference_id: parsed.data.dietaryPreferenceId ?? null,
        spice_level: parsed.data.spiceLevel,
        updated_at: nowIso,
      },
      { onConflict: "customer_id" }
    );

    await admin.from("customer_allergens").delete().eq("customer_id", user.id);
    if (parsed.data.allergenIds.length > 0) {
      await admin.from("customer_allergens").insert(
        parsed.data.allergenIds.map((allergenId) => ({
          customer_id: user.id,
          allergen_id: allergenId,
        }))
      );
    }

    await admin.from("customer_preferences").upsert(
      {
        customer_id: user.id,
        preferred_cuisines: parsed.data.cuisines,
        disliked_ingredients: parsed.data.dislikedIngredients,
        updated_at: nowIso,
      },
      { onConflict: "customer_id" }
    );

    return NextResponse.json({ ok: true, savedToDb: true });
  } catch (error) {
    const err = toErrorResponse(error);
    return NextResponse.json(err.body, { status: err.status });
  }
}
