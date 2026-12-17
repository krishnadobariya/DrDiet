-- Phase 3 (Admin-Managed Dynamic Features): Order Fulfilment & Delivery Partner Assignment

ALTER TABLE public.meal_orders
  ADD COLUMN IF NOT EXISTS delivery_partner_name text,
  ADD COLUMN IF NOT EXISTS delivery_partner_phone text,
  ADD COLUMN IF NOT EXISTS delivery_instructions text,
  ADD COLUMN IF NOT EXISTS status_updated_at timestamptz DEFAULT now();
