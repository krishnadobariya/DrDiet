-- Add outlet_id to public.customers so every customer is scoped to an outlet at signup/onboarding
ALTER TABLE public.customers
  ADD COLUMN IF NOT EXISTS outlet_id uuid REFERENCES public.outlets(id) ON DELETE SET NULL;

CREATE INDEX IF NOT EXISTS idx_customers_outlet_id
  ON public.customers (outlet_id);

-- Backfill existing customers from their latest subscription, default address PIN, or city
UPDATE public.customers c
SET outlet_id = COALESCE(
  (
    SELECT s.outlet_id
    FROM public.subscriptions s
    WHERE s.customer_id = c.id
    ORDER BY s.created_at DESC
    LIMIT 1
  ),
  (
    SELECT sz.outlet_id
    FROM public.addresses a
    JOIN public.service_zones sz ON sz.pin_code = a.pin_code
    WHERE a.customer_id = c.id AND a.deleted_at IS NULL
    ORDER BY a.is_default DESC, a.created_at DESC
    LIMIT 1
  ),
  (
    SELECT o.id
    FROM public.outlets o
    WHERE o.is_active = true
      AND c.city IS NOT NULL
      AND (
        lower(o.city) = lower(c.city)
        OR (lower(c.city) = 'bangalore' AND lower(o.city) = 'bengaluru')
      )
    ORDER BY o.created_at ASC
    LIMIT 1
  )
)
WHERE c.outlet_id IS NULL;
