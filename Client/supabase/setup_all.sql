-- Phase 2 Migration 0001: Identity, Outlets, Roles, Permissions & Governance

CREATE EXTENSION IF NOT EXISTS pgcrypto;

-- 1. Outlets, Service Zones & Dispatch Schedules
CREATE TABLE public.outlets (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  code text NOT NULL UNIQUE,
  name text NOT NULL,
  address text NOT NULL,
  city text NOT NULL,
  state text NOT NULL,
  pin_code text NOT NULL,
  phone text NOT NULL,
  is_active boolean NOT NULL DEFAULT true,
  created_at timestamptz NOT NULL DEFAULT now()
);

CREATE TABLE public.service_zones (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  outlet_id uuid NOT NULL REFERENCES public.outlets(id) ON DELETE RESTRICT,
  pin_code text NOT NULL,
  locality text NOT NULL,
  is_serviceable boolean NOT NULL DEFAULT true,
  available_weekdays int[] NOT NULL DEFAULT ARRAY[1,2,3,4,5,6],
  created_at timestamptz NOT NULL DEFAULT now(),
  UNIQUE (outlet_id, pin_code)
);

CREATE INDEX idx_service_zones_pin ON public.service_zones (pin_code) WHERE is_serviceable = true;

CREATE TABLE public.dispatch_schedules (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  outlet_id uuid NOT NULL REFERENCES public.outlets(id) ON DELETE RESTRICT,
  meal_slot text NOT NULL CHECK (meal_slot IN ('breakfast', 'lunch', 'dinner', 'snack')),
  dispatch_time_local time NOT NULL,
  is_active boolean NOT NULL DEFAULT true,
  created_at timestamptz NOT NULL DEFAULT now(),
  UNIQUE (outlet_id, meal_slot)
);

-- 2. Roles & Permissions (server-controlled, never user-editable metadata)
CREATE TABLE public.roles (
  code text PRIMARY KEY CHECK (
    code IN (
      'customer',
      'support',
      'operations',
      'kitchen',
      'finance',
      'dispatch',
      'business_admin',
      'super_admin'
    )
  ),
  name text NOT NULL,
  description text NOT NULL
);

CREATE TABLE public.permissions (
  code text PRIMARY KEY,
  description text NOT NULL
);

CREATE TABLE public.role_permissions (
  role_code text NOT NULL REFERENCES public.roles(code) ON DELETE CASCADE,
  permission_code text NOT NULL REFERENCES public.permissions(code) ON DELETE CASCADE,
  PRIMARY KEY (role_code, permission_code)
);

-- 3. Customers & Addresses
CREATE TABLE public.customers (
  id uuid PRIMARY KEY REFERENCES auth.users(id) ON DELETE CASCADE,
  full_name text NOT NULL,
  email text,
  phone text,
  status text NOT NULL DEFAULT 'active' CHECK (status IN ('active', 'suspended')),
  created_at timestamptz NOT NULL DEFAULT now(),
  updated_at timestamptz NOT NULL DEFAULT now()
);

CREATE TABLE public.addresses (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  customer_id uuid NOT NULL REFERENCES public.customers(id) ON DELETE CASCADE,
  label text NOT NULL DEFAULT 'Home',
  recipient_name text NOT NULL,
  phone text NOT NULL,
  line1 text NOT NULL,
  line2 text,
  locality text NOT NULL,
  city text NOT NULL,
  state text NOT NULL,
  pin_code text NOT NULL,
  landmark text,
  instructions text,
  is_default boolean NOT NULL DEFAULT false,
  deleted_at timestamptz,
  created_at timestamptz NOT NULL DEFAULT now()
);

CREATE INDEX idx_addresses_customer ON public.addresses (customer_id) WHERE deleted_at IS NULL;

-- 4. Staff Users & Outlet Assignments
CREATE TABLE public.staff_users (
  id uuid PRIMARY KEY REFERENCES auth.users(id) ON DELETE CASCADE,
  full_name text NOT NULL,
  email text NOT NULL UNIQUE,
  is_active boolean NOT NULL DEFAULT true,
  created_at timestamptz NOT NULL DEFAULT now()
);

CREATE TABLE public.staff_outlet_assignments (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  staff_user_id uuid NOT NULL REFERENCES public.staff_users(id) ON DELETE CASCADE,
  role_code text NOT NULL REFERENCES public.roles(code) ON DELETE RESTRICT,
  outlet_id uuid REFERENCES public.outlets(id) ON DELETE RESTRICT,
  assigned_by uuid REFERENCES auth.users(id),
  created_at timestamptz NOT NULL DEFAULT now(),
  UNIQUE (staff_user_id, role_code, outlet_id)
);

CREATE INDEX idx_staff_assignments_user ON public.staff_outlet_assignments (staff_user_id);

-- 5. Governance, Settings, Webhooks & Immutable Audit Log
CREATE TABLE public.business_settings (
  key text PRIMARY KEY,
  value jsonb NOT NULL,
  is_demo boolean NOT NULL DEFAULT false,
  description text,
  updated_by uuid REFERENCES auth.users(id),
  updated_at timestamptz NOT NULL DEFAULT now()
);

CREATE TABLE public.integration_credentials (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  provider text NOT NULL UNIQUE,
  environment text NOT NULL CHECK (environment IN ('mock', 'sandbox', 'production')),
  status text NOT NULL DEFAULT 'inactive' CHECK (status IN ('inactive', 'active')),
  updated_at timestamptz NOT NULL DEFAULT now()
);

CREATE TABLE public.webhook_events (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  provider text NOT NULL,
  provider_event_id text NOT NULL,
  signature_valid boolean NOT NULL,
  payload jsonb NOT NULL,
  processed_at timestamptz NOT NULL DEFAULT now(),
  UNIQUE (provider, provider_event_id)
);

CREATE TABLE public.audit_logs (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  actor_id uuid REFERENCES auth.users(id),
  actor_role text NOT NULL,
  action text NOT NULL,
  entity_type text NOT NULL,
  entity_id text NOT NULL,
  reason text,
  before_state jsonb,
  after_state jsonb,
  correlation_id text,
  created_at timestamptz NOT NULL DEFAULT now()
);

CREATE INDEX idx_audit_logs_entity ON public.audit_logs (entity_type, entity_id, created_at DESC);
CREATE INDEX idx_audit_logs_actor ON public.audit_logs (actor_id, created_at DESC);
-- Phase 2 Migration 0002: Personalisation & Meal Catalogue

-- 1. Personalisation Reference Tables
CREATE TABLE public.nutrition_goals (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  slug text NOT NULL UNIQUE,
  name text NOT NULL,
  description text,
  is_active boolean NOT NULL DEFAULT true
);

CREATE TABLE public.dietary_preferences (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  slug text NOT NULL UNIQUE,
  name text NOT NULL,
  is_active boolean NOT NULL DEFAULT true
);

CREATE TABLE public.allergens (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  code text NOT NULL UNIQUE,
  name text NOT NULL,
  is_active boolean NOT NULL DEFAULT true
);

CREATE TABLE public.ingredients (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  name text NOT NULL UNIQUE,
  is_allergen_source boolean NOT NULL DEFAULT false,
  allergen_id uuid REFERENCES public.allergens(id) ON DELETE SET NULL
);

-- 2. Customer Profile & Restrictions
CREATE TABLE public.customer_profiles (
  customer_id uuid PRIMARY KEY REFERENCES public.customers(id) ON DELETE CASCADE,
  goal_id uuid REFERENCES public.nutrition_goals(id) ON DELETE SET NULL,
  dietary_preference_id uuid REFERENCES public.dietary_preferences(id) ON DELETE SET NULL,
  spice_level text CHECK (spice_level IN ('mild', 'medium', 'spicy')),
  age int CHECK (age IS NULL OR (age >= 13 AND age <= 120)),
  height_cm int CHECK (height_cm IS NULL OR (height_cm >= 80 AND height_cm <= 250)),
  weight_kg numeric(5,2) CHECK (weight_kg IS NULL OR (weight_kg >= 25 AND weight_kg <= 300)),
  activity_level text,
  disclaimer_accepted_at timestamptz,
  updated_at timestamptz NOT NULL DEFAULT now()
);

CREATE TABLE public.customer_preferences (
  customer_id uuid PRIMARY KEY REFERENCES public.customers(id) ON DELETE CASCADE,
  preferred_cuisines text[] NOT NULL DEFAULT ARRAY[]::text[],
  preferred_ingredients uuid[] NOT NULL DEFAULT ARRAY[]::uuid[],
  disliked_ingredients uuid[] NOT NULL DEFAULT ARRAY[]::uuid[],
  updated_at timestamptz NOT NULL DEFAULT now()
);

CREATE TABLE public.customer_allergens (
  customer_id uuid NOT NULL REFERENCES public.customers(id) ON DELETE CASCADE,
  allergen_id uuid NOT NULL REFERENCES public.allergens(id) ON DELETE RESTRICT,
  created_at timestamptz NOT NULL DEFAULT now(),
  PRIMARY KEY (customer_id, allergen_id)
);

CREATE TABLE public.customer_ingredient_restrictions (
  customer_id uuid NOT NULL REFERENCES public.customers(id) ON DELETE CASCADE,
  ingredient_id uuid NOT NULL REFERENCES public.ingredients(id) ON DELETE RESTRICT,
  restriction_type text NOT NULL CHECK (restriction_type IN ('hard_restriction', 'dislike')),
  created_at timestamptz NOT NULL DEFAULT now(),
  PRIMARY KEY (customer_id, ingredient_id)
);

-- 3. Meal Catalogue & Nutrition
CREATE TABLE public.meal_categories (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  slug text NOT NULL UNIQUE,
  name text NOT NULL,
  sort_order int NOT NULL DEFAULT 0,
  is_active boolean NOT NULL DEFAULT true
);

