-- Phase 2 Demo Seed Data (idempotent)

-- 1. Roles & Permissions
INSERT INTO public.roles (code, name, description) VALUES
  ('customer', 'Customer', 'Subscribed or registered customer'),
  ('support', 'Customer Support', 'Handles support tickets and customer queries'),
  ('operations', 'Operations Manager', 'Oversees subscriptions, schedules, and fulfilment'),
  ('kitchen', 'Kitchen Staff', 'Views production queue and updates prep status'),
  ('finance', 'Finance Admin', 'Manages payments, wallet ledger, and cancellation approvals'),
  ('dispatch', 'Dispatch Staff', 'Manages delivery groups and courier bookings'),
  ('business_admin', 'Business Admin', 'Manages catalogue, pricing, coupons, and settings'),
  ('super_admin', 'Super Admin', 'Full access including role management')
ON CONFLICT (code) DO NOTHING;

INSERT INTO public.permissions (code, description) VALUES
  ('catalogue.manage', 'Create, edit, and archive meals and menus'),
  ('pricing.manage', 'Manage pricing bands and coupons'),
  ('subscription.override', 'Override locked meals or pause/skip subscriptions'),
  ('cancellation.approve', 'Approve, reject, or waive subscription cancellations'),
  ('wallet.adjust', 'Post manual wallet adjustments'),
  ('payment.reverse', 'Approve payment reversals/refunds'),
  ('kitchen.prep', 'View kitchen queue and update meal prep status'),
  ('delivery.dispatch', 'Create, retry, or manually fallback delivery bookings'),
  ('support.manage', 'Assign, reply, and add internal notes to tickets'),
  ('roles.manage', 'Assign and revoke staff roles'),
  ('audit.view', 'View audit logs')
ON CONFLICT (code) DO NOTHING;

INSERT INTO public.role_permissions (role_code, permission_code) VALUES
  ('support', 'support.manage'),
  ('operations', 'catalogue.manage'),
  ('operations', 'subscription.override'),
  ('operations', 'kitchen.prep'),
  ('operations', 'delivery.dispatch'),
  ('operations', 'support.manage'),
  ('kitchen', 'kitchen.prep'),
  ('finance', 'cancellation.approve'),
  ('finance', 'wallet.adjust'),
  ('finance', 'payment.reverse'),
  ('finance', 'audit.view'),
  ('dispatch', 'delivery.dispatch'),
  ('business_admin', 'catalogue.manage'),
  ('business_admin', 'pricing.manage'),
  ('business_admin', 'subscription.override'),
  ('business_admin', 'cancellation.approve'),
  ('business_admin', 'support.manage'),
  ('business_admin', 'audit.view'),
  ('super_admin', 'catalogue.manage'),
  ('super_admin', 'pricing.manage'),
  ('super_admin', 'subscription.override'),
  ('super_admin', 'cancellation.approve'),
  ('super_admin', 'wallet.adjust'),
  ('super_admin', 'payment.reverse'),
  ('super_admin', 'kitchen.prep'),
  ('super_admin', 'delivery.dispatch'),
  ('super_admin', 'support.manage'),
  ('super_admin', 'roles.manage'),
  ('super_admin', 'audit.view')
ON CONFLICT DO NOTHING;

-- 2. Demo Outlet, PIN Codes & Dispatch Times
INSERT INTO public.outlets (id, code, name, address, city, state, pin_code, phone)
VALUES (
  '11111111-1111-1111-1111-111111111101',
  'BLR-KOR-01',
  'Dr Diet Central Kitchen — Koramangala',
  '42, 100 Feet Road, Koramangala 4th Block',
  'Bengaluru',
  'Karnataka',
  '560034',
  '+91-80-4000-0001'
)
ON CONFLICT (code) DO NOTHING;

INSERT INTO public.service_zones (outlet_id, pin_code, locality, is_serviceable, available_weekdays) VALUES
  ('11111111-1111-1111-1111-111111111101', '560034', 'Koramangala', true, ARRAY[1,2,3,4,5,6]),
  ('11111111-1111-1111-1111-111111111101', '560038', 'Indiranagar', true, ARRAY[1,2,3,4,5,6]),
  ('11111111-1111-1111-1111-111111111101', '560001', 'MG Road / Central', true, ARRAY[1,2,3,4,5])
