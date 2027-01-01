import "server-only";
import crypto from "node:crypto";
import { createSupabaseServerClient } from "@/lib/supabase/server";
import { createSupabaseAdminClient } from "@/lib/supabase/admin";
import { getSmsOtpProvider } from "@/integrations/auth/smsOtp.provider";
import { AppError } from "@/lib/errors";

function normalizeIndianPhone(digits: string): string {
  const clean = digits.replace(/\D/g, "");
  if (clean.length === 10) return `+91${clean}`;
  if (clean.length === 12 && clean.startsWith("91")) return `+${clean}`;
  throw new AppError("VALIDATION_ERROR", "Please enter a valid 10-digit mobile number.");
}

function deriveMobileSessionPassword(phoneE164: string): string {
  const secret = process.env.SUPABASE_SECRET_KEY ?? "dev_secret_fallback";
  return crypto.createHmac("sha256", secret).update(`drdiet_mobile_${phoneE164}`).digest("hex");
}

export const AuthService = {
  /**
   * Twilio-ready Mobile OTP (DEMO static code 111111 in non-production).
   */
  async sendMobileOtp(rawPhone: string): Promise<{ method: "mobile_otp"; phone: string; demo: boolean }> {
    const phoneE164 = normalizeIndianPhone(rawPhone);
    const provider = getSmsOtpProvider();
    const res = await provider.sendOtp(phoneE164);
    return { method: "mobile_otp", phone: phoneE164, demo: res.demo };
  },

  async verifyMobileOtp(params: {
    phone: string;
    token: string;
    fullName?: string;
  }): Promise<{ userId: string; phone: string; isNewUser: boolean; needsCity: boolean }> {
    const phoneE164 = normalizeIndianPhone(params.phone);
    const provider = getSmsOtpProvider();
    const check = await provider.verifyOtp(phoneE164, params.token);

    if (!check.valid) {
      const msg =
        check.attemptsLeft > 0
          ? `Incorrect OTP. ${check.attemptsLeft} attempt${check.attemptsLeft === 1 ? "" : "s"} left.`
          : "Too many wrong attempts. Please resend a new OTP.";
      throw new AppError("UNAUTHORIZED", msg, { attemptsLeft: check.attemptsLeft });
    }

    const admin = createSupabaseAdminClient();
    const syntheticEmail = `mobile_${phoneE164.replace("+", "")}@phone.drdiet.local`;
    const sessionPassword = deriveMobileSessionPassword(phoneE164);

    // Check if customer already exists in public.customers by phone
    const { data: existingCustomer, error: custLookupErr } = await admin
      .from("customers")
      .select("id, city")
      .eq("phone", phoneE164)
      .maybeSingle();

    const { data: existingList } = await admin.auth.admin.listUsers({ perPage: 1000 });
    const existingAuthUser = existingList?.users.find(
      (u) => u.phone === phoneE164 || u.email === syntheticEmail
    );

    const isNewUser = custLookupErr ? !existingAuthUser : !existingCustomer;

    let userId: string;
    if (!existingAuthUser) {
      const { data: created, error: createErr } = await admin.auth.admin.createUser({
        email: syntheticEmail,
        phone: phoneE164,
        password: sessionPassword,
        email_confirm: true,
        phone_confirm: true,
      });
      if (createErr || !created.user) {
        throw new AppError("INTERNAL_ERROR", createErr?.message ?? "Could not create user.");
      }
      userId = created.user.id;
    } else {
      userId = existingAuthUser.id;
      await admin.auth.admin.updateUserById(userId, {
        password: sessionPassword,
        email_confirm: true,
        phone_confirm: true,
      });
    }

    const supabase = await createSupabaseServerClient();
    const { error: signInErr } = await supabase.auth.signInWithPassword({
      email: existingAuthUser?.email ?? syntheticEmail,
      password: sessionPassword,
    });

    if (signInErr) {
      throw new AppError("UNAUTHORIZED", signInErr.message);
    }

    const fallbackName = params.fullName?.trim() || `Customer ${phoneE164.slice(-4)}`;
    await admin.from("customers").upsert(
      {
        id: userId,
        phone: phoneE164,
        full_name: fallbackName,
      },
      { onConflict: "id", ignoreDuplicates: true }
    );

    const hasCity = Boolean(
      existingCustomer?.city || existingAuthUser?.app_metadata?.city
    );
    return {
      userId,
      phone: phoneE164,
      isNewUser,
      needsCity: isNewUser || !hasCity,
    };
  },

  async saveCustomerCity(userId: string, city: string): Promise<{ city: string }> {
    const admin = createSupabaseAdminClient();

    // Always store in server-only app_metadata as well as public.customers
    await admin.auth.admin.updateUserById(userId, {
      app_metadata: { city },
    });

    const { data: matchedOutlet } = await admin
      .from("outlets")
      .select("id")
      .eq("is_active", true)
      .ilike("city", city.trim().toLowerCase() === "bangalore" ? "bengaluru" : city.trim())
      .limit(1)
      .maybeSingle();

    const { error } = await admin
      .from("customers")
      .update({
        city,
        ...(matchedOutlet?.id ? { outlet_id: matchedOutlet.id } : {}),
        updated_at: new Date().toISOString(),
      })
      .eq("id", userId);

    if (error && !error.message.includes("schema cache")) {
      throw new AppError("INTERNAL_ERROR", error.message);
    }
    return { city };
  },

  /**
   * DEMO fallback: Email OTP via Supabase Auth.
   */
  async sendEmailOtp(email: string): Promise<{ method: "email_otp"; demo: true }> {
    const supabase = await createSupabaseServerClient();
    const { error } = await supabase.auth.signInWithOtp({
      email,
      options: { shouldCreateUser: true },
    });

    if (error) {
      throw new AppError("VALIDATION_ERROR", error.message);
    }

    return { method: "email_otp", demo: true };
  },

  async verifyEmailOtp(params: {
    email: string;
    token: string;
    fullName?: string;
  }): Promise<{ userId: string; email: string | null }> {
    const supabase = await createSupabaseServerClient();
    const { data, error } = await supabase.auth.verifyOtp({
      email: params.email,
      token: params.token,
      type: "email",
    });

    if (error || !data.user) {
      throw new AppError("UNAUTHORIZED", error?.message ?? "Invalid or expired code.");
    }

    const admin = createSupabaseAdminClient();
    const fallbackName = params.fullName?.trim() || params.email.split("@")[0] || "Customer";
    await admin.from("customers").upsert(
      {
        id: data.user.id,
        email: data.user.email ?? params.email,
        full_name: fallbackName,
      },
      { onConflict: "id", ignoreDuplicates: true }
    );

    return { userId: data.user.id, email: data.user.email ?? null };
  },

  async logout(): Promise<void> {
    const supabase = await createSupabaseServerClient();
    await supabase.auth.signOut();
  },
};