CREATE TABLE public.cuisines (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  slug text NOT NULL UNIQUE,
  name text NOT NULL,
  is_active boolean NOT NULL DEFAULT true
);

CREATE TABLE public.meals (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  code text NOT NULL UNIQUE,
  name text NOT NULL,
  description text NOT NULL,
  category_id uuid NOT NULL REFERENCES public.meal_categories(id) ON DELETE RESTRICT,
  cuisine_id uuid NOT NULL REFERENCES public.cuisines(id) ON DELETE RESTRICT,
  dietary_preference_id uuid NOT NULL REFERENCES public.dietary_preferences(id) ON DELETE RESTRICT,
  spice_level text NOT NULL DEFAULT 'medium' CHECK (spice_level IN ('mild', 'medium', 'spicy')),
  portion_info text,
  prep_notes text,
  prep_lead_minutes int NOT NULL DEFAULT 120 CHECK (prep_lead_minutes >= 0),
  image_urls text[] NOT NULL DEFAULT ARRAY[]::text[],
  status text NOT NULL DEFAULT 'draft' CHECK (status IN ('draft', 'active', 'archived')),
  base_surcharge_paise int NOT NULL DEFAULT 0 CHECK (base_surcharge_paise >= 0),
  created_at timestamptz NOT NULL DEFAULT now(),
  updated_at timestamptz NOT NULL DEFAULT now()
);

CREATE INDEX idx_meals_status ON public.meals (status);

CREATE TABLE public.meal_nutrition (
  meal_id uuid PRIMARY KEY REFERENCES public.meals(id) ON DELETE CASCADE,
  calories_kcal int NOT NULL CHECK (calories_kcal >= 0),
  protein_g numeric(6,2) NOT NULL CHECK (protein_g >= 0),
  carbs_g numeric(6,2) NOT NULL CHECK (carbs_g >= 0),
  fat_g numeric(6,2) NOT NULL CHECK (fat_g >= 0),
  fiber_g numeric(6,2) NOT NULL DEFAULT 0 CHECK (fiber_g >= 0),
  provenance_note text,
  updated_at timestamptz NOT NULL DEFAULT now()
);

CREATE TABLE public.meal_ingredients (
  meal_id uuid NOT NULL REFERENCES public.meals(id) ON DELETE CASCADE,
  ingredient_id uuid NOT NULL REFERENCES public.ingredients(id) ON DELETE RESTRICT,
  quantity_note text,
  is_optional boolean NOT NULL DEFAULT false,
  PRIMARY KEY (meal_id, ingredient_id)
);

CREATE TABLE public.meal_allergens (
  meal_id uuid NOT NULL REFERENCES public.meals(id) ON DELETE CASCADE,
  allergen_id uuid NOT NULL REFERENCES public.allergens(id) ON DELETE RESTRICT,
  PRIMARY KEY (meal_id, allergen_id)
);

CREATE TABLE public.meal_tags (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  slug text NOT NULL UNIQUE,
  name text NOT NULL
);

CREATE TABLE public.meal_tag_map (
  meal_id uuid NOT NULL REFERENCES public.meals(id) ON DELETE CASCADE,
  tag_id uuid NOT NULL REFERENCES public.meal_tags(id) ON DELETE CASCADE,
  PRIMARY KEY (meal_id, tag_id)
);

CREATE TABLE public.meal_availability (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  meal_id uuid NOT NULL REFERENCES public.meals(id) ON DELETE CASCADE,
  outlet_id uuid NOT NULL REFERENCES public.outlets(id) ON DELETE CASCADE,
  service_date date,
  daily_stock_limit int CHECK (daily_stock_limit IS NULL OR daily_stock_limit >= 0),
  is_available boolean NOT NULL DEFAULT true,
  UNIQUE (meal_id, outlet_id, service_date)
);

CREATE TABLE public.menu_schedules (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  outlet_id uuid NOT NULL REFERENCES public.outlets(id) ON DELETE CASCADE,
  service_date date NOT NULL,
  meal_slot text NOT NULL CHECK (meal_slot IN ('breakfast', 'lunch', 'dinner', 'snack')),
  meal_id uuid NOT NULL REFERENCES public.meals(id) ON DELETE CASCADE,
  is_published boolean NOT NULL DEFAULT true,
  UNIQUE (outlet_id, service_date, meal_slot, meal_id)
);

CREATE TABLE public.goal_meal_mappings (
  goal_id uuid NOT NULL REFERENCES public.nutrition_goals(id) ON DELETE CASCADE,
  meal_id uuid NOT NULL REFERENCES public.meals(id) ON DELETE CASCADE,
  priority_score int NOT NULL DEFAULT 0,
  nutrition_fit_note text,
  PRIMARY KEY (goal_id, meal_id)
);

CREATE TABLE public.meal_compatibilities (
  meal_id uuid NOT NULL REFERENCES public.meals(id) ON DELETE CASCADE,
  alternative_meal_id uuid NOT NULL REFERENCES public.meals(id) ON DELETE CASCADE,
  priority int NOT NULL DEFAULT 0,
  PRIMARY KEY (meal_id, alternative_meal_id),
  CHECK (meal_id <> alternative_meal_id)
);
-- Phase 2 Migration 0003: Subscriptions, Fulfilment, Delivery, Finance & Support

-- 1. Pricing Bands, Plans, Coupons & Wallets
CREATE TABLE public.subscription_plans (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  code text NOT NULL UNIQUE,
  name text NOT NULL,
  is_trial boolean NOT NULL DEFAULT false,
  fixed_meals int CHECK (fixed_meals IS NULL OR fixed_meals > 0),
  fixed_price_paise int CHECK (fixed_price_paise IS NULL OR fixed_price_paise >= 0),
  is_legacy boolean NOT NULL DEFAULT false,
  is_active boolean NOT NULL DEFAULT true,
  created_at timestamptz NOT NULL DEFAULT now()
);

CREATE TABLE public.pricing_bands (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  name text NOT NULL,
  min_meals int NOT NULL CHECK (min_meals >= 1),
  max_meals int CHECK (max_meals IS NULL OR max_meals >= min_meals),
  rate_per_meal_paise int NOT NULL CHECK (rate_per_meal_paise > 0),
  effective_from timestamptz NOT NULL DEFAULT now(),
  effective_to timestamptz,
  is_active boolean NOT NULL DEFAULT true,
  is_proposed boolean NOT NULL DEFAULT true,
  created_by uuid REFERENCES auth.users(id),
  created_at timestamptz NOT NULL DEFAULT now()
);

CREATE TABLE public.coupons (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  code text NOT NULL UNIQUE,
  discount_type text NOT NULL CHECK (discount_type IN ('fixed', 'percentage')),
  discount_value int NOT NULL CHECK (discount_value > 0),
  min_order_paise int NOT NULL DEFAULT 0 CHECK (min_order_paise >= 0),
  max_discount_paise int CHECK (max_discount_paise IS NULL OR max_discount_paise >= 0),
  valid_from timestamptz NOT NULL DEFAULT now(),
  valid_to timestamptz,
  total_usage_limit int CHECK (total_usage_limit IS NULL OR total_usage_limit > 0),
  per_customer_limit int NOT NULL DEFAULT 1 CHECK (per_customer_limit > 0),
  usage_count int NOT NULL DEFAULT 0 CHECK (usage_count >= 0),
  is_active boolean NOT NULL DEFAULT true,
  created_at timestamptz NOT NULL DEFAULT now()
);

CREATE TABLE public.wallets (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  customer_id uuid NOT NULL UNIQUE REFERENCES public.customers(id) ON DELETE CASCADE,
  created_at timestamptz NOT NULL DEFAULT now()
);

CREATE TABLE public.wallet_transactions (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  wallet_id uuid NOT NULL REFERENCES public.wallets(id) ON DELETE RESTRICT,
  direction text NOT NULL CHECK (direction IN ('credit', 'debit')),
  amount_paise int NOT NULL CHECK (amount_paise > 0),
  source text NOT NULL CHECK (
    source IN ('cancellation_credit', 'checkout_redemption', 'admin_adjustment', 'promotion')
  ),
  source_id uuid,
  reason text NOT NULL,
  idempotency_key text NOT NULL UNIQUE,
  actor_id uuid REFERENCES auth.users(id),
  created_at timestamptz NOT NULL DEFAULT now()
);

CREATE INDEX idx_wallet_tx_wallet ON public.wallet_transactions (wallet_id, created_at DESC);

-- 2. Checkouts, Payment Attempts & Subscriptions
CREATE TABLE public.checkouts (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  customer_id uuid NOT NULL REFERENCES public.customers(id) ON DELETE RESTRICT,
  idempotency_key text NOT NULL UNIQUE,
  config_snapshot jsonb NOT NULL,
  quote_snapshot jsonb NOT NULL,
  coupon_id uuid REFERENCES public.coupons(id) ON DELETE RESTRICT,
  wallet_redeemed_paise int NOT NULL DEFAULT 0 CHECK (wallet_redeemed_paise >= 0),
  final_payable_paise int NOT NULL CHECK (final_payable_paise >= 0),
  status text NOT NULL DEFAULT 'pending' CHECK (status IN ('pending', 'completed', 'expired', 'failed')),
  expires_at timestamptz NOT NULL,
  created_at timestamptz NOT NULL DEFAULT now()
);

CREATE TABLE public.payment_attempts (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  checkout_id uuid NOT NULL REFERENCES public.checkouts(id) ON DELETE RESTRICT,
  customer_id uuid NOT NULL REFERENCES public.customers(id) ON DELETE RESTRICT,
  provider text NOT NULL CHECK (provider IN ('mock', 'razorpay')),
  idempotency_key text NOT NULL UNIQUE,
  provider_order_id text,
  provider_payment_id text,
  amount_paise int NOT NULL CHECK (amount_paise >= 0),
  currency text NOT NULL DEFAULT 'INR' CHECK (currency = 'INR'),
  status text NOT NULL DEFAULT 'created' CHECK (
    status IN ('created', 'pending', 'succeeded', 'failed', 'timed_out', 'duplicated', 'reversed', 'refunded')
  ),
  reconciliation_status text NOT NULL DEFAULT 'not_needed' CHECK (
    reconciliation_status IN ('not_needed', 'pending', 'reconciled')
  ),
  created_at timestamptz NOT NULL DEFAULT now(),
  updated_at timestamptz NOT NULL DEFAULT now()
);

