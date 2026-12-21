import "server-only";
import { z } from "zod";
import { getCurrentUser, requireAuthenticatedUser } from "@/lib/auth/session";
import { upsertMealSchema } from "@/models/meal.model";
import { ProfileService } from "@/services/profile.service";
import { MealService } from "@/services/meal.service";
import { AppError, toErrorResponse } from "@/lib/errors";

const idSchema = z
  .string()
  .regex(/^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/i, "Invalid meal ID.");
const statusSchema = z.object({
  status: z.enum(["draft", "active", "archived"]),
  reason: z.string().trim().min(3, "Please enter a short reason.").max(250),
});

export const MealController = {
  async listPublicMeals(query?: { search?: string; category?: string; diet?: string }) {
    try {
      const user = await getCurrentUser();
      let recommendation;

      if (user) {
        const profileBundle = await ProfileService.getProfile(user.id, user.email);
        recommendation = {
          goalId: profileBundle.profile.goalId,
          dietaryPreferenceId: profileBundle.profile.dietaryPreferenceId,
          spiceLevel: profileBundle.profile.spiceLevel,
          excludedAllergenIds: profileBundle.selectedAllergenIds,
        };
      }

      const result = await MealService.listPublicCatalogue({
        search: query?.search,
        categorySlug: query?.category,
        dietSlug: query?.diet,
        recommendation,
      });

      return { status: 200, body: { ok: true, data: result } };
    } catch (error) {
      return toErrorResponse(error);
    }
  },

  async getPublicMeal(rawIdOrSlug: string) {
    try {
      const trimmed = rawIdOrSlug.trim();
      if (!trimmed || !/^[a-z0-9-]+$/i.test(trimmed)) {
        throw new AppError("VALIDATION_ERROR", "Invalid meal identifier.");
      }

      const user = await getCurrentUser();
      let excludedAllergenIds: string[] = [];
      if (user) {
        const profileBundle = await ProfileService.getProfile(user.id, user.email);
        excludedAllergenIds = profileBundle.selectedAllergenIds;
      }

      const detail = await MealService.getPublicMealDetail(trimmed, excludedAllergenIds);
      if (!detail.meal) {
        throw new AppError("NOT_FOUND", "Meal not found.");
      }

      return { status: 200, body: { ok: true, data: detail } };
    } catch (error) {
      return toErrorResponse(error);
    }
  },

  async listAdminMeals() {
    try {
      const user = await requireAuthenticatedUser();
      const data = await MealService.listAdminMeals(user.id);
      return { status: 200, body: { ok: true, data } };
    } catch (error) {
      return toErrorResponse(error);
    }
  },

  async createAdminMeal(rawBody: unknown) {
    try {
      const user = await requireAuthenticatedUser();
      const parsed = upsertMealSchema.safeParse(rawBody);
      if (!parsed.success) {
        throw new AppError("VALIDATION_ERROR", parsed.error.issues[0]?.message ?? "Invalid meal data.");
      }
      const created = await MealService.createAdminMeal(user.id, parsed.data);
      return { status: 201, body: { ok: true, data: created } };
    } catch (error) {
      return toErrorResponse(error);
    }
  },

  async updateAdminMealStatus(rawId: string, rawBody: unknown) {
    try {
      const user = await requireAuthenticatedUser();
      const parsedId = idSchema.safeParse(rawId);
      if (!parsedId.success) {
        throw new AppError("VALIDATION_ERROR", "Invalid meal ID.");
      }
      const parsedBody = statusSchema.safeParse(rawBody);
      if (!parsedBody.success) {
        throw new AppError("VALIDATION_ERROR", parsedBody.error.issues[0]?.message ?? "Invalid status.");
      }

      await MealService.setMealStatus(
        user.id,
        parsedId.data,
        parsedBody.data.status,
        parsedBody.data.reason
      );
      return { status: 200, body: { ok: true } };
    } catch (error) {
      return toErrorResponse(error);
    }
  },
};
