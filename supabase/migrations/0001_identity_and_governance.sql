-- Phase 2 Migration 0001: Identity, Outlets, Roles, Permissions & Governance

CREATE EXTENSION IF NOT EXISTS pgcrypto;

-- 1. Outlets, Service Zones & Dispatch Schedules
CREATE TABLE public.outlets (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  code text NOT NULL UNIQUE,
  name text NOT NULL,
  address text NOT NULL,
  city text NOT NULL,
  state text NOT NULL,
  pin_code text NOT NULL,
  phone text NOT NULL,
  is_active boolean NOT NULL DEFAULT true,
  created_at timestamptz NOT NULL DEFAULT now()
);

CREATE TABLE public.service_zones (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  outlet_id uuid NOT NULL REFERENCES public.outlets(id) ON DELETE RESTRICT,
  pin_code text NOT NULL,
  locality text NOT NULL,
  is_serviceable boolean NOT NULL DEFAULT true,
  available_weekdays int[] NOT NULL DEFAULT ARRAY[1,2,3,4,5,6],
  created_at timestamptz NOT NULL DEFAULT now(),
  UNIQUE (outlet_id, pin_code)
);

CREATE INDEX idx_service_zones_pin ON public.service_zones (pin_code) WHERE is_serviceable = true;

CREATE TABLE public.dispatch_schedules (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  outlet_id uuid NOT NULL REFERENCES public.outlets(id) ON DELETE RESTRICT,
  meal_slot text NOT NULL CHECK (meal_slot IN ('breakfast', 'lunch', 'dinner', 'snack')),
  dispatch_time_local time NOT NULL,
  is_active boolean NOT NULL DEFAULT true,
  created_at timestamptz NOT NULL DEFAULT now(),
  UNIQUE (outlet_id, meal_slot)
);

-- 2. Roles & Permissions (server-controlled, never user-editable metadata)
CREATE TABLE public.roles (
  code text PRIMARY KEY CHECK (
    code IN (
      'customer',
      'support',
      'operations',
      'kitchen',
      'finance',
      'dispatch',
      'business_admin',
      'super_admin'
    )
  ),
  name text NOT NULL,
  description text NOT NULL
);

CREATE TABLE public.permissions (
  code text PRIMARY KEY,
  description text NOT NULL
);

CREATE TABLE public.role_permissions (
  role_code text NOT NULL REFERENCES public.roles(code) ON DELETE CASCADE,
  permission_code text NOT NULL REFERENCES public.permissions(code) ON DELETE CASCADE,
  PRIMARY KEY (role_code, permission_code)
);

-- 3. Customers & Addresses
CREATE TABLE public.customers (
  id uuid PRIMARY KEY REFERENCES auth.users(id) ON DELETE CASCADE,
  full_name text NOT NULL,
  email text,
  phone text,
  status text NOT NULL DEFAULT 'active' CHECK (status IN ('active', 'suspended')),
  created_at timestamptz NOT NULL DEFAULT now(),
  updated_at timestamptz NOT NULL DEFAULT now()
);

CREATE TABLE public.addresses (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  customer_id uuid NOT NULL REFERENCES public.customers(id) ON DELETE CASCADE,
  label text NOT NULL DEFAULT 'Home',
  recipient_name text NOT NULL,
  phone text NOT NULL,
  line1 text NOT NULL,
  line2 text,
  locality text NOT NULL,
  city text NOT NULL,
  state text NOT NULL,
  pin_code text NOT NULL,
  landmark text,
  instructions text,
  is_default boolean NOT NULL DEFAULT false,
  deleted_at timestamptz,
  created_at timestamptz NOT NULL DEFAULT now()
);

CREATE INDEX idx_addresses_customer ON public.addresses (customer_id) WHERE deleted_at IS NULL;

-- 4. Staff Users & Outlet Assignments
CREATE TABLE public.staff_users (
  id uuid PRIMARY KEY REFERENCES auth.users(id) ON DELETE CASCADE,
  full_name text NOT NULL,
  email text NOT NULL UNIQUE,
  is_active boolean NOT NULL DEFAULT true,
  created_at timestamptz NOT NULL DEFAULT now()
);

CREATE TABLE public.staff_outlet_assignments (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  staff_user_id uuid NOT NULL REFERENCES public.staff_users(id) ON DELETE CASCADE,
  role_code text NOT NULL REFERENCES public.roles(code) ON DELETE RESTRICT,
  outlet_id uuid REFERENCES public.outlets(id) ON DELETE RESTRICT,
  assigned_by uuid REFERENCES auth.users(id),
  created_at timestamptz NOT NULL DEFAULT now(),
  UNIQUE (staff_user_id, role_code, outlet_id)
);

CREATE INDEX idx_staff_assignments_user ON public.staff_outlet_assignments (staff_user_id);

-- 5. Governance, Settings, Webhooks & Immutable Audit Log
CREATE TABLE public.business_settings (
  key text PRIMARY KEY,
  value jsonb NOT NULL,
  is_demo boolean NOT NULL DEFAULT false,
  description text,
  updated_by uuid REFERENCES auth.users(id),
  updated_at timestamptz NOT NULL DEFAULT now()
);

CREATE TABLE public.integration_credentials (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  provider text NOT NULL UNIQUE,
  environment text NOT NULL CHECK (environment IN ('mock', 'sandbox', 'production')),
  status text NOT NULL DEFAULT 'inactive' CHECK (status IN ('inactive', 'active')),
  updated_at timestamptz NOT NULL DEFAULT now()
);

CREATE TABLE public.webhook_events (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  provider text NOT NULL,
  provider_event_id text NOT NULL,
  signature_valid boolean NOT NULL,
  payload jsonb NOT NULL,
  processed_at timestamptz NOT NULL DEFAULT now(),
  UNIQUE (provider, provider_event_id)
);

CREATE TABLE public.audit_logs (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  actor_id uuid REFERENCES auth.users(id),
  actor_role text NOT NULL,
  action text NOT NULL,
  entity_type text NOT NULL,
  entity_id text NOT NULL,
  reason text,
  before_state jsonb,
  after_state jsonb,
  correlation_id text,
  created_at timestamptz NOT NULL DEFAULT now()
);

CREATE INDEX idx_audit_logs_entity ON public.audit_logs (entity_type, entity_id, created_at DESC);
CREATE INDEX idx_audit_logs_actor ON public.audit_logs (actor_id, created_at DESC);