CREATE TABLE public.subscriptions (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  customer_id uuid NOT NULL REFERENCES public.customers(id) ON DELETE RESTRICT,
  outlet_id uuid NOT NULL REFERENCES public.outlets(id) ON DELETE RESTRICT,
  plan_id uuid REFERENCES public.subscription_plans(id) ON DELETE RESTRICT,
  address_id uuid NOT NULL REFERENCES public.addresses(id) ON DELETE RESTRICT,
  goal_id uuid REFERENCES public.nutrition_goals(id) ON DELETE SET NULL,
  delivery_preference text NOT NULL DEFAULT 'separate' CHECK (delivery_preference IN ('separate', 'consolidated')),
  meals_per_day int NOT NULL CHECK (meals_per_day >= 1 AND meals_per_day <= 6),
  weekdays int[] NOT NULL,
  total_meals_purchased int NOT NULL CHECK (total_meals_purchased >= 1),
  meals_remaining int NOT NULL CHECK (meals_remaining >= 0),
  status text NOT NULL DEFAULT 'pending_payment' CHECK (
    status IN ('pending_payment', 'active', 'paused', 'cancelled', 'expired')
  ),
  start_date date NOT NULL,
  end_date date NOT NULL,
  auto_renew boolean NOT NULL DEFAULT false,
  auto_renew_consent_at timestamptz,
  is_grandfathered boolean NOT NULL DEFAULT false,
  created_at timestamptz NOT NULL DEFAULT now(),
  updated_at timestamptz NOT NULL DEFAULT now()
);

CREATE INDEX idx_subscriptions_customer ON public.subscriptions (customer_id, status);

CREATE TABLE public.subscription_pricing_snapshots (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  subscription_id uuid NOT NULL UNIQUE REFERENCES public.subscriptions(id) ON DELETE RESTRICT,
  total_meals int NOT NULL CHECK (total_meals >= 1),
  band_id uuid REFERENCES public.pricing_bands(id) ON DELETE RESTRICT,
  band_name text NOT NULL,
  rate_per_meal_paise int NOT NULL CHECK (rate_per_meal_paise >= 0),
  base_price_paise int NOT NULL CHECK (base_price_paise >= 0),
  coupon_id uuid REFERENCES public.coupons(id) ON DELETE RESTRICT,
  coupon_code text,
  coupon_discount_paise int NOT NULL DEFAULT 0 CHECK (coupon_discount_paise >= 0),
  wallet_redeemed_paise int NOT NULL DEFAULT 0 CHECK (wallet_redeemed_paise >= 0),
  tax_paise int NOT NULL DEFAULT 0 CHECK (tax_paise >= 0),
  delivery_fee_paise int NOT NULL DEFAULT 0 CHECK (delivery_fee_paise >= 0),
  final_paid_paise int NOT NULL CHECK (final_paid_paise >= 0),
  effective_rate_paise int NOT NULL CHECK (effective_rate_paise >= 0),
  created_at timestamptz NOT NULL DEFAULT now()
);

CREATE TABLE public.subscription_entitlement_ledger (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  subscription_id uuid NOT NULL REFERENCES public.subscriptions(id) ON DELETE RESTRICT,
  event_type text NOT NULL CHECK (
    event_type IN ('purchased', 'allocated', 'consumed', 'skipped_returned', 'paused', 'expired', 'cancelled')
  ),
  delta_meals int NOT NULL,
  balance_after int NOT NULL CHECK (balance_after >= 0),
  source_type text NOT NULL,
  source_id uuid,
  idempotency_key text NOT NULL UNIQUE,
  reason text NOT NULL,
  actor_id uuid REFERENCES auth.users(id),
  created_at timestamptz NOT NULL DEFAULT now()
);

CREATE INDEX idx_entitlement_ledger_sub ON public.subscription_entitlement_ledger (subscription_id, created_at DESC);

CREATE TABLE public.subscription_schedules (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  subscription_id uuid NOT NULL REFERENCES public.subscriptions(id) ON DELETE CASCADE,
  service_date date NOT NULL,
  meal_slot text NOT NULL CHECK (meal_slot IN ('breakfast', 'lunch', 'dinner', 'snack')),
  default_meal_id uuid REFERENCES public.meals(id) ON DELETE RESTRICT,
  status text NOT NULL DEFAULT 'scheduled' CHECK (
    status IN ('scheduled', 'skipped', 'paused', 'cancelled', 'fulfilled')
  ),
  UNIQUE (subscription_id, service_date, meal_slot)
);

CREATE TABLE public.subscription_renewals (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  subscription_id uuid NOT NULL REFERENCES public.subscriptions(id) ON DELETE RESTRICT,
  renewal_type text NOT NULL CHECK (renewal_type IN ('manual', 'auto')),
  status text NOT NULL DEFAULT 'scheduled' CHECK (
    status IN ('scheduled', 'pending', 'succeeded', 'failed', 'cancelled')
  ),
  amount_paise int NOT NULL CHECK (amount_paise >= 0),
  scheduled_for timestamptz NOT NULL,
  payment_attempt_id uuid REFERENCES public.payment_attempts(id) ON DELETE SET NULL,
  created_at timestamptz NOT NULL DEFAULT now()
);

CREATE TABLE public.subscription_pause_skip_records (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  subscription_id uuid NOT NULL REFERENCES public.subscriptions(id) ON DELETE RESTRICT,
  action_type text NOT NULL CHECK (
    action_type IN ('pause', 'skip', 'resume', 'upgrade_request', 'downgrade_request')
  ),
  start_date date NOT NULL,
  end_date date,
  status text NOT NULL DEFAULT 'applied',
  reason text,
  actor_id uuid REFERENCES auth.users(id),
  created_at timestamptz NOT NULL DEFAULT now()
);

CREATE TABLE public.coupon_redemptions (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  coupon_id uuid NOT NULL REFERENCES public.coupons(id) ON DELETE RESTRICT,
  customer_id uuid NOT NULL REFERENCES public.customers(id) ON DELETE RESTRICT,
  subscription_id uuid NOT NULL UNIQUE REFERENCES public.subscriptions(id) ON DELETE RESTRICT,
  discount_paise int NOT NULL CHECK (discount_paise >= 0),
  redeemed_at timestamptz NOT NULL DEFAULT now()
);

CREATE TABLE public.payments (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  payment_attempt_id uuid NOT NULL UNIQUE REFERENCES public.payment_attempts(id) ON DELETE RESTRICT,
  subscription_id uuid NOT NULL REFERENCES public.subscriptions(id) ON DELETE RESTRICT,
  customer_id uuid NOT NULL REFERENCES public.customers(id) ON DELETE RESTRICT,
  amount_paise int NOT NULL CHECK (amount_paise >= 0),
  receipt_number text NOT NULL UNIQUE,
  paid_at timestamptz NOT NULL DEFAULT now()
);

CREATE TABLE public.cancellation_requests (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  subscription_id uuid NOT NULL REFERENCES public.subscriptions(id) ON DELETE RESTRICT,
  customer_id uuid NOT NULL REFERENCES public.customers(id) ON DELETE RESTRICT,
  status text NOT NULL DEFAULT 'pending_admin_approval' CHECK (
    status IN ('pending_admin_approval', 'approved', 'rejected')
  ),
  consumed_meals int NOT NULL CHECK (consumed_meals >= 0),
  locked_or_prepared_meals int NOT NULL CHECK (locked_or_prepared_meals >= 0),
  eligible_unused_meals int NOT NULL CHECK (eligible_unused_meals >= 0),
  effective_rate_paise int NOT NULL CHECK (effective_rate_paise >= 0),
  eligible_unused_value_paise int NOT NULL CHECK (eligible_unused_value_paise >= 0),
  cancellation_fee_paise int NOT NULL DEFAULT 20000 CHECK (cancellation_fee_paise >= 0),
  fee_waived boolean NOT NULL DEFAULT false,
  credit_issued_paise int NOT NULL DEFAULT 0 CHECK (credit_issued_paise >= 0),
  customer_reason text NOT NULL,
  admin_reason text,
  reviewed_by uuid REFERENCES auth.users(id),
  reviewed_at timestamptz,
  created_at timestamptz NOT NULL DEFAULT now()
);

-- Prevent duplicate pending cancellation requests per subscription
CREATE UNIQUE INDEX idx_one_pending_cancellation_per_sub
  ON public.cancellation_requests (subscription_id)
  WHERE status = 'pending_admin_approval';

CREATE TABLE public.payment_reversals (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  payment_id uuid NOT NULL REFERENCES public.payments(id) ON DELETE RESTRICT,
  amount_paise int NOT NULL CHECK (amount_paise > 0),
  reason text NOT NULL,
  provider_refund_id text,
  status text NOT NULL DEFAULT 'pending' CHECK (status IN ('pending', 'succeeded', 'failed')),
  approved_by uuid REFERENCES auth.users(id),
  created_at timestamptz NOT NULL DEFAULT now()
);