ON CONFLICT (outlet_id, pin_code) DO NOTHING;

INSERT INTO public.dispatch_schedules (outlet_id, meal_slot, dispatch_time_local) VALUES
  ('11111111-1111-1111-1111-111111111101', 'breakfast', '08:00:00'),
  ('11111111-1111-1111-1111-111111111101', 'lunch', '12:00:00'),
  ('11111111-1111-1111-1111-111111111101', 'dinner', '19:00:00')
ON CONFLICT (outlet_id, meal_slot) DO NOTHING;

-- 3. Goals, Diets, Allergens, Categories & Cuisines
INSERT INTO public.nutrition_goals (slug, name, description) VALUES
  ('weight_loss', 'Weight Loss', 'Calorie-controlled balanced meals'),
  ('weight_gain', 'Weight Gain', 'Calorie-dense nutrient-rich meals'),
  ('muscle_building', 'Muscle Building', 'High-protein meals for strength and recovery'),
  ('general_fitness', 'General Fitness', 'Everyday balanced macros')
ON CONFLICT (slug) DO NOTHING;

INSERT INTO public.dietary_preferences (slug, name) VALUES
  ('veg', 'Vegetarian'),
  ('non_veg', 'Non-Vegetarian'),
  ('egg_inclusive', 'Egg-Inclusive')
ON CONFLICT (slug) DO NOTHING;

INSERT INTO public.allergens (code, name) VALUES
  ('peanuts', 'Peanuts'),
  ('dairy', 'Dairy'),
  ('gluten', 'Gluten'),
  ('soy', 'Soy'),
  ('tree_nuts', 'Tree Nuts'),
  ('eggs', 'Eggs')
ON CONFLICT (code) DO NOTHING;

INSERT INTO public.meal_categories (slug, name, sort_order) VALUES
  ('breakfast', 'Breakfast', 1),
  ('lunch', 'Lunch', 2),
  ('dinner', 'Dinner', 3),
  ('snack', 'Snack', 4)
ON CONFLICT (slug) DO NOTHING;

INSERT INTO public.cuisines (slug, name, is_active) VALUES
  ('indian', 'North Indian', true),
  ('mexican', 'Mexican', true),
  ('thai', 'Thai', true),
  ('italian', 'Italian', true),
  ('continental', 'Continental', true),
  ('mediterranean', 'Mediterranean', true),
  ('asian', 'Asian', false)
ON CONFLICT (slug) DO UPDATE
SET name = EXCLUDED.name,
    is_active = EXCLUDED.is_active;

-- 4. Sample Meals, Nutrition & Allergens
INSERT INTO public.meals (id, code, name, description, category_id, cuisine_id, dietary_preference_id, spice_level, status)
SELECT
  '22222222-2222-2222-2222-222222222201',
  'MEAL-PANEER-BOWL',
  'Herb Grilled Paneer & Quinoa Bowl',
  'High-protein cottage cheese with herbed quinoa and roasted vegetables.',
  (SELECT id FROM public.meal_categories WHERE slug = 'lunch'),
  (SELECT id FROM public.cuisines WHERE slug = 'indian'),
  (SELECT id FROM public.dietary_preferences WHERE slug = 'veg'),
  'mild',
  'active'
ON CONFLICT (code) DO NOTHING;

INSERT INTO public.meals (id, code, name, description, category_id, cuisine_id, dietary_preference_id, spice_level, status)
SELECT
  '22222222-2222-2222-2222-222222222202',
  'MEAL-CHICKEN-SALAD',
  'Mediterranean Grilled Chicken Salad',
  'Lean grilled chicken breast with olive oil dressing and greens (dairy-free, peanut-free).',
  (SELECT id FROM public.meal_categories WHERE slug = 'lunch'),
  (SELECT id FROM public.cuisines WHERE slug = 'mediterranean'),
  (SELECT id FROM public.dietary_preferences WHERE slug = 'non_veg'),
  'mild',
  'active'
