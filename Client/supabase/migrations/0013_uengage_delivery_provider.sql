-- Allow 'uengage' in public.delivery_bookings.provider check constraint
ALTER TABLE public.delivery_bookings
  DROP CONSTRAINT IF EXISTS delivery_bookings_provider_check;

ALTER TABLE public.delivery_bookings
  ADD CONSTRAINT delivery_bookings_provider_check
  CHECK (provider IN ('mock_pidge', 'pidge', 'manual', 'uengage'));
