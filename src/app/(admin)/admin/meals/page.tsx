import React from "react";
import { redirect } from "next/navigation";
import { getCurrentUser } from "@/lib/auth/session";
import { MealService } from "@/services/meal.service";
import { AdminMealsView } from "@/views/AdminMealsView";
import { BlockedState } from "@/components/StateBlocks";

export const dynamic = "force-dynamic";

export default async function AdminMealsPage() {
  const user = await getCurrentUser();
  if (!user) {
    redirect("/login?next=/admin/meals");
  }

  let data: Awaited<ReturnType<typeof MealService.listAdminMeals>> | null = null;
  try {
    data = await MealService.listAdminMeals(user.id);
  } catch {
    data = null;
  }

  if (!data) {
    return (
      <BlockedState
        reason="You do not have permission to manage meals."
        nextStep="Sign in with an Operations, Business Admin, or Super Admin account."
      />
    );
  }

  return <AdminMealsView initialMeals={data.meals} options={data.options} />;
}
