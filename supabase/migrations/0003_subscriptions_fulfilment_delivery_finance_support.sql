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
