import "server-only";
import { MealModel, type MealSummary, type UpsertMealInput } from "@/models/meal.model";
import { requireStaffPermission } from "@/services/authorization.service";
import { createSupabaseAdminClient } from "@/lib/supabase/admin";
import { recommendMeals, type RecommendationCriteria } from "@/services/recommendation.service";

export const MealService = {
  async listPublicCatalogue(filters?: {
    search?: string;
    categorySlug?: string;
    dietSlug?: string;
    recommendation?: RecommendationCriteria;
  }) {
    const allMeals = await MealModel.listActiveMeals();

    let filtered = allMeals;
    if (filters?.search) {
      const q = filters.search.trim().toLowerCase();
      filtered = filtered.filter(
        (m) => m.name.toLowerCase().includes(q) || m.description.toLowerCase().includes(q)
      );
    }
    if (filters?.categorySlug) {
      filtered = filtered.filter((m) => m.category.slug === filters.categorySlug);
    }
    if (filters?.dietSlug) {
      filtered = filtered.filter((m) => m.diet.slug === filters.dietSlug);
    }

    if (filters?.recommendation) {
      return recommendMeals(filtered, filters.recommendation);
    }

    return {
      recommended: filtered.map((meal) => ({
        meal,
        score: 0,
        matchReasons: [],
        nutritionImpactNote: null,
      })),
      noEligibleMeal: filtered.length === 0,
      blockedReason: filtered.length === 0 ? "No meals match your search filters." : undefined,
      nextActions: filtered.length === 0 ? ["Clear your search or filters to see all meals."] : undefined,
    };
  },

  async getPublicMealDetail(mealId: string, excludedAllergenIds: string[] = []): Promise<{
    meal: MealSummary | null;
    compatibleSwaps: MealSummary[];
  }> {
    const meal = await MealModel.getActiveMealById(mealId);
    if (!meal) {
      return { meal: null, compatibleSwaps: [] };
    }

    const allActive = await MealModel.listActiveMeals();
    const rec = recommendMeals(
      allActive.filter((m) => m.id !== meal.id),
      {
        excludedAllergenIds,
        categorySlug: meal.category.slug,
      }
    );

    return {
      meal,
      compatibleSwaps: rec.recommended.slice(0, 4).map((r) => r.meal),
    };
  },

  async listAdminMeals(actorUserId: string) {
    await requireStaffPermission({
      userId: actorUserId,
      permission: "catalogue.manage",
      entityType: "meal",
      entityId: "list",
    });

    const [meals, options] = await Promise.all([
      MealModel.listAllMealsAdmin(),
      MealModel.getCatalogueOptions(),
    ]);

    return { meals, options };
  },

  async createAdminMeal(actorUserId: string, input: UpsertMealInput): Promise<{ id: string }> {
    const staff = await requireStaffPermission({
      userId: actorUserId,
      permission: "catalogue.manage",
      entityType: "meal",
      entityId: input.code,
    });

    const mealId = await MealModel.createMeal(input);

    const admin = createSupabaseAdminClient();
    await admin.from("audit_logs").insert({
      actor_id: actorUserId,
      actor_role: staff.roles.join(","),
      action: "meal.create",
      entity_type: "meal",
      entity_id: mealId,
      reason: "Admin created meal",
      after_state: input,
    });

    return { id: mealId };
  },

  async setMealStatus(
    actorUserId: string,
    mealId: string,
    status: "draft" | "active" | "archived",
    reason: string
  ): Promise<void> {
    const staff = await requireStaffPermission({
      userId: actorUserId,
      permission: "catalogue.manage",
      entityType: "meal",
      entityId: mealId,
    });

    await MealModel.updateMealStatus(mealId, status);

    const admin = createSupabaseAdminClient();
    await admin.from("audit_logs").insert({
      actor_id: actorUserId,
      actor_role: staff.roles.join(","),
      action: `meal.status.${status}`,
      entity_type: "meal",
      entity_id: mealId,
      reason,
      after_state: { status },
    });
  },
};
