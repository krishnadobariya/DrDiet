-- Phase 3 Addendum: Store customer city during signup

ALTER TABLE public.customers
  ADD COLUMN IF NOT EXISTS city text;