ON CONFLICT (code) DO NOTHING;

INSERT INTO public.meals (id, code, name, description, category_id, cuisine_id, dietary_preference_id, spice_level, status)
SELECT
  '22222222-2222-2222-2222-222222222203',
  'MEAL-PEANUT-TOFU',
  'Satay Peanut Tofu Stir-Fry',
  'Crispy tofu tossed in roasted peanut sauce with brown rice.',
  (SELECT id FROM public.meal_categories WHERE slug = 'dinner'),
  (SELECT id FROM public.cuisines WHERE slug = 'asian'),
  (SELECT id FROM public.dietary_preferences WHERE slug = 'veg'),
  'medium',
  'active'
ON CONFLICT (code) DO NOTHING;

INSERT INTO public.meal_nutrition (meal_id, calories_kcal, protein_g, carbs_g, fat_g, fiber_g, provenance_note) VALUES
  ('22222222-2222-2222-2222-222222222201', 480, 32.0, 44.0, 18.0, 7.0, 'Kitchen recipe macro calculation'),
  ('22222222-2222-2222-2222-222222222202', 420, 40.0, 22.0, 16.0, 6.0, 'Kitchen recipe macro calculation'),
  ('22222222-2222-2222-2222-222222222203', 510, 26.0, 52.0, 20.0, 8.0, 'Kitchen recipe macro calculation')
ON CONFLICT (meal_id) DO NOTHING;

INSERT INTO public.meal_allergens (meal_id, allergen_id)
SELECT '22222222-2222-2222-2222-222222222201', id FROM public.allergens WHERE code = 'dairy'
ON CONFLICT DO NOTHING;

INSERT INTO public.meal_allergens (meal_id, allergen_id)
SELECT '22222222-2222-2222-2222-222222222203', id FROM public.allergens WHERE code IN ('peanuts', 'soy')
ON CONFLICT DO NOTHING;

-- 5. Proposed Volume Pricing Bands (paise) & Trial Plan
INSERT INTO public.pricing_bands (id, name, min_meals, max_meals, rate_per_meal_paise, is_active, is_proposed) VALUES
  ('33333333-3333-3333-3333-333333333301', 'Starter (1-14 meals)', 1, 14, 26000, true, true),
  ('33333333-3333-3333-3333-333333333302', 'Bi-Weekly (15-29 meals)', 15, 29, 24000, true, true),
  ('33333333-3333-3333-3333-333333333303', 'Monthly (30-59 meals)', 30, 59, 23000, true, true),
  ('33333333-3333-3333-3333-333333333304', 'Extended (60-89 meals)', 60, 89, 22000, true, true),
  ('33333333-3333-3333-3333-333333333305', 'Long Term (90+ meals)', 90, NULL, 20000, true, true)
ON CONFLICT (id) DO NOTHING;

INSERT INTO public.subscription_plans (code, name, is_trial, fixed_meals, fixed_price_paise, is_legacy, is_active) VALUES
  ('TRIAL_99', 'One-Time Trial Meal (₹99)', true, 1, 9900, false, true)
ON CONFLICT (code) DO NOTHING;

-- 6. DEMO Business Settings for Pending Rules
INSERT INTO public.business_settings (key, value, is_demo, description) VALUES
  ('pause_policy', '{"max_pauses_per_sub": 2, "min_notice_hours": 24, "max_pause_days": 14}', true, 'DEMO pause limits pending ops sign-off'),
  ('skip_policy', '{"extend_end_date": true, "max_skips_per_sub": 5}', true, 'DEMO skip policy pending ops sign-off'),
  ('wallet_policy', '{"expiry_days": null, "max_redemption_percent": 100}', true, 'DEMO wallet redemption limits pending finance sign-off'),
  ('auth_method', '{"customer_login": "email_otp"}', true, 'DEMO auth method pending security sign-off')
ON CONFLICT (key) DO NOTHING;