-- 3. Fulfilment & Kitchen
CREATE TABLE public.meal_orders (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  subscription_id uuid NOT NULL REFERENCES public.subscriptions(id) ON DELETE RESTRICT,
  customer_id uuid NOT NULL REFERENCES public.customers(id) ON DELETE RESTRICT,
  outlet_id uuid NOT NULL REFERENCES public.outlets(id) ON DELETE RESTRICT,
  service_date date NOT NULL,
  meal_slot text NOT NULL CHECK (meal_slot IN ('breakfast', 'lunch', 'dinner', 'snack')),
  dispatch_time timestamptz NOT NULL,
  cutoff_at timestamptz NOT NULL,
  status text NOT NULL DEFAULT 'scheduled' CHECK (
    status IN (
      'scheduled',
      'confirmed',
      'locked',
      'in_preparation',
      'prepared',
      'dispatched',
      'delivered',
      'skipped',
      'cancelled',
      'failed_delivery'
    )
  ),
  delivery_preference text NOT NULL DEFAULT 'separate' CHECK (delivery_preference IN ('separate', 'consolidated')),
  address_snapshot jsonb NOT NULL,
  version int NOT NULL DEFAULT 1,
  created_at timestamptz NOT NULL DEFAULT now(),
  updated_at timestamptz NOT NULL DEFAULT now(),
  UNIQUE (subscription_id, service_date, meal_slot)
);

CREATE INDEX idx_meal_orders_outlet_date ON public.meal_orders (outlet_id, service_date, status);
CREATE INDEX idx_meal_orders_customer_date ON public.meal_orders (customer_id, service_date);

CREATE TABLE public.meal_selections (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  meal_order_id uuid NOT NULL UNIQUE REFERENCES public.meal_orders(id) ON DELETE CASCADE,
  meal_id uuid NOT NULL REFERENCES public.meals(id) ON DELETE RESTRICT,
  meal_snapshot jsonb NOT NULL,
  allergen_snapshot text[] NOT NULL DEFAULT ARRAY[]::text[],
  nutrition_snapshot jsonb NOT NULL,
  selected_by uuid REFERENCES auth.users(id),
  updated_at timestamptz NOT NULL DEFAULT now()
);

CREATE TABLE public.order_status_events (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  meal_order_id uuid NOT NULL REFERENCES public.meal_orders(id) ON DELETE CASCADE,
  from_status text,
  to_status text NOT NULL,
  actor_id uuid REFERENCES auth.users(id),
  reason text,
  created_at timestamptz NOT NULL DEFAULT now()
);

CREATE TABLE public.kitchen_batches (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  outlet_id uuid NOT NULL REFERENCES public.outlets(id) ON DELETE RESTRICT,
  service_date date NOT NULL,
  meal_slot text NOT NULL,
  status text NOT NULL DEFAULT 'open',
  created_at timestamptz NOT NULL DEFAULT now(),
  UNIQUE (outlet_id, service_date, meal_slot)
);

CREATE TABLE public.dispatch_batches (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  outlet_id uuid NOT NULL REFERENCES public.outlets(id) ON DELETE RESTRICT,
  service_date date NOT NULL,
  dispatch_slot text NOT NULL,
  status text NOT NULL DEFAULT 'open',
  created_at timestamptz NOT NULL DEFAULT now(),
  UNIQUE (outlet_id, service_date, dispatch_slot)
);

-- 4. Delivery & Pidge Orchestration
CREATE TABLE public.delivery_preferences (
  customer_id uuid PRIMARY KEY REFERENCES public.customers(id) ON DELETE CASCADE,
  default_mode text NOT NULL DEFAULT 'separate' CHECK (default_mode IN ('separate', 'consolidated')),
  updated_at timestamptz NOT NULL DEFAULT now()
);

CREATE TABLE public.delivery_groups (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  customer_id uuid NOT NULL REFERENCES public.customers(id) ON DELETE RESTRICT,
  outlet_id uuid NOT NULL REFERENCES public.outlets(id) ON DELETE RESTRICT,
  service_date date NOT NULL,
  dispatch_slot text NOT NULL,
  delivery_mode text NOT NULL CHECK (delivery_mode IN ('separate', 'consolidated')),
  group_key text NOT NULL UNIQUE,
  status text NOT NULL DEFAULT 'pending' CHECK (
    status IN ('pending', 'ready', 'booked', 'in_transit', 'delivered', 'failed', 'cancelled')
  ),
  pickup_snapshot jsonb NOT NULL,
  drop_snapshot jsonb NOT NULL,
  created_at timestamptz NOT NULL DEFAULT now()
);

CREATE INDEX idx_delivery_groups_customer ON public.delivery_groups (customer_id, service_date);

CREATE TABLE public.delivery_group_items (
  delivery_group_id uuid NOT NULL REFERENCES public.delivery_groups(id) ON DELETE CASCADE,
  meal_order_id uuid NOT NULL UNIQUE REFERENCES public.meal_orders(id) ON DELETE RESTRICT,
  PRIMARY KEY (delivery_group_id, meal_order_id)
);

CREATE TABLE public.delivery_bookings (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  delivery_group_id uuid NOT NULL REFERENCES public.delivery_groups(id) ON DELETE RESTRICT,
  provider text NOT NULL CHECK (provider IN ('mock_pidge', 'pidge', 'manual')),
  idempotency_key text NOT NULL UNIQUE,
  provider_booking_id text,
  provider_status text,
  carrier_name text,
  rider_name text,
  rider_phone text,
  tracking_url text,
  status text NOT NULL DEFAULT 'pending' CHECK (
    status IN ('pending', 'confirmed', 'reconciling', 'failed', 'cancelled')
  ),
  raw_response jsonb,
  created_at timestamptz NOT NULL DEFAULT now(),
  updated_at timestamptz NOT NULL DEFAULT now()
);

CREATE TABLE public.delivery_events (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  delivery_booking_id uuid NOT NULL REFERENCES public.delivery_bookings(id) ON DELETE CASCADE,
  provider_event_id text NOT NULL UNIQUE,
  event_type text NOT NULL,
  mapped_status text NOT NULL,
  event_time timestamptz NOT NULL DEFAULT now(),
  payload jsonb NOT NULL,
  created_at timestamptz NOT NULL DEFAULT now()
);

CREATE TABLE public.provider_mappings (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  provider text NOT NULL,
  external_status text NOT NULL,
  internal_status text NOT NULL,
  status_rank int NOT NULL,
  UNIQUE (provider, external_status)
);

CREATE TABLE public.delivery_exceptions (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  delivery_group_id uuid NOT NULL REFERENCES public.delivery_groups(id) ON DELETE RESTRICT,
  delivery_booking_id uuid REFERENCES public.delivery_bookings(id) ON DELETE SET NULL,
  exception_type text NOT NULL,
  description text NOT NULL,
  resolution_status text NOT NULL DEFAULT 'open' CHECK (resolution_status IN ('open', 'resolved')),
  resolved_by uuid REFERENCES auth.users(id),
  resolution_note text,
  created_at timestamptz NOT NULL DEFAULT now()
);

-- 5. Support, Notifications & Reviews
CREATE TABLE public.support_tickets (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  customer_id uuid NOT NULL REFERENCES public.customers(id) ON DELETE RESTRICT,
  subscription_id uuid REFERENCES public.subscriptions(id) ON DELETE SET NULL,
  meal_order_id uuid REFERENCES public.meal_orders(id) ON DELETE SET NULL,
  category text NOT NULL,
  priority text NOT NULL DEFAULT 'normal' CHECK (priority IN ('low', 'normal', 'high', 'urgent')),
  status text NOT NULL DEFAULT 'open' CHECK (
    status IN ('open', 'assigned', 'waiting_on_customer', 'in_progress', 'resolved', 'closed')
  ),
  assigned_to uuid REFERENCES auth.users(id),
  subject text NOT NULL,
  created_at timestamptz NOT NULL DEFAULT now(),
  updated_at timestamptz NOT NULL DEFAULT now()
);

CREATE TABLE public.support_messages (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  ticket_id uuid NOT NULL REFERENCES public.support_tickets(id) ON DELETE CASCADE,
  sender_id uuid NOT NULL REFERENCES auth.users(id),
  sender_role text NOT NULL,
  is_internal_note boolean NOT NULL DEFAULT false,
  body text NOT NULL,
  created_at timestamptz NOT NULL DEFAULT now()
);

CREATE TABLE public.notifications (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  recipient_id uuid NOT NULL REFERENCES auth.users(id) ON DELETE CASCADE,
  event_type text NOT NULL,
  channel text NOT NULL DEFAULT 'in_app' CHECK (channel IN ('in_app', 'email', 'sms', 'whatsapp')),
  idempotency_key text NOT NULL UNIQUE,
  title text NOT NULL,
  body text NOT NULL,
  read_at timestamptz,
  created_at timestamptz NOT NULL DEFAULT now()
);

CREATE TABLE public.notification_attempts (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  notification_id uuid NOT NULL REFERENCES public.notifications(id) ON DELETE CASCADE,
  channel text NOT NULL,
  status text NOT NULL CHECK (status IN ('queued', 'sent', 'failed', 'skipped_unapproved')),
  provider_ref text,
  error_message text,
  created_at timestamptz NOT NULL DEFAULT now()
);

CREATE TABLE public.customer_reviews (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  customer_id uuid NOT NULL REFERENCES public.customers(id) ON DELETE CASCADE,
  meal_order_id uuid NOT NULL UNIQUE REFERENCES public.meal_orders(id) ON DELETE CASCADE,
  meal_id uuid NOT NULL REFERENCES public.meals(id) ON DELETE RESTRICT,
  rating int NOT NULL CHECK (rating >= 1 AND rating <= 5),
  comment text,
  moderation_status text NOT NULL DEFAULT 'pending' CHECK (moderation_status IN ('pending', 'approved', 'rejected')),
  created_at timestamptz NOT NULL DEFAULT now()
);
-- Phase 2 Migration 0004: RLS Policies, Explicit Grants & Transactional RPCs

-- 1. Staff Role & Outlet Helper Functions
CREATE OR REPLACE FUNCTION public.has_staff_permission(p_user_id uuid, p_permission text)
RETURNS boolean
LANGUAGE sql
STABLE
SECURITY DEFINER
SET search_path = public
AS $$
  SELECT EXISTS (
    SELECT 1
    FROM public.staff_users su
    JOIN public.staff_outlet_assignments soa ON soa.staff_user_id = su.id
    JOIN public.role_permissions rp ON rp.role_code = soa.role_code
    WHERE su.id = p_user_id
      AND su.is_active = true
      AND rp.permission_code = p_permission
  );
