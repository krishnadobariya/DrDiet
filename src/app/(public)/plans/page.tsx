import React from "react";
import { createSupabaseServerClient } from "@/lib/supabase/server";
import { MealModel } from "@/models/meal.model";
import { PlanBuilderView } from "@/views/PlanBuilderView";
import { getTomorrowIstDate } from "@/lib/time";

export const dynamic = "force-dynamic";

export default async function PlansPage() {
  const supabase = await createSupabaseServerClient();
  const [
    { data: goals },
    { data: diets },
    { data: allergens },
    { data: cuisines },
    { data: ingredients },
    meals,
  ] = await Promise.all([
    supabase.from("nutrition_goals").select("id, slug, name").eq("is_active", true).order("name"),
    supabase.from("dietary_preferences").select("id, slug, name").eq("is_active", true).order("name"),
    supabase.from("allergens").select("id, code, name").eq("is_active", true).order("name"),
    supabase.from("cuisines").select("id, slug, name").eq("is_active", true).order("name"),
    supabase.from("ingredients").select("id, name").order("name"),
    MealModel.listActiveMeals(),
  ]);

  return (
    <PlanBuilderView
      goals={(goals ?? []) as Array<{ id: string; slug: string; name: string }>}
      diets={(diets ?? []) as Array<{ id: string; slug: string; name: string }>}
      allergens={(allergens ?? []) as Array<{ id: string; code: string; name: string }>}
      cuisines={(cuisines ?? []) as Array<{ id: string; slug: string; name: string }>}
      ingredients={(ingredients ?? []) as Array<{ id: string; name: string }>}
      meals={meals}
      defaultStartDate={getTomorrowIstDate()}
    />
  );
}
