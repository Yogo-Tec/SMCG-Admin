-- ==============================================================================
-- Migration: 001_lean_supabase_init.sql
-- Project: Sri Mahavishnu Colour Graphicz
-- Architecture: Google Sheets (Business Store) + Lean Supabase (Auth/Temp Bills) + Drive
-- Target: Minimal footprint (< 5MB) for Free-Tier Supabase Database
-- ==============================================================================

-- 1. Enable UUID Extension
CREATE EXTENSION IF NOT EXISTS "uuid-ossp";

-- 2. Admin Profiles Table (Auth & RBAC)
CREATE TABLE IF NOT EXISTS public.admin_profiles (
  id UUID PRIMARY KEY DEFAULT uuid_generate_v4(),
  auth_user_id UUID UNIQUE NOT NULL REFERENCES auth.users(id) ON DELETE CASCADE,
  name TEXT NOT NULL,
  email TEXT NOT NULL UNIQUE,
  phone TEXT,
  role TEXT NOT NULL DEFAULT 'staff' CHECK (role IN ('super_admin', 'store_manager', 'sales_staff', 'billing_operator')),
  status TEXT NOT NULL DEFAULT 'active' CHECK (status IN ('active', 'suspended', 'inactive')),
  created_at TIMESTAMPTZ NOT NULL DEFAULT NOW(),
  updated_at TIMESTAMPTZ NOT NULL DEFAULT NOW()
);

-- Index on auth_user_id for fast session resolution
CREATE INDEX IF NOT EXISTS idx_admin_profiles_auth ON public.admin_profiles(auth_user_id);

-- 3. Bill Jobs Table (Queue for PDF Generation & Drive Sync)
CREATE TABLE IF NOT EXISTS public.bill_jobs (
  id UUID PRIMARY KEY DEFAULT uuid_generate_v4(),
  bill_number TEXT NOT NULL,
  order_number TEXT NOT NULL,
  customer_name TEXT NOT NULL,
  customer_mobile TEXT NOT NULL,
  grand_total NUMERIC(12, 2) NOT NULL,
  bill_payload JSONB NOT NULL,
  status TEXT NOT NULL DEFAULT 'queued' CHECK (status IN ('queued', 'processing', 'completed', 'failed')),
  error_message TEXT,
  created_at TIMESTAMPTZ NOT NULL DEFAULT NOW(),
  completed_at TIMESTAMPTZ
);

CREATE INDEX IF NOT EXISTS idx_bill_jobs_status ON public.bill_jobs(status);
CREATE INDEX IF NOT EXISTS idx_bill_jobs_bill_number ON public.bill_jobs(bill_number);

-- 4. Bill Files Table (Tracks Temporary Supabase PDF Storage and 7-Day Expiration)
CREATE TABLE IF NOT EXISTS public.bill_files (
  id UUID PRIMARY KEY DEFAULT uuid_generate_v4(),
  bill_number TEXT NOT NULL UNIQUE,
  order_number TEXT NOT NULL,
  storage_bucket TEXT NOT NULL DEFAULT 'bills',
  temporary_storage_path TEXT NOT NULL,
  drive_file_id TEXT,
  drive_web_link TEXT,
  drive_sync_status TEXT NOT NULL DEFAULT 'pending' CHECK (drive_sync_status IN ('pending', 'synced', 'failed')),
  created_at TIMESTAMPTZ NOT NULL DEFAULT NOW(),
  expires_at TIMESTAMPTZ NOT NULL DEFAULT (NOW() + INTERVAL '7 days'),
  purged_from_supabase BOOLEAN NOT NULL DEFAULT FALSE,
  purged_at TIMESTAMPTZ
);

CREATE INDEX IF NOT EXISTS idx_bill_files_expires_at ON public.bill_files(expires_at) WHERE purged_from_supabase = FALSE;
CREATE INDEX IF NOT EXISTS idx_bill_files_order_number ON public.bill_files(order_number);

-- 5. System Settings Table (Application & Sheet Flags)
CREATE TABLE IF NOT EXISTS public.system_settings (
  key TEXT PRIMARY KEY,
  value JSONB NOT NULL,
  description TEXT,
  updated_at TIMESTAMPTZ NOT NULL DEFAULT NOW(),
  updated_by UUID REFERENCES public.admin_profiles(id)
);

-- Initial default settings
INSERT INTO public.system_settings (key, value, description)
VALUES 
  ('google_sheets_config', '{"sync_enabled": true, "cache_ttl_seconds": 60}'::jsonb, 'Google Sheets Bridge configuration'),
  ('bill_cleanup_config', '{"retention_days": 7, "auto_purge_enabled": true}'::jsonb, 'Temporary PDF retention policy')
ON CONFLICT (key) DO NOTHING;

-- ==============================================================================
-- ROW LEVEL SECURITY (RLS) POLICIES
-- ==============================================================================

ALTER TABLE public.admin_profiles ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.bill_jobs ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.bill_files ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.system_settings ENABLE ROW LEVEL SECURITY;

-- Helper function: Is Authenticated Admin
CREATE OR REPLACE FUNCTION public.is_admin()
RETURNS BOOLEAN AS $$
BEGIN
  RETURN EXISTS (
    SELECT 1 FROM public.admin_profiles
    WHERE auth_user_id = auth.uid()
      AND status = 'active'
  );
END;
$$ LANGUAGE plpgsql SECURITY DEFINER;

-- 1. admin_profiles Policies
CREATE POLICY "Admins can view their own profile"
  ON public.admin_profiles
  FOR SELECT
  TO authenticated
  USING (auth_user_id = auth.uid() OR public.is_admin());

CREATE POLICY "Super admins can manage all profiles"
  ON public.admin_profiles
  FOR ALL
  TO authenticated
  USING (
    EXISTS (
      SELECT 1 FROM public.admin_profiles
      WHERE auth_user_id = auth.uid() AND role = 'super_admin' AND status = 'active'
    )
  );

-- 2. bill_jobs Policies
CREATE POLICY "Authenticated staff can view and insert bill jobs"
  ON public.bill_jobs
  FOR ALL
  TO authenticated
  USING (public.is_admin());

-- 3. bill_files Policies
CREATE POLICY "Authenticated staff can view bill files"
  ON public.bill_files
  FOR SELECT
  TO authenticated
  USING (public.is_admin());

-- 4. system_settings Policies
CREATE POLICY "Authenticated staff can view settings"
  ON public.system_settings
  FOR SELECT
  TO authenticated
  USING (public.is_admin());