$$;

CREATE OR REPLACE FUNCTION public.is_staff_for_outlet(
  p_user_id uuid,
  p_outlet_id uuid,
  p_roles text[]
)
RETURNS boolean
LANGUAGE sql
STABLE
SECURITY DEFINER
SET search_path = public
AS $$
  SELECT EXISTS (
    SELECT 1
    FROM public.staff_users su
    JOIN public.staff_outlet_assignments soa ON soa.staff_user_id = su.id
    WHERE su.id = p_user_id
      AND su.is_active = true
      AND soa.role_code = ANY(p_roles)
      AND (soa.outlet_id IS NULL OR soa.outlet_id = p_outlet_id)
  );
$$;

-- 2. Transactional RPC: Append-only Wallet Posting (prevents negative or duplicate transactions)
CREATE OR REPLACE FUNCTION public.post_wallet_transaction(
  p_wallet_id uuid,
  p_direction text,
  p_amount_paise int,
  p_source text,
  p_source_id uuid,
  p_reason text,
  p_idempotency_key text,
  p_actor_id uuid DEFAULT NULL
)
RETURNS public.wallet_transactions
LANGUAGE plpgsql
SECURITY DEFINER
SET search_path = public
AS $$
DECLARE
  v_existing public.wallet_transactions;
  v_balance bigint;
  v_inserted public.wallet_transactions;
BEGIN
  IF p_amount_paise <= 0 THEN
    RAISE EXCEPTION 'Wallet amount must be positive paise';
  END IF;

  -- Idempotency check
  SELECT * INTO v_existing
  FROM public.wallet_transactions
  WHERE idempotency_key = p_idempotency_key;

  IF FOUND THEN
    RETURN v_existing;
  END IF;

  -- Lock wallet row to prevent concurrent overdraft
  PERFORM 1 FROM public.wallets WHERE id = p_wallet_id FOR UPDATE;
  IF NOT FOUND THEN
    RAISE EXCEPTION 'Wallet not found: %', p_wallet_id;
  END IF;

  SELECT COALESCE(SUM(
    CASE WHEN direction = 'credit' THEN amount_paise ELSE -amount_paise END
  ), 0)
  INTO v_balance
  FROM public.wallet_transactions
  WHERE wallet_id = p_wallet_id;

  IF p_direction = 'debit' AND (v_balance - p_amount_paise) < 0 THEN
    RAISE EXCEPTION 'Insufficient wallet balance';
  END IF;

  INSERT INTO public.wallet_transactions (
    wallet_id, direction, amount_paise, source, source_id, reason, idempotency_key, actor_id
  )
  VALUES (
    p_wallet_id, p_direction, p_amount_paise, p_source, p_source_id, p_reason, p_idempotency_key, p_actor_id
  )
  RETURNING * INTO v_inserted;

  RETURN v_inserted;
END;
$$;

-- 3. Transactional RPC: Approve Cancellation Request (blocks concurrent double approval)
CREATE OR REPLACE FUNCTION public.approve_cancellation_request(
  p_request_id uuid,
  p_admin_id uuid,
  p_waive_fee boolean DEFAULT false,
  p_adjusted_credit_paise int DEFAULT NULL,
  p_admin_reason text DEFAULT 'Approved by admin'
)
RETURNS public.cancellation_requests
LANGUAGE plpgsql
SECURITY DEFINER
SET search_path = public
AS $$
DECLARE
  v_req public.cancellation_requests;
  v_wallet_id uuid;
  v_credit_paise int;
  v_fee_paise int;
  v_updated public.cancellation_requests;
BEGIN
  SELECT * INTO v_req
  FROM public.cancellation_requests
  WHERE id = p_request_id
  FOR UPDATE;

  IF NOT FOUND THEN
    RAISE EXCEPTION 'Cancellation request not found';
  END IF;

  IF v_req.status <> 'pending_admin_approval' THEN
    RAISE EXCEPTION 'Cancellation request already processed (status=%)', v_req.status;
  END IF;

  v_fee_paise := CASE WHEN p_waive_fee THEN 0 ELSE v_req.cancellation_fee_paise END;

  IF p_adjusted_credit_paise IS NOT NULL THEN
    IF p_adjusted_credit_paise < 0 THEN
      RAISE EXCEPTION 'Adjusted credit cannot be negative';
    END IF;
    v_credit_paise := p_adjusted_credit_paise;
  ELSE
    v_credit_paise := GREATEST(0, v_req.eligible_unused_value_paise - v_fee_paise);
  END IF;

  -- Cancel subscription and future eligible meal orders
  UPDATE public.subscriptions
  SET status = 'cancelled', auto_renew = false, updated_at = now()
  WHERE id = v_req.subscription_id;

  UPDATE public.meal_orders
  SET status = 'cancelled', updated_at = now()
  WHERE subscription_id = v_req.subscription_id
    AND status IN ('scheduled', 'confirmed');

  -- Ensure wallet exists & post single credit if > 0
  INSERT INTO public.wallets (customer_id)
  VALUES (v_req.customer_id)
  ON CONFLICT (customer_id) DO NOTHING;

  SELECT id INTO v_wallet_id FROM public.wallets WHERE customer_id = v_req.customer_id;

  IF v_credit_paise > 0 THEN
    PERFORM public.post_wallet_transaction(
      v_wallet_id,
      'credit',
      v_credit_paise,
      'cancellation_credit',
      v_req.subscription_id,
      p_admin_reason,
      'cancel_credit_' || v_req.id::text,
      p_admin_id
    );
  END IF;

  UPDATE public.cancellation_requests
  SET
    status = 'approved',
    fee_waived = p_waive_fee,
    credit_issued_paise = v_credit_paise,
    admin_reason = p_admin_reason,
    reviewed_by = p_admin_id,
    reviewed_at = now()
  WHERE id = v_req.id
  RETURNING * INTO v_updated;

  INSERT INTO public.audit_logs (
    actor_id, actor_role, action, entity_type, entity_id, reason, before_state, after_state
  )
  VALUES (
    p_admin_id,
    'admin',
    'cancellation.approve',
    'cancellation_request',
    v_req.id::text,
    p_admin_reason,
    to_jsonb(v_req),
    to_jsonb(v_updated)
  );

  RETURN v_updated;
END;
$$;

-- 4. Transactional RPC: Activate Subscription from Verified Payment (idempotent)
CREATE OR REPLACE FUNCTION public.activate_subscription_from_payment(
  p_payment_attempt_id uuid,
  p_provider_payment_id text,
  p_receipt_number text
)
RETURNS uuid
LANGUAGE plpgsql
SECURITY DEFINER
SET search_path = public
AS $$
DECLARE
  v_attempt public.payment_attempts;
  v_checkout public.checkouts;
  v_existing_payment public.payments;
  v_sub_id uuid;
  v_wallet_id uuid;
  v_cfg jsonb;
  v_quote jsonb;
  v_total_meals int;
BEGIN
  SELECT * INTO v_attempt
  FROM public.payment_attempts
  WHERE id = p_payment_attempt_id
  FOR UPDATE;

  IF NOT FOUND THEN
    RAISE EXCEPTION 'Payment attempt not found';
  END IF;

  -- Idempotent return if already paid
  SELECT * INTO v_existing_payment
  FROM public.payments
  WHERE payment_attempt_id = p_payment_attempt_id;

  IF FOUND THEN
    RETURN v_existing_payment.subscription_id;
  END IF;

  SELECT * INTO v_checkout
  FROM public.checkouts
  WHERE id = v_attempt.checkout_id
  FOR UPDATE;

  v_cfg := v_checkout.config_snapshot;
  v_quote := v_checkout.quote_snapshot;
  v_total_meals := (v_quote->>'totalMeals')::int;

  UPDATE public.payment_attempts
  SET status = 'succeeded', provider_payment_id = p_provider_payment_id, updated_at = now()
  WHERE id = v_attempt.id;

  UPDATE public.checkouts
  SET status = 'completed'
  WHERE id = v_checkout.id;

  -- Debit wallet if redeemed
  IF v_checkout.wallet_redeemed_paise > 0 THEN
    SELECT id INTO v_wallet_id FROM public.wallets WHERE customer_id = v_checkout.customer_id;
    PERFORM public.post_wallet_transaction(
      v_wallet_id,
      'debit',
      v_checkout.wallet_redeemed_paise,
      'checkout_redemption',
      v_checkout.id,
      'Checkout wallet redemption',
      'checkout_wallet_' || v_checkout.id::text,
      v_checkout.customer_id
    );
  END IF;

  INSERT INTO public.subscriptions (
    customer_id,
    outlet_id,
    address_id,
    goal_id,
    delivery_preference,
    meals_per_day,
    weekdays,
    total_meals_purchased,
    meals_remaining,
    status,
    start_date,
    end_date
  )
  VALUES (
    v_checkout.customer_id,
    (v_cfg->>'outletId')::uuid,
    (v_cfg->>'addressId')::uuid,
    NULLIF(v_cfg->>'goalId', '')::uuid,
    COALESCE(v_cfg->>'deliveryPreference', 'separate'),
    (v_cfg->>'mealsPerDay')::int,
    ARRAY(SELECT jsonb_array_elements_text(v_cfg->'weekdays'))::int[],
    v_total_meals,
    v_total_meals,
    'active',
    (v_cfg->>'startDate')::date,
    (v_cfg->>'endDate')::date
  )
  RETURNING id INTO v_sub_id;

  -- Pricing snapshot
  INSERT INTO public.subscription_pricing_snapshots (
    subscription_id,
    total_meals,
    band_name,
    rate_per_meal_paise,
    base_price_paise,
    coupon_id,
    coupon_discount_paise,
    wallet_redeemed_paise,
    tax_paise,
    delivery_fee_paise,
    final_paid_paise,
    effective_rate_paise
  )
  VALUES (
    v_sub_id,
    v_total_meals,
    COALESCE(v_quote->>'bandName', 'Standard'),
    (v_quote->>'ratePerMealPaise')::int,
    (v_quote->>'basePricePaise')::int,
    v_checkout.coupon_id,
    COALESCE((v_quote->>'couponDiscountPaise')::int, 0),
    v_checkout.wallet_redeemed_paise,
    COALESCE((v_quote->>'taxPaise')::int, 0),
    COALESCE((v_quote->>'deliveryFeePaise')::int, 0),
    v_checkout.final_payable_paise,
    ROUND(v_checkout.final_payable_paise::numeric / v_total_meals)::int
  );

  -- Coupon redemption
  IF v_checkout.coupon_id IS NOT NULL THEN
    INSERT INTO public.coupon_redemptions (coupon_id, customer_id, subscription_id, discount_paise)
    VALUES (
      v_checkout.coupon_id,
      v_checkout.customer_id,
      v_sub_id,
      COALESCE((v_quote->>'couponDiscountPaise')::int, 0)
    );

    UPDATE public.coupons
    SET usage_count = usage_count + 1
    WHERE id = v_checkout.coupon_id;
  END IF;

  -- Entitlement ledger
  INSERT INTO public.subscription_entitlement_ledger (
    subscription_id, event_type, delta_meals, balance_after, source_type, source_id, idempotency_key, reason, actor_id
  )
  VALUES (
    v_sub_id,
    'purchased',
    v_total_meals,
    v_total_meals,
    'payment',
    v_attempt.id,
    'sub_purchase_' || v_attempt.id::text,
    'Subscription activated after verified payment',
    v_checkout.customer_id
  );

  INSERT INTO public.payments (payment_attempt_id, subscription_id, customer_id, amount_paise, receipt_number)
  VALUES (v_attempt.id, v_sub_id, v_checkout.customer_id, v_attempt.amount_paise, p_receipt_number);

  RETURN v_sub_id;
