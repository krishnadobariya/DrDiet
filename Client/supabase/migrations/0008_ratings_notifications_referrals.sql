-- Phase 1 (Admin-Managed Dynamic Features): Meal Ratings, Notifications, and Referrals

-- 1. Meal Ratings
CREATE TABLE IF NOT EXISTS public.meal_ratings (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  customer_id uuid NOT NULL REFERENCES public.customers(id) ON DELETE CASCADE,
  meal_order_id uuid REFERENCES public.meal_orders(id) ON DELETE SET NULL,
  meal_id uuid REFERENCES public.meals(id) ON DELETE SET NULL,
  stars smallint NOT NULL CHECK (stars BETWEEN 1 AND 5),
  tags text[] NOT NULL DEFAULT '{}',
  comment text,
  created_at timestamptz NOT NULL DEFAULT now(),
  updated_at timestamptz NOT NULL DEFAULT now()
);

CREATE UNIQUE INDEX IF NOT EXISTS uq_meal_ratings_customer_order
  ON public.meal_ratings (customer_id, meal_order_id)
  WHERE meal_order_id IS NOT NULL;

ALTER TABLE public.meal_ratings ENABLE ROW LEVEL SECURITY;

CREATE POLICY "customer_own_meal_ratings" ON public.meal_ratings
  FOR ALL USING (auth.uid() = customer_id) WITH CHECK (auth.uid() = customer_id);

GRANT SELECT, INSERT, UPDATE ON public.meal_ratings TO authenticated;
GRANT ALL ON public.meal_ratings TO service_role;

-- 2. Customer Notifications
CREATE TABLE IF NOT EXISTS public.customer_notifications (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  customer_id uuid NOT NULL REFERENCES public.customers(id) ON DELETE CASCADE,
  category text NOT NULL CHECK (category IN ('Orders', 'Plan', 'Offers')),
  icon text NOT NULL DEFAULT 'truck' CHECK (icon IN ('truck', 'clock', 'renew', 'swap', 'wallet')),
  title text NOT NULL,
  body text NOT NULL,
  is_read boolean NOT NULL DEFAULT false,
  created_at timestamptz NOT NULL DEFAULT now()
);

CREATE INDEX IF NOT EXISTS idx_customer_notifications_customer_created
  ON public.customer_notifications (customer_id, created_at DESC);

ALTER TABLE public.customer_notifications ENABLE ROW LEVEL SECURITY;

CREATE POLICY "customer_own_notifications" ON public.customer_notifications
  FOR SELECT USING (auth.uid() = customer_id);

CREATE POLICY "customer_update_own_notifications" ON public.customer_notifications
  FOR UPDATE USING (auth.uid() = customer_id) WITH CHECK (auth.uid() = customer_id);

GRANT SELECT, UPDATE ON public.customer_notifications TO authenticated;
GRANT ALL ON public.customer_notifications TO service_role;

-- 3. Referrals
CREATE TABLE IF NOT EXISTS public.referrals (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  referrer_customer_id uuid NOT NULL REFERENCES public.customers(id) ON DELETE CASCADE,
  referral_code text NOT NULL,
  referred_customer_id uuid REFERENCES public.customers(id) ON DELETE SET NULL,
  referred_label text,
  status text NOT NULL DEFAULT 'pending' CHECK (status IN ('pending', 'completed', 'rewarded')),
  reward_paise integer NOT NULL DEFAULT 50000 CHECK (reward_paise >= 0),
  created_at timestamptz NOT NULL DEFAULT now(),
  updated_at timestamptz NOT NULL DEFAULT now()
);

CREATE INDEX IF NOT EXISTS idx_referrals_referrer
  ON public.referrals (referrer_customer_id, created_at DESC);

ALTER TABLE public.referrals ENABLE ROW LEVEL SECURITY;

CREATE POLICY "customer_own_referrals" ON public.referrals
  FOR SELECT USING (auth.uid() = referrer_customer_id);

GRANT SELECT ON public.referrals TO authenticated;
GRANT ALL ON public.referrals TO service_role;
