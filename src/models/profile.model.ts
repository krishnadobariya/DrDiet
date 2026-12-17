import "server-only";
import { z } from "zod";
import { createSupabaseServerClient } from "@/lib/supabase/server";

export const updateProfileSchema = z.object({
  fullName: z.string().trim().min(2, "Please enter your full name.").max(100),
  email: z
    .string()
    .trim()
    .email("Please enter a valid email address.")
    .optional()
    .or(z.literal("")),
  phone: z
    .string()
    .trim()
    .regex(/^[0-9+\-\s]{10,15}$/, "Please enter a valid phone number.")
    .optional()
    .or(z.literal("")),
  goalId: z.string().uuid().nullable().optional(),
  dietaryPreferenceId: z.string().uuid().nullable().optional(),
  spiceLevel: z.enum(["mild", "medium", "spicy"]).nullable().optional(),
  allergenIds: z.array(z.string().uuid()).default([]),
  acceptDisclaimer: z.boolean(),
});

export const createAddressSchema = z.object({
  label: z.string().trim().min(1).max(40).default("Home"),
  recipientName: z.string().trim().min(2, "Recipient name is required.").max(100),
  phone: z.string().trim().regex(/^[0-9+\-\s]{10,15}$/, "Please enter a valid phone number."),
  line1: z.string().trim().min(4, "Address line 1 is required.").max(200),
  line2: z.string().trim().max(200).optional(),
  locality: z.string().trim().min(2, "Locality is required.").max(100),
  city: z.string().trim().min(2, "City is required.").max(80),
  state: z.string().trim().min(2, "State is required.").max(80),
  pinCode: z.string().trim().regex(/^\d{6}$/, "PIN code must be 6 digits."),
  landmark: z.string().trim().max(150).optional(),
  instructions: z.string().trim().max(250).optional(),
  isDefault: z.boolean().default(false),
});

export type UpdateProfileInput = z.infer<typeof updateProfileSchema>;
export type CreateAddressInput = z.infer<typeof createAddressSchema>;

export interface ProfileBundle {
  customer: {
    id: string;
    fullName: string;
    email: string | null;
    phone: string | null;
  };
  profile: {
    goalId: string | null;
    dietaryPreferenceId: string | null;
    spiceLevel: "mild" | "medium" | "spicy" | null;
    disclaimerAcceptedAt: string | null;
  };
  selectedAllergenIds: string[];
  addresses: Array<{
    id: string;
    label: string;
    recipientName: string;
    phone: string;
    line1: string;
    line2: string | null;
    locality: string;
    city: string;
    state: string;
    pinCode: string;
    landmark: string | null;
    instructions: string | null;
    isDefault: boolean;
  }>;
  options: {
    goals: Array<{ id: string; slug: string; name: string }>;
    diets: Array<{ id: string; slug: string; name: string }>;
    allergens: Array<{ id: string; code: string; name: string }>;
  };
}