END;
$$;

-- 5. Transactional RPC: Idempotent Daily Order Generation
CREATE OR REPLACE FUNCTION public.generate_daily_orders_for_date(p_service_date date)
RETURNS int
LANGUAGE plpgsql
SECURITY DEFINER
SET search_path = public
AS $$
DECLARE
  v_count int := 0;
BEGIN
  WITH eligible AS (
    SELECT
      ss.subscription_id,
      s.customer_id,
      s.outlet_id,
      ss.service_date,
      ss.meal_slot,
      s.delivery_preference,
      to_jsonb(a.*) AS address_snapshot,
      (ss.service_date::timestamp + ds.dispatch_time_local) AT TIME ZONE 'Asia/Kolkata' AS dispatch_ts
    FROM public.subscription_schedules ss
    JOIN public.subscriptions s ON s.id = ss.subscription_id
    JOIN public.addresses a ON a.id = s.address_id
    JOIN public.dispatch_schedules ds ON ds.outlet_id = s.outlet_id AND ds.meal_slot = ss.meal_slot
    WHERE ss.service_date = p_service_date
      AND ss.status = 'scheduled'
      AND s.status = 'active'
      AND s.meals_remaining > 0
  ),
  inserted AS (
    INSERT INTO public.meal_orders (
      subscription_id, customer_id, outlet_id, service_date, meal_slot,
      dispatch_time, cutoff_at, status, delivery_preference, address_snapshot
    )
    SELECT
      subscription_id,
      customer_id,
      outlet_id,
      service_date,
      meal_slot,
      dispatch_ts,
      dispatch_ts - interval '6 hours',
      'scheduled',
      delivery_preference,
      address_snapshot
    FROM eligible
    ON CONFLICT (subscription_id, service_date, meal_slot) DO NOTHING
    RETURNING id
  )
  SELECT count(*) INTO v_count FROM inserted;

  RETURN v_count;
END;
$$;

-- Revoke RPC execute rights from anon & authenticated (server-only via secret key)
REVOKE ALL ON FUNCTION public.post_wallet_transaction(uuid, text, int, text, uuid, text, text, uuid) FROM PUBLIC, anon, authenticated;
REVOKE ALL ON FUNCTION public.approve_cancellation_request(uuid, uuid, boolean, int, text) FROM PUBLIC, anon, authenticated;
REVOKE ALL ON FUNCTION public.activate_subscription_from_payment(uuid, text, text) FROM PUBLIC, anon, authenticated;
REVOKE ALL ON FUNCTION public.generate_daily_orders_for_date(date) FROM PUBLIC, anon, authenticated;

-- 6. Enable RLS on ALL tables
ALTER TABLE public.outlets ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.service_zones ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.dispatch_schedules ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.roles ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.permissions ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.role_permissions ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.customers ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.addresses ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.staff_users ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.staff_outlet_assignments ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.business_settings ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.integration_credentials ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.webhook_events ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.audit_logs ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.nutrition_goals ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.dietary_preferences ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.allergens ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.ingredients ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.customer_profiles ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.customer_preferences ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.customer_allergens ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.customer_ingredient_restrictions ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.meal_categories ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.cuisines ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.meals ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.meal_nutrition ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.meal_ingredients ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.meal_allergens ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.meal_tags ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.meal_tag_map ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.meal_availability ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.menu_schedules ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.goal_meal_mappings ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.meal_compatibilities ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.subscription_plans ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.pricing_bands ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.coupons ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.wallets ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.wallet_transactions ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.checkouts ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.payment_attempts ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.subscriptions ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.subscription_pricing_snapshots ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.subscription_entitlement_ledger ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.subscription_schedules ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.subscription_renewals ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.subscription_pause_skip_records ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.coupon_redemptions ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.payments ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.cancellation_requests ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.payment_reversals ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.meal_orders ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.meal_selections ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.order_status_events ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.kitchen_batches ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.dispatch_batches ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.delivery_preferences ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.delivery_groups ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.delivery_group_items ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.delivery_bookings ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.delivery_events ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.provider_mappings ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.delivery_exceptions ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.support_tickets ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.support_messages ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.notifications ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.notification_attempts ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.customer_reviews ENABLE ROW LEVEL SECURITY;

-- 7. Explicit Grants
REVOKE ALL ON ALL TABLES IN SCHEMA public FROM PUBLIC, anon, authenticated;

-- Public catalogue & reference read access
GRANT SELECT ON
  public.outlets,
  public.service_zones,
  public.dispatch_schedules,
  public.nutrition_goals,
  public.dietary_preferences,
  public.allergens,
  public.ingredients,
  public.meal_categories,
  public.cuisines,
  public.meals,
  public.meal_nutrition,
  public.meal_ingredients,
  public.meal_allergens,
  public.meal_tags,
  public.meal_tag_map,
  public.meal_availability,
  public.menu_schedules,
  public.goal_meal_mappings,
  public.meal_compatibilities,
  public.subscription_plans,
  public.pricing_bands
TO anon, authenticated;

-- Authenticated customer read/write on own profile/preferences/addresses/support
GRANT SELECT, INSERT, UPDATE ON
  public.customers,
  public.customer_profiles,
  public.customer_preferences,
  public.delivery_preferences,
  public.addresses,
  public.support_tickets,
  public.support_messages,
  public.customer_reviews
TO authenticated;

GRANT SELECT, INSERT, DELETE ON
  public.customer_allergens,
  public.customer_ingredient_restrictions
TO authenticated;

-- Authenticated read-only on financial, subscription, order, delivery & notification records
GRANT SELECT ON
  public.subscriptions,
  public.subscription_pricing_snapshots,
  public.subscription_entitlement_ledger,
  public.subscription_schedules,
  public.subscription_renewals,
  public.subscription_pause_skip_records,
  public.checkouts,
  public.payment_attempts,
  public.payments,
  public.coupon_redemptions,
  public.wallets,
  public.wallet_transactions,
  public.cancellation_requests,
  public.meal_orders,
  public.meal_selections,
  public.order_status_events,
  public.delivery_groups,
  public.delivery_group_items,
  public.delivery_bookings,
  public.delivery_events,
  public.notifications
TO authenticated;

GRANT UPDATE (read_at) ON public.notifications TO authenticated;

-- 8. RLS Policies

-- Public read-only reference policies
CREATE POLICY "public_read_outlets" ON public.outlets FOR SELECT USING (is_active = true);
CREATE POLICY "public_read_zones" ON public.service_zones FOR SELECT USING (is_serviceable = true);
CREATE POLICY "public_read_dispatch" ON public.dispatch_schedules FOR SELECT USING (is_active = true);
CREATE POLICY "public_read_goals" ON public.nutrition_goals FOR SELECT USING (is_active = true);
CREATE POLICY "public_read_diets" ON public.dietary_preferences FOR SELECT USING (is_active = true);
CREATE POLICY "public_read_allergens" ON public.allergens FOR SELECT USING (is_active = true);
CREATE POLICY "public_read_ingredients" ON public.ingredients FOR SELECT USING (true);
CREATE POLICY "public_read_categories" ON public.meal_categories FOR SELECT USING (is_active = true);
CREATE POLICY "public_read_cuisines" ON public.cuisines FOR SELECT USING (is_active = true);
CREATE POLICY "public_read_active_meals" ON public.meals FOR SELECT USING (status = 'active');
CREATE POLICY "public_read_meal_nutrition" ON public.meal_nutrition FOR SELECT USING (true);
CREATE POLICY "public_read_meal_ingredients" ON public.meal_ingredients FOR SELECT USING (true);
CREATE POLICY "public_read_meal_allergens" ON public.meal_allergens FOR SELECT USING (true);
CREATE POLICY "public_read_meal_tags" ON public.meal_tags FOR SELECT USING (true);
CREATE POLICY "public_read_meal_tag_map" ON public.meal_tag_map FOR SELECT USING (true);
CREATE POLICY "public_read_meal_availability" ON public.meal_availability FOR SELECT USING (true);
CREATE POLICY "public_read_menu_schedules" ON public.menu_schedules FOR SELECT USING (is_published = true);
CREATE POLICY "public_read_goal_mappings" ON public.goal_meal_mappings FOR SELECT USING (true);
CREATE POLICY "public_read_meal_compat" ON public.meal_compatibilities FOR SELECT USING (true);
CREATE POLICY "public_read_plans" ON public.subscription_plans FOR SELECT USING (is_active = true);
CREATE POLICY "public_read_bands" ON public.pricing_bands FOR SELECT USING (is_active = true);

