-- Phase 2 (Admin-Managed Dynamic Features): FAQs, Support Tickets, CMS Legal Docs, and Goal Biometrics

-- 1. Support FAQs (Admin-managed, seeded with current defaults)
CREATE TABLE IF NOT EXISTS public.support_faqs (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  question text NOT NULL,
  answer text NOT NULL,
  sort_order integer NOT NULL DEFAULT 0,
  is_active boolean NOT NULL DEFAULT true,
  created_at timestamptz NOT NULL DEFAULT now(),
  updated_at timestamptz NOT NULL DEFAULT now()
);

ALTER TABLE public.support_faqs ENABLE ROW LEVEL SECURITY;

CREATE POLICY "public_read_active_faqs" ON public.support_faqs
  FOR SELECT USING (is_active = true);

GRANT SELECT ON public.support_faqs TO anon, authenticated;
GRANT ALL ON public.support_faqs TO service_role;

INSERT INTO public.support_faqs (question, answer, sort_order)
SELECT v.question, v.answer, v.sort_order
FROM (
  VALUES
    ('How do I change my delivery slot?', 'Open Manage Plan or My Meals and select a new delivery slot at least 6 hours before dispatch.', 1),
    ('Can I get a refund for a missed meal?', 'Verified missed deliveries are credited to your Dr Diet Wallet. Check Wallet & Refunds for details.', 2),
    ('How do I cancel my subscription?', 'Go to Manage Plan → Cancel subscription or Wallet & Refunds to submit a cancellation request for Admin approval.', 3)
) AS v(question, answer, sort_order)
WHERE NOT EXISTS (SELECT 1 FROM public.support_faqs);

-- 2. Support Tickets
CREATE TABLE IF NOT EXISTS public.support_tickets (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  customer_id uuid NOT NULL REFERENCES public.customers(id) ON DELETE CASCADE,
  subject text NOT NULL,
  message text NOT NULL,
  status text NOT NULL DEFAULT 'open' CHECK (status IN ('open', 'in_progress', 'resolved')),
  admin_reply text,
  created_at timestamptz NOT NULL DEFAULT now(),
  updated_at timestamptz NOT NULL DEFAULT now()
);

ALTER TABLE public.support_tickets ENABLE ROW LEVEL SECURITY;

CREATE POLICY "customer_own_support_tickets" ON public.support_tickets
  FOR ALL USING (auth.uid() = customer_id) WITH CHECK (auth.uid() = customer_id);

GRANT SELECT, INSERT ON public.support_tickets TO authenticated;
GRANT ALL ON public.support_tickets TO service_role;

-- 3. CMS Documents (Terms of Use & Privacy Policy, seeded with current defaults)
CREATE TABLE IF NOT EXISTS public.cms_documents (
  slug text PRIMARY KEY,
  title text NOT NULL,
  updated_label text NOT NULL DEFAULT '1 December 2026',
  sections jsonb NOT NULL DEFAULT '[]'::jsonb,
  updated_at timestamptz NOT NULL DEFAULT now()
);

ALTER TABLE public.cms_documents ENABLE ROW LEVEL SECURITY;

CREATE POLICY "public_read_cms_documents" ON public.cms_documents
  FOR SELECT USING (true);

GRANT SELECT ON public.cms_documents TO anon, authenticated;
GRANT ALL ON public.cms_documents TO service_role;

INSERT INTO public.cms_documents (slug, title, updated_label, sections)
VALUES
  (
    'terms_of_use',
    'Terms of Use',
    '1 December 2026',
    '[
      {"heading":"1. Subscriptions","body":"Plans cover scheduled meal deliveries based on your selected meal count, cuisine preferences, and delivery days."},
      {"heading":"2. Edits, skips & pauses","body":"Meal swaps, skips, and delivery slot changes must be completed at least 6 hours before your scheduled dispatch time."},
      {"heading":"3. Payments & refunds","body":"Payments are processed securely in INR. Approved refunds and referral credits are added to your Dr Diet Wallet."},
      {"heading":"4. Cancellations","body":"Subscription cancellations require Admin approval. Eligible unused meal value minus the ₹200 cancellation fee is credited to your wallet."}
    ]'::jsonb
  ),
  (
    'privacy_policy',
    'Privacy Policy',
    '1 December 2026',
    '[
      {"heading":"1. Data we collect","body":"We collect your name, phone number, delivery addresses, and dietary/allergen preferences to prepare and deliver your meals safely."},
      {"heading":"2. How we use your data","body":"Your preferences are used solely for meal recommendations, allergen filtering, kitchen preparation, and courier dispatch."},
      {"heading":"3. Data protection","body":"All customer records are protected with row-level security and encrypted transport. We never sell your personal information."}
    ]'::jsonb
  )
ON CONFLICT (slug) DO NOTHING;

-- 4. Persist Goals weight & activity level on customer_profiles
ALTER TABLE public.customer_profiles
  ADD COLUMN IF NOT EXISTS current_weight_kg numeric(5,1) DEFAULT 82,
  ADD COLUMN IF NOT EXISTS target_weight_kg numeric(5,1) DEFAULT 74,
  ADD COLUMN IF NOT EXISTS activity_level text DEFAULT 'light' CHECK (activity_level IN ('sedentary', 'light', 'very_active'));