export const ProfileModel = {
  async getBundle(
    userId: string,
    fallbackEmail: string | null,
    fallbackPhone: string | null = null
  ): Promise<ProfileBundle> {
    const supabase = await createSupabaseServerClient();

    const [
      { data: customer },
      { data: profile },
      { data: customerAllergens },
      { data: addresses },
      { data: goals },
      { data: diets },
      { data: allergens },
    ] = await Promise.all([
      supabase.from("customers").select("id, full_name, email, phone").eq("id", userId).maybeSingle(),
      supabase
        .from("customer_profiles")
        .select("goal_id, dietary_preference_id, spice_level, disclaimer_accepted_at")
        .eq("customer_id", userId)
        .maybeSingle(),
      supabase.from("customer_allergens").select("allergen_id").eq("customer_id", userId),
      supabase
        .from("addresses")
        .select(
          "id, label, recipient_name, phone, line1, line2, locality, city, state, pin_code, landmark, instructions, is_default"
        )
        .eq("customer_id", userId)
        .is("deleted_at", null)
        .order("is_default", { ascending: false })
        .order("created_at", { ascending: false }),
      supabase.from("nutrition_goals").select("id, slug, name").eq("is_active", true).order("name"),
      supabase.from("dietary_preferences").select("id, slug, name").eq("is_active", true).order("name"),
      supabase.from("allergens").select("id, code, name").eq("is_active", true).order("name"),
    ]);

    const isSyntheticMobileEmail = fallbackEmail?.endsWith("@phone.drdiet.local") ?? false;
    const displayEmail = customer?.email ?? (isSyntheticMobileEmail ? null : fallbackEmail);
    const displayPhone = customer?.phone ?? fallbackPhone ?? null;
    const defaultName =
      customer?.full_name ??
      (!isSyntheticMobileEmail && fallbackEmail ? fallbackEmail.split("@")[0] : "") ??
      "";

    return {
      customer: {
        id: userId,
        fullName: defaultName,
        email: displayEmail,
        phone: displayPhone,
      },
      profile: {
        goalId: profile?.goal_id ?? null,
        dietaryPreferenceId: profile?.dietary_preference_id ?? null,
        spiceLevel: (profile?.spice_level as "mild" | "medium" | "spicy" | null) ?? null,
        disclaimerAcceptedAt: profile?.disclaimer_accepted_at ?? null,
      },
      selectedAllergenIds: (customerAllergens ?? []).map((row) => row.allergen_id as string),
      addresses: (addresses ?? []).map((a) => ({
        id: a.id as string,
        label: a.label as string,
        recipientName: a.recipient_name as string,
        phone: a.phone as string,
        line1: a.line1 as string,
        line2: (a.line2 as string | null) ?? null,
        locality: a.locality as string,
        city: a.city as string,
        state: a.state as string,
        pinCode: a.pin_code as string,
        landmark: (a.landmark as string | null) ?? null,
        instructions: (a.instructions as string | null) ?? null,
        isDefault: Boolean(a.is_default),
      })),
      options: {
        goals: (goals ?? []) as Array<{ id: string; slug: string; name: string }>,
        diets: (diets ?? []) as Array<{ id: string; slug: string; name: string }>,
        allergens: (allergens ?? []) as Array<{ id: string; code: string; name: string }>,
      },
    };
  },

  async saveProfile(userId: string, email: string | null, input: UpdateProfileInput, disclaimerAcceptedAt: string) {
    const supabase = await createSupabaseServerClient();

    await supabase.from("customers").upsert(
      {
        id: userId,
        full_name: input.fullName,
        email: input.email ? input.email : email,
        phone: input.phone ? input.phone : null,
        updated_at: new Date().toISOString(),
      },
      { onConflict: "id" }
    );

    await supabase.from("customer_profiles").upsert(
      {
        customer_id: userId,
        goal_id: input.goalId ?? null,
        dietary_preference_id: input.dietaryPreferenceId ?? null,
        spice_level: input.spiceLevel ?? null,
        disclaimer_accepted_at: disclaimerAcceptedAt,
        updated_at: new Date().toISOString(),
      },
      { onConflict: "customer_id" }
    );

    await supabase.from("customer_allergens").delete().eq("customer_id", userId);
    if (input.allergenIds.length > 0) {
      await supabase.from("customer_allergens").insert(
        input.allergenIds.map((allergenId) => ({
          customer_id: userId,
          allergen_id: allergenId,
        }))
      );
    }
  },

  async createAddress(userId: string, input: CreateAddressInput): Promise<string> {
    const supabase = await createSupabaseServerClient();

    // Ensure customer row exists before inserting address (FK: addresses.customer_id -> customers.id)
    await supabase.from("customers").upsert(
      {
        id: userId,
        full_name: input.recipientName || "Dr Diet Customer",
        phone: input.phone || null,
      },
      { onConflict: "id", ignoreDuplicates: true }
    );

    if (input.isDefault) {
      await supabase
        .from("addresses")
        .update({ is_default: false })
        .eq("customer_id", userId)
        .is("deleted_at", null);
    }

    const { data, error } = await supabase
      .from("addresses")
      .insert({
        customer_id: userId,
        label: input.label,
        recipient_name: input.recipientName,
        phone: input.phone,
        line1: input.line1,
        line2: input.line2 ?? null,
        locality: input.locality,
        city: input.city,
        state: input.state,
        pin_code: input.pinCode,
        landmark: input.landmark ?? null,
        instructions: input.instructions ?? null,
        is_default: input.isDefault,
      })
      .select("id")
      .single();

    if (error || !data) {
      throw new Error(error?.message ?? "Could not save address.");
    }

    return data.id as string;
  },

  async updateAddress(
    userId: string,
    addressId: string,
    input: CreateAddressInput
  ): Promise<void> {
    const supabase = await createSupabaseServerClient();

    if (input.isDefault) {
      await supabase
        .from("addresses")
        .update({ is_default: false })
        .eq("customer_id", userId)
        .is("deleted_at", null);
    }

    const { error } = await supabase
      .from("addresses")
      .update({
        label: input.label,
        recipient_name: input.recipientName,
        phone: input.phone,
        line1: input.line1,
        line2: input.line2 ?? null,
        locality: input.locality,
        city: input.city,
        state: input.state,
        pin_code: input.pinCode,
        landmark: input.landmark ?? null,
        instructions: input.instructions ?? null,
        is_default: input.isDefault,
      })
      .eq("id", addressId)
      .eq("customer_id", userId);

    if (error) {
      throw new Error(error.message);
    }
  },

  async softDeleteAddress(userId: string, addressId: string): Promise<void> {
    const supabase = await createSupabaseServerClient();
    await supabase
      .from("addresses")
      .update({ deleted_at: new Date().toISOString(), is_default: false })
      .eq("id", addressId)
      .eq("customer_id", userId);
  },
};
