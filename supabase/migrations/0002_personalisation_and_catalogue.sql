-- Phase 2 Migration 0002: Personalisation & Meal Catalogue

-- 1. Personalisation Reference Tables
CREATE TABLE public.nutrition_goals (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  slug text NOT NULL UNIQUE,
  name text NOT NULL,
  description text,
  is_active boolean NOT NULL DEFAULT true
);

CREATE TABLE public.dietary_preferences (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  slug text NOT NULL UNIQUE,
  name text NOT NULL,
  is_active boolean NOT NULL DEFAULT true
);

CREATE TABLE public.allergens (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  code text NOT NULL UNIQUE,
  name text NOT NULL,
  is_active boolean NOT NULL DEFAULT true
);

CREATE TABLE public.ingredients (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  name text NOT NULL UNIQUE,
  is_allergen_source boolean NOT NULL DEFAULT false,
  allergen_id uuid REFERENCES public.allergens(id) ON DELETE SET NULL
);

-- 2. Customer Profile & Restrictions
CREATE TABLE public.customer_profiles (
  customer_id uuid PRIMARY KEY REFERENCES public.customers(id) ON DELETE CASCADE,
  goal_id uuid REFERENCES public.nutrition_goals(id) ON DELETE SET NULL,
  dietary_preference_id uuid REFERENCES public.dietary_preferences(id) ON DELETE SET NULL,
  spice_level text CHECK (spice_level IN ('mild', 'medium', 'spicy')),
  age int CHECK (age IS NULL OR (age >= 13 AND age <= 120)),
  height_cm int CHECK (height_cm IS NULL OR (height_cm >= 80 AND height_cm <= 250)),
  weight_kg numeric(5,2) CHECK (weight_kg IS NULL OR (weight_kg >= 25 AND weight_kg <= 300)),
  activity_level text,
  disclaimer_accepted_at timestamptz,
  updated_at timestamptz NOT NULL DEFAULT now()
);

CREATE TABLE public.customer_preferences (
  customer_id uuid PRIMARY KEY REFERENCES public.customers(id) ON DELETE CASCADE,
  preferred_cuisines text[] NOT NULL DEFAULT ARRAY[]::text[],
  preferred_ingredients uuid[] NOT NULL DEFAULT ARRAY[]::uuid[],
  disliked_ingredients uuid[] NOT NULL DEFAULT ARRAY[]::uuid[],
  updated_at timestamptz NOT NULL DEFAULT now()
);

CREATE TABLE public.customer_allergens (
  customer_id uuid NOT NULL REFERENCES public.customers(id) ON DELETE CASCADE,
  allergen_id uuid NOT NULL REFERENCES public.allergens(id) ON DELETE RESTRICT,
  created_at timestamptz NOT NULL DEFAULT now(),
  PRIMARY KEY (customer_id, allergen_id)
);

CREATE TABLE public.customer_ingredient_restrictions (
  customer_id uuid NOT NULL REFERENCES public.customers(id) ON DELETE CASCADE,
  ingredient_id uuid NOT NULL REFERENCES public.ingredients(id) ON DELETE RESTRICT,
  restriction_type text NOT NULL CHECK (restriction_type IN ('hard_restriction', 'dislike')),
  created_at timestamptz NOT NULL DEFAULT now(),
  PRIMARY KEY (customer_id, ingredient_id)
);

-- 3. Meal Catalogue & Nutrition
CREATE TABLE public.meal_categories (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  slug text NOT NULL UNIQUE,
  name text NOT NULL,
  sort_order int NOT NULL DEFAULT 0,
  is_active boolean NOT NULL DEFAULT true
);

CREATE TABLE public.cuisines (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  slug text NOT NULL UNIQUE,
  name text NOT NULL,
  is_active boolean NOT NULL DEFAULT true
);

CREATE TABLE public.meals (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  code text NOT NULL UNIQUE,
  name text NOT NULL,
  description text NOT NULL,
  category_id uuid NOT NULL REFERENCES public.meal_categories(id) ON DELETE RESTRICT,
  cuisine_id uuid NOT NULL REFERENCES public.cuisines(id) ON DELETE RESTRICT,
  dietary_preference_id uuid NOT NULL REFERENCES public.dietary_preferences(id) ON DELETE RESTRICT,
  spice_level text NOT NULL DEFAULT 'medium' CHECK (spice_level IN ('mild', 'medium', 'spicy')),
  portion_info text,
  prep_notes text,
  prep_lead_minutes int NOT NULL DEFAULT 120 CHECK (prep_lead_minutes >= 0),
  image_urls text[] NOT NULL DEFAULT ARRAY[]::text[],
  status text NOT NULL DEFAULT 'draft' CHECK (status IN ('draft', 'active', 'archived')),
  base_surcharge_paise int NOT NULL DEFAULT 0 CHECK (base_surcharge_paise >= 0),
  created_at timestamptz NOT NULL DEFAULT now(),
  updated_at timestamptz NOT NULL DEFAULT now()
);

