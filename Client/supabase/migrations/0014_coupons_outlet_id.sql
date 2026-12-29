-- Add optional outlet_id to public.coupons (NULL = valid across all outlets)
ALTER TABLE public.coupons
  ADD COLUMN IF NOT EXISTS outlet_id uuid REFERENCES public.outlets(id) ON DELETE SET NULL;

CREATE INDEX IF NOT EXISTS idx_coupons_outlet_id
  ON public.coupons (outlet_id);
