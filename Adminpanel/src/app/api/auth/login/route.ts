import { NextRequest, NextResponse } from "next/server";
import { z } from "zod";
import { createSupabaseServerClient } from "@/lib/supabase/server";
import { createSupabaseAdminClient } from "@/lib/supabase/admin";

const loginSchema = z.object({
  email: z.string().trim().email("Enter a valid staff email"),
  password: z.string().min(1, "Password is required"),
});

export async function POST(request: NextRequest) {
  try {
    const body = (await request.json()) as unknown;
    const parsed = loginSchema.safeParse(body);
    if (!parsed.success) {
      return NextResponse.json(
        { error: parsed.error.issues[0]?.message ?? "Invalid credentials" },
        { status: 400 },
      );
    }

    const email = parsed.data.email.toLowerCase();
    const supabase = await createSupabaseServerClient();
    const { data: authData, error: authError } = await supabase.auth.signInWithPassword({
      email,
      password: parsed.data.password,
    });

    if (authError || !authData.user) {
      return NextResponse.json(
        { error: "Invalid email or password." },
        { status: 401 },
      );
    }

    const adminSupabase = createSupabaseAdminClient();
    const { data: staff, error: staffError } = await adminSupabase
      .from("staff_users")
      .select("id, full_name, email, is_active, staff_outlet_assignments(role_code, outlet_id)")
      .or(`id.eq.${authData.user.id},email.eq.${email}`)
      .maybeSingle();

    if (staffError || !staff || !staff.is_active) {
      await supabase.auth.signOut();
      return NextResponse.json(
        { error: "This account is not authorized for the Admin Console." },
        { status: 403 },
      );
    }

    const assignments = (staff.staff_outlet_assignments ?? []) as Array<{
      role_code: string;
      outlet_id: string | null;
    }>;
    const primaryRole = assignments[0]?.role_code ?? "super_admin";

    return NextResponse.json({
      ok: true,
      user: {
        id: staff.id,
        fullName: staff.full_name,
        email: staff.email,
        roleCode: primaryRole,
      },
    });
  } catch (error) {
    const message = error instanceof Error ? error.message : "Login failed";
    return NextResponse.json({ error: message }, { status: 500 });
  }
}
