-- Customer saved payment methods (UPI / Card display labels for checkout & profile)

CREATE TABLE IF NOT EXISTS public.customer_payment_methods (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  customer_id uuid NOT NULL REFERENCES public.customers(id) ON DELETE CASCADE,
  method_type text NOT NULL CHECK (method_type IN ('upi', 'card')),
  label text NOT NULL,
  sub_label text NOT NULL DEFAULT 'Saved',
  is_default boolean NOT NULL DEFAULT false,
  created_at timestamptz NOT NULL DEFAULT now()
);

CREATE INDEX IF NOT EXISTS idx_customer_payment_methods_customer
  ON public.customer_payment_methods (customer_id, created_at DESC);

ALTER TABLE public.customer_payment_methods ENABLE ROW LEVEL SECURITY;

CREATE POLICY "customer_own_payment_methods" ON public.customer_payment_methods
  FOR ALL USING (auth.uid() = customer_id) WITH CHECK (auth.uid() = customer_id);

GRANT SELECT, INSERT, UPDATE, DELETE ON public.customer_payment_methods TO authenticated;
GRANT ALL ON public.customer_payment_methods TO service_role;