CREATE INDEX idx_meals_status ON public.meals (status);

CREATE TABLE public.meal_nutrition (
  meal_id uuid PRIMARY KEY REFERENCES public.meals(id) ON DELETE CASCADE,
  calories_kcal int NOT NULL CHECK (calories_kcal >= 0),
  protein_g numeric(6,2) NOT NULL CHECK (protein_g >= 0),
  carbs_g numeric(6,2) NOT NULL CHECK (carbs_g >= 0),
  fat_g numeric(6,2) NOT NULL CHECK (fat_g >= 0),
  fiber_g numeric(6,2) NOT NULL DEFAULT 0 CHECK (fiber_g >= 0),
  provenance_note text,
  updated_at timestamptz NOT NULL DEFAULT now()
);

CREATE TABLE public.meal_ingredients (
  meal_id uuid NOT NULL REFERENCES public.meals(id) ON DELETE CASCADE,
  ingredient_id uuid NOT NULL REFERENCES public.ingredients(id) ON DELETE RESTRICT,
  quantity_note text,
  is_optional boolean NOT NULL DEFAULT false,
  PRIMARY KEY (meal_id, ingredient_id)
);

CREATE TABLE public.meal_allergens (
  meal_id uuid NOT NULL REFERENCES public.meals(id) ON DELETE CASCADE,
  allergen_id uuid NOT NULL REFERENCES public.allergens(id) ON DELETE RESTRICT,
  PRIMARY KEY (meal_id, allergen_id)
);

CREATE TABLE public.meal_tags (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  slug text NOT NULL UNIQUE,
  name text NOT NULL
);

CREATE TABLE public.meal_tag_map (
  meal_id uuid NOT NULL REFERENCES public.meals(id) ON DELETE CASCADE,
  tag_id uuid NOT NULL REFERENCES public.meal_tags(id) ON DELETE CASCADE,
  PRIMARY KEY (meal_id, tag_id)
);

CREATE TABLE public.meal_availability (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  meal_id uuid NOT NULL REFERENCES public.meals(id) ON DELETE CASCADE,
  outlet_id uuid NOT NULL REFERENCES public.outlets(id) ON DELETE CASCADE,
  service_date date,
  daily_stock_limit int CHECK (daily_stock_limit IS NULL OR daily_stock_limit >= 0),
  is_available boolean NOT NULL DEFAULT true,
  UNIQUE (meal_id, outlet_id, service_date)
);

CREATE TABLE public.menu_schedules (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  outlet_id uuid NOT NULL REFERENCES public.outlets(id) ON DELETE CASCADE,
  service_date date NOT NULL,
  meal_slot text NOT NULL CHECK (meal_slot IN ('breakfast', 'lunch', 'dinner', 'snack')),
  meal_id uuid NOT NULL REFERENCES public.meals(id) ON DELETE CASCADE,
  is_published boolean NOT NULL DEFAULT true,
  UNIQUE (outlet_id, service_date, meal_slot, meal_id)
);

CREATE TABLE public.goal_meal_mappings (
  goal_id uuid NOT NULL REFERENCES public.nutrition_goals(id) ON DELETE CASCADE,
  meal_id uuid NOT NULL REFERENCES public.meals(id) ON DELETE CASCADE,
  priority_score int NOT NULL DEFAULT 0,
  nutrition_fit_note text,
  PRIMARY KEY (goal_id, meal_id)
);

CREATE TABLE public.meal_compatibilities (
  meal_id uuid NOT NULL REFERENCES public.meals(id) ON DELETE CASCADE,
  alternative_meal_id uuid NOT NULL REFERENCES public.meals(id) ON DELETE CASCADE,
  priority int NOT NULL DEFAULT 0,
  PRIMARY KEY (meal_id, alternative_meal_id),
  CHECK (meal_id <> alternative_meal_id)
);
