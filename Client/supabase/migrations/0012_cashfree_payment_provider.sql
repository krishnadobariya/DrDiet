-- Allow 'cashfree' in public.payment_attempts.provider check constraint
ALTER TABLE public.payment_attempts
  DROP CONSTRAINT IF EXISTS payment_attempts_provider_check;

ALTER TABLE public.payment_attempts
  ADD CONSTRAINT payment_attempts_provider_check
  CHECK (provider IN ('mock', 'razorpay', 'cashfree'));