-- Customer isolation policies (Customer A can NEVER read/write Customer B)
CREATE POLICY "customer_own_record" ON public.customers
  FOR ALL USING (auth.uid() = id) WITH CHECK (auth.uid() = id);

CREATE POLICY "customer_own_profile" ON public.customer_profiles
  FOR ALL USING (auth.uid() = customer_id) WITH CHECK (auth.uid() = customer_id);

CREATE POLICY "customer_own_preferences" ON public.customer_preferences
  FOR ALL USING (auth.uid() = customer_id) WITH CHECK (auth.uid() = customer_id);

CREATE POLICY "customer_own_allergens" ON public.customer_allergens
  FOR ALL USING (auth.uid() = customer_id) WITH CHECK (auth.uid() = customer_id);

CREATE POLICY "customer_own_restrictions" ON public.customer_ingredient_restrictions
  FOR ALL USING (auth.uid() = customer_id) WITH CHECK (auth.uid() = customer_id);

CREATE POLICY "customer_own_addresses" ON public.addresses
  FOR ALL USING (auth.uid() = customer_id) WITH CHECK (auth.uid() = customer_id);

CREATE POLICY "customer_own_delivery_pref" ON public.delivery_preferences
  FOR ALL USING (auth.uid() = customer_id) WITH CHECK (auth.uid() = customer_id);

CREATE POLICY "customer_own_subscriptions" ON public.subscriptions
  FOR SELECT USING (auth.uid() = customer_id);

CREATE POLICY "customer_own_snapshots" ON public.subscription_pricing_snapshots
  FOR SELECT USING (
    EXISTS (SELECT 1 FROM public.subscriptions s WHERE s.id = subscription_id AND s.customer_id = auth.uid())
  );

CREATE POLICY "customer_own_entitlements" ON public.subscription_entitlement_ledger
  FOR SELECT USING (
    EXISTS (SELECT 1 FROM public.subscriptions s WHERE s.id = subscription_id AND s.customer_id = auth.uid())
  );

CREATE POLICY "customer_own_schedules" ON public.subscription_schedules
  FOR SELECT USING (
    EXISTS (SELECT 1 FROM public.subscriptions s WHERE s.id = subscription_id AND s.customer_id = auth.uid())
  );

CREATE POLICY "customer_own_renewals" ON public.subscription_renewals
  FOR SELECT USING (
    EXISTS (SELECT 1 FROM public.subscriptions s WHERE s.id = subscription_id AND s.customer_id = auth.uid())
  );

CREATE POLICY "customer_own_pause_skip" ON public.subscription_pause_skip_records
  FOR SELECT USING (
    EXISTS (SELECT 1 FROM public.subscriptions s WHERE s.id = subscription_id AND s.customer_id = auth.uid())
  );

CREATE POLICY "customer_own_checkouts" ON public.checkouts
  FOR SELECT USING (auth.uid() = customer_id);

CREATE POLICY "customer_own_payment_attempts" ON public.payment_attempts
  FOR SELECT USING (auth.uid() = customer_id);

CREATE POLICY "customer_own_payments" ON public.payments
  FOR SELECT USING (auth.uid() = customer_id);

CREATE POLICY "customer_own_coupon_redemptions" ON public.coupon_redemptions
  FOR SELECT USING (auth.uid() = customer_id);

CREATE POLICY "customer_own_wallet" ON public.wallets
  FOR SELECT USING (auth.uid() = customer_id);

CREATE POLICY "customer_own_wallet_tx" ON public.wallet_transactions
  FOR SELECT USING (
    EXISTS (SELECT 1 FROM public.wallets w WHERE w.id = wallet_id AND w.customer_id = auth.uid())
  );

CREATE POLICY "customer_own_cancellations" ON public.cancellation_requests
  FOR SELECT USING (auth.uid() = customer_id);

CREATE POLICY "customer_own_orders" ON public.meal_orders
  FOR SELECT USING (auth.uid() = customer_id);

CREATE POLICY "customer_own_selections" ON public.meal_selections
  FOR SELECT USING (
    EXISTS (SELECT 1 FROM public.meal_orders mo WHERE mo.id = meal_order_id AND mo.customer_id = auth.uid())
  );

CREATE POLICY "customer_own_order_events" ON public.order_status_events
  FOR SELECT USING (
    EXISTS (SELECT 1 FROM public.meal_orders mo WHERE mo.id = meal_order_id AND mo.customer_id = auth.uid())
  );

CREATE POLICY "customer_own_delivery_groups" ON public.delivery_groups
  FOR SELECT USING (auth.uid() = customer_id);

CREATE POLICY "customer_own_delivery_items" ON public.delivery_group_items
  FOR SELECT USING (
    EXISTS (SELECT 1 FROM public.delivery_groups dg WHERE dg.id = delivery_group_id AND dg.customer_id = auth.uid())
  );

CREATE POLICY "customer_own_delivery_bookings" ON public.delivery_bookings
  FOR SELECT USING (
    EXISTS (SELECT 1 FROM public.delivery_groups dg WHERE dg.id = delivery_group_id AND dg.customer_id = auth.uid())
  );

CREATE POLICY "customer_own_delivery_events" ON public.delivery_events
  FOR SELECT USING (
    EXISTS (
      SELECT 1 FROM public.delivery_bookings db
      JOIN public.delivery_groups dg ON dg.id = db.delivery_group_id
      WHERE db.id = delivery_booking_id AND dg.customer_id = auth.uid()
    )
  );

CREATE POLICY "customer_own_tickets" ON public.support_tickets
  FOR ALL USING (auth.uid() = customer_id) WITH CHECK (auth.uid() = customer_id);

CREATE POLICY "customer_own_ticket_messages" ON public.support_messages
  FOR SELECT USING (
    is_internal_note = false AND
    EXISTS (SELECT 1 FROM public.support_tickets st WHERE st.id = ticket_id AND st.customer_id = auth.uid())
  );

CREATE POLICY "customer_insert_ticket_messages" ON public.support_messages
  FOR INSERT WITH CHECK (
    is_internal_note = false AND
    auth.uid() = sender_id AND
    EXISTS (SELECT 1 FROM public.support_tickets st WHERE st.id = ticket_id AND st.customer_id = auth.uid())
  );

CREATE POLICY "customer_own_notifications" ON public.notifications
  FOR SELECT USING (auth.uid() = recipient_id);

CREATE POLICY "customer_mark_notification_read" ON public.notifications
  FOR UPDATE USING (auth.uid() = recipient_id) WITH CHECK (auth.uid() = recipient_id);

CREATE POLICY "customer_own_reviews" ON public.customer_reviews
  FOR ALL USING (auth.uid() = customer_id) WITH CHECK (auth.uid() = customer_id);
-- Phase 3 Addendum: Store customer city during signup

ALTER TABLE public.customers
  ADD COLUMN IF NOT EXISTS city text;
-- Phase 2/3 Fix: Ensure service_role (used by SUPABASE_SECRET_KEY) retains full table/sequence access

GRANT USAGE ON SCHEMA public TO anon, authenticated, service_role;
GRANT ALL ON ALL TABLES IN SCHEMA public TO service_role;
GRANT ALL ON ALL SEQUENCES IN SCHEMA public TO service_role;
GRANT ALL ON ALL ROUTINES IN SCHEMA public TO service_role;
-- Phase 2 Demo Seed Data (idempotent)

-- 1. Roles & Permissions
INSERT INTO public.roles (code, name, description) VALUES
  ('customer', 'Customer', 'Subscribed or registered customer'),
  ('support', 'Customer Support', 'Handles support tickets and customer queries'),
  ('operations', 'Operations Manager', 'Oversees subscriptions, schedules, and fulfilment'),
  ('kitchen', 'Kitchen Staff', 'Views production queue and updates prep status'),
  ('finance', 'Finance Admin', 'Manages payments, wallet ledger, and cancellation approvals'),
  ('dispatch', 'Dispatch Staff', 'Manages delivery groups and courier bookings'),
  ('business_admin', 'Business Admin', 'Manages catalogue, pricing, coupons, and settings'),
  ('super_admin', 'Super Admin', 'Full access including role management')
ON CONFLICT (code) DO NOTHING;

INSERT INTO public.permissions (code, description) VALUES
  ('catalogue.manage', 'Create, edit, and archive meals and menus'),
  ('pricing.manage', 'Manage pricing bands and coupons'),
  ('subscription.override', 'Override locked meals or pause/skip subscriptions'),
  ('cancellation.approve', 'Approve, reject, or waive subscription cancellations'),
  ('wallet.adjust', 'Post manual wallet adjustments'),
  ('payment.reverse', 'Approve payment reversals/refunds'),
  ('kitchen.prep', 'View kitchen queue and update meal prep status'),
  ('delivery.dispatch', 'Create, retry, or manually fallback delivery bookings'),
  ('support.manage', 'Assign, reply, and add internal notes to tickets'),
  ('roles.manage', 'Assign and revoke staff roles'),
  ('audit.view', 'View audit logs')
ON CONFLICT (code) DO NOTHING;

