export type StaffRole =
  | "customer"
  | "support"
  | "operations"
  | "kitchen"
  | "finance"
  | "dispatch"
  | "business_admin"
  | "super_admin";

export type OrderStatus =
  | "scheduled"
  | "confirmed"
  | "locked"
  | "in_preparation"
  | "prepared"
  | "dispatched"
  | "delivered"
  | "skipped"
  | "cancelled"
  | "failed_delivery";

export type DeliveryMode = "separate" | "consolidated";

export interface Database {
  public: {
    Tables: {
      customers: {
        Row: {
          id: string;
          full_name: string;
          email: string | null;
          phone: string | null;
          status: "active" | "suspended";
          created_at: string;
          updated_at: string;
        };
      };
      staff_users: {
        Row: {
          id: string;
          full_name: string;
          email: string;
          is_active: boolean;
          created_at: string;
        };
      };
      staff_outlet_assignments: {
        Row: {
          id: string;
          staff_user_id: string;
          role_code: StaffRole;
          outlet_id: string | null;
          assigned_by: string | null;
          created_at: string;
        };
      };
      pricing_bands: {
        Row: {
          id: string;
          name: string;
          min_meals: number;
          max_meals: number | null;
          rate_per_meal_paise: number;
          effective_from: string;
          effective_to: string | null;
          is_active: boolean;
          is_proposed: boolean;
        };
      };
      audit_logs: {
        Row: {
          id: string;
          actor_id: string | null;
          actor_role: string;
          action: string;
          entity_type: string;
          entity_id: string;
          reason: string | null;
          before_state: Record<string, unknown> | null;
          after_state: Record<string, unknown> | null;
          correlation_id: string | null;
          created_at: string;
        };
      };
    };
  };
}
