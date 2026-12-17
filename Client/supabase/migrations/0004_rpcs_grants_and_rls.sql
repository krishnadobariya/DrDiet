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