INSERT INTO public.role_permissions (role_code, permission_code) VALUES
  ('support', 'support.manage'),
  ('operations', 'catalogue.manage'),
  ('operations', 'subscription.override'),
  ('operations', 'kitchen.prep'),
  ('operations', 'delivery.dispatch'),
  ('operations', 'support.manage'),
  ('kitchen', 'kitchen.prep'),
  ('finance', 'cancellation.approve'),
  ('finance', 'wallet.adjust'),
  ('finance', 'payment.reverse'),
  ('finance', 'audit.view'),
  ('dispatch', 'delivery.dispatch'),
  ('business_admin', 'catalogue.manage'),
  ('business_admin', 'pricing.manage'),
  ('business_admin', 'subscription.override'),
  ('business_admin', 'cancellation.approve'),
  ('business_admin', 'support.manage'),
  ('business_admin', 'audit.view'),
  ('super_admin', 'catalogue.manage'),
  ('super_admin', 'pricing.manage'),
  ('super_admin', 'subscription.override'),
  ('super_admin', 'cancellation.approve'),
  ('super_admin', 'wallet.adjust'),
  ('super_admin', 'payment.reverse'),
  ('super_admin', 'kitchen.prep'),
  ('super_admin', 'delivery.dispatch'),
  ('super_admin', 'support.manage'),
  ('super_admin', 'roles.manage'),
  ('super_admin', 'audit.view')
ON CONFLICT DO NOTHING;

-- 2. Demo Outlet, PIN Codes & Dispatch Times
INSERT INTO public.outlets (id, code, name, address, city, state, pin_code, phone)
VALUES (
  '11111111-1111-1111-1111-111111111101',
  'BLR-KOR-01',
  'Dr Diet Central Kitchen — Koramangala',
  '42, 100 Feet Road, Koramangala 4th Block',
  'Bengaluru',
  'Karnataka',
  '560034',
  '+91-80-4000-0001'
)
ON CONFLICT (code) DO NOTHING;

INSERT INTO public.service_zones (outlet_id, pin_code, locality, is_serviceable, available_weekdays) VALUES
  ('11111111-1111-1111-1111-111111111101', '560034', 'Koramangala', true, ARRAY[1,2,3,4,5,6]),
  ('11111111-1111-1111-1111-111111111101', '560038', 'Indiranagar', true, ARRAY[1,2,3,4,5,6]),
  ('11111111-1111-1111-1111-111111111101', '560001', 'MG Road / Central', true, ARRAY[1,2,3,4,5])
ON CONFLICT (outlet_id, pin_code) DO NOTHING;

INSERT INTO public.dispatch_schedules (outlet_id, meal_slot, dispatch_time_local) VALUES
  ('11111111-1111-1111-1111-111111111101', 'breakfast', '08:00:00'),
  ('11111111-1111-1111-1111-111111111101', 'lunch', '12:00:00'),
  ('11111111-1111-1111-1111-111111111101', 'dinner', '19:00:00')
ON CONFLICT (outlet_id, meal_slot) DO NOTHING;

-- 3. Goals, Diets, Allergens, Categories & Cuisines
INSERT INTO public.nutrition_goals (slug, name, description) VALUES
  ('weight_loss', 'Weight Loss', 'Calorie-controlled balanced meals'),
  ('weight_gain', 'Weight Gain', 'Calorie-dense nutrient-rich meals'),
  ('muscle_building', 'Muscle Building', 'High-protein meals for strength and recovery'),
  ('general_fitness', 'General Fitness', 'Everyday balanced macros')
ON CONFLICT (slug) DO NOTHING;

INSERT INTO public.dietary_preferences (slug, name) VALUES
  ('veg', 'Vegetarian'),
  ('non_veg', 'Non-Vegetarian'),
  ('egg_inclusive', 'Egg-Inclusive')
ON CONFLICT (slug) DO NOTHING;

INSERT INTO public.allergens (code, name) VALUES
  ('peanuts', 'Peanuts'),
  ('dairy', 'Dairy'),
  ('gluten', 'Gluten'),
  ('soy', 'Soy'),
  ('tree_nuts', 'Tree Nuts'),
  ('eggs', 'Eggs')
ON CONFLICT (code) DO NOTHING;

INSERT INTO public.meal_categories (slug, name, sort_order) VALUES
  ('breakfast', 'Breakfast', 1),
  ('lunch', 'Lunch', 2),
  ('dinner', 'Dinner', 3),
  ('snack', 'Snack', 4)
ON CONFLICT (slug) DO NOTHING;

INSERT INTO public.cuisines (slug, name, is_active) VALUES
  ('indian', 'North Indian', true),
  ('mexican', 'Mexican', true),
  ('thai', 'Thai', true),
  ('italian', 'Italian', true),
  ('continental', 'Continental', true),
  ('mediterranean', 'Mediterranean', true),
  ('asian', 'Asian', false)
ON CONFLICT (slug) DO UPDATE
SET name = EXCLUDED.name,
    is_active = EXCLUDED.is_active;

-- 4. Sample Meals, Nutrition & Allergens
INSERT INTO public.meals (id, code, name, description, category_id, cuisine_id, dietary_preference_id, spice_level, status)
SELECT
  '22222222-2222-2222-2222-222222222201',
  'MEAL-PANEER-BOWL',
  'Herb Grilled Paneer & Quinoa Bowl',
  'High-protein cottage cheese with herbed quinoa and roasted vegetables.',
  (SELECT id FROM public.meal_categories WHERE slug = 'lunch'),
  (SELECT id FROM public.cuisines WHERE slug = 'indian'),
  (SELECT id FROM public.dietary_preferences WHERE slug = 'veg'),
  'mild',
  'active'
ON CONFLICT (code) DO NOTHING;

INSERT INTO public.meals (id, code, name, description, category_id, cuisine_id, dietary_preference_id, spice_level, status)
SELECT
  '22222222-2222-2222-2222-222222222202',
  'MEAL-CHICKEN-SALAD',
  'Mediterranean Grilled Chicken Salad',
  'Lean grilled chicken breast with olive oil dressing and greens (dairy-free, peanut-free).',
  (SELECT id FROM public.meal_categories WHERE slug = 'lunch'),
  (SELECT id FROM public.cuisines WHERE slug = 'mediterranean'),
  (SELECT id FROM public.dietary_preferences WHERE slug = 'non_veg'),
  'mild',
  'active'
ON CONFLICT (code) DO NOTHING;

INSERT INTO public.meals (id, code, name, description, category_id, cuisine_id, dietary_preference_id, spice_level, status)
SELECT
  '22222222-2222-2222-2222-222222222203',
  'MEAL-PEANUT-TOFU',
  'Satay Peanut Tofu Stir-Fry',
  'Crispy tofu tossed in roasted peanut sauce with brown rice.',
  (SELECT id FROM public.meal_categories WHERE slug = 'dinner'),
  (SELECT id FROM public.cuisines WHERE slug = 'asian'),
  (SELECT id FROM public.dietary_preferences WHERE slug = 'veg'),
  'medium',
  'active'
ON CONFLICT (code) DO NOTHING;

INSERT INTO public.meal_nutrition (meal_id, calories_kcal, protein_g, carbs_g, fat_g, fiber_g, provenance_note) VALUES
  ('22222222-2222-2222-2222-222222222201', 480, 32.0, 44.0, 18.0, 7.0, 'Kitchen recipe macro calculation'),
  ('22222222-2222-2222-2222-222222222202', 420, 40.0, 22.0, 16.0, 6.0, 'Kitchen recipe macro calculation'),
  ('22222222-2222-2222-2222-222222222203', 510, 26.0, 52.0, 20.0, 8.0, 'Kitchen recipe macro calculation')
ON CONFLICT (meal_id) DO NOTHING;

INSERT INTO public.meal_allergens (meal_id, allergen_id)
SELECT '22222222-2222-2222-2222-222222222201', id FROM public.allergens WHERE code = 'dairy'
ON CONFLICT DO NOTHING;

INSERT INTO public.meal_allergens (meal_id, allergen_id)
SELECT '22222222-2222-2222-2222-222222222203', id FROM public.allergens WHERE code IN ('peanuts', 'soy')
ON CONFLICT DO NOTHING;

-- 5. Proposed Volume Pricing Bands (paise) & Trial Plan
INSERT INTO public.pricing_bands (id, name, min_meals, max_meals, rate_per_meal_paise, is_active, is_proposed) VALUES
  ('33333333-3333-3333-3333-333333333301', 'Starter (1-14 meals)', 1, 14, 26000, true, true),
  ('33333333-3333-3333-3333-333333333302', 'Bi-Weekly (15-29 meals)', 15, 29, 24000, true, true),
  ('33333333-3333-3333-3333-333333333303', 'Monthly (30-59 meals)', 30, 59, 23000, true, true),
  ('33333333-3333-3333-3333-333333333304', 'Extended (60-89 meals)', 60, 89, 22000, true, true),
  ('33333333-3333-3333-3333-333333333305', 'Long Term (90+ meals)', 90, NULL, 20000, true, true)
ON CONFLICT (id) DO NOTHING;

INSERT INTO public.subscription_plans (code, name, is_trial, fixed_meals, fixed_price_paise, is_legacy, is_active) VALUES
  ('TRIAL_99', 'One-Time Trial Meal (₹99)', true, 1, 9900, false, true)
ON CONFLICT (code) DO NOTHING;

-- 6. DEMO Business Settings for Pending Rules
INSERT INTO public.business_settings (key, value, is_demo, description) VALUES
  ('pause_policy', '{"max_pauses_per_sub": 2, "min_notice_hours": 24, "max_pause_days": 14}', true, 'DEMO pause limits pending ops sign-off'),
  ('skip_policy', '{"extend_end_date": true, "max_skips_per_sub": 5}', true, 'DEMO skip policy pending ops sign-off'),
  ('wallet_policy', '{"expiry_days": null, "max_redemption_percent": 100}', true, 'DEMO wallet redemption limits pending finance sign-off'),
  ('auth_method', '{"customer_login": "email_otp"}', true, 'DEMO auth method pending security sign-off')
ON CONFLICT (key) DO NOTHING;
