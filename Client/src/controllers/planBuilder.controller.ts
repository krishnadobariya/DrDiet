import "server-only";
import { createSupabaseServerClient } from "@/lib/supabase/server";
import { getCurrentUser } from "@/lib/auth/session";
import { MealModel } from "@/models/meal.model";
import { getTomorrowIstDate } from "@/lib/time";

/**
 * Loads active catalogue metadata and meals needed to render PlanBuilderView.
 */
export async function getPlanBuilderPageData() {
  const supabase = await createSupabaseServerClient();
  const [
    { data: goals },
    { data: diets },
    { data: allergens },
    { data: cuisines },
    { data: ingredients },
    meals,
    user,
  ] = await Promise.all([
    supabase.from("nutrition_goals").select("id, slug, name").eq("is_active", true).order("name"),
    supabase.from("dietary_preferences").select("id, slug, name").eq("is_active", true).order("name"),
    supabase.from("allergens").select("id, code, name").eq("is_active", true).order("name"),
    supabase.from("cuisines").select("id, slug, name").eq("is_active", true).order("name"),
    supabase.from("ingredients").select("id, name").order("name"),
    MealModel.listActiveMeals(),
    getCurrentUser(),
  ]);

  let initialContact: {
    isLoggedIn: boolean;
    phone: string;
    fullName: string;
    email: string;
  } | null = null;

  if (user) {
    const { data: customer } = await supabase
      .from("customers")
      .select("full_name, phone, email")
      .eq("id", user.id)
      .maybeSingle();

    const rawPhone = (customer?.phone as string | null) ?? user.phone ?? "";
    const digits = rawPhone.replace(/\D/g, "");
    const phone10 = digits.length > 10 ? digits.slice(-10) : digits;
    const rawEmail = (customer?.email as string | null) ?? user.email ?? "";
    const cleanEmail = rawEmail.endsWith("@phone.drdiet.local") ? "" : rawEmail;

    initialContact = {
      isLoggedIn: true,
      phone: phone10,
      fullName: ((customer?.full_name as string | null) ?? "").trim(),
      email: cleanEmail,
    };
  }

  return {
    goals: (goals ?? []) as Array<{ id: string; slug: string; name: string }>,
    diets: (diets ?? []) as Array<{ id: string; slug: string; name: string }>,
    allergens: (allergens ?? []) as Array<{ id: string; code: string; name: string }>,
    cuisines: (cuisines ?? []) as Array<{ id: string; slug: string; name: string }>,
    ingredients: (ingredients ?? []) as Array<{ id: string; name: string }>,
    meals,
    defaultStartDate: getTomorrowIstDate(),
    initialContact,
  };
}
