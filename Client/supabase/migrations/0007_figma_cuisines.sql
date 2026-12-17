-- Align active cuisines with Figma Signup / 04 Customize Plan (1696:154837)

UPDATE public.cuisines
SET name = 'North Indian', is_active = true
WHERE slug = 'indian';

UPDATE public.cuisines
SET is_active = false
WHERE slug = 'asian';

INSERT INTO public.cuisines (slug, name, is_active) VALUES
  ('indian', 'North Indian', true),
  ('mexican', 'Mexican', true),
  ('thai', 'Thai', true),
  ('italian', 'Italian', true),
  ('continental', 'Continental', true),
  ('mediterranean', 'Mediterranean', true)
ON CONFLICT (slug) DO UPDATE
SET name = EXCLUDED.name,
    is_active = EXCLUDED.is_active;
