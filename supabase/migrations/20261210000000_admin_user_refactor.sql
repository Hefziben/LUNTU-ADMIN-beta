-- Admin-User Refactor Migration
-- Aligns LUNTU-ADMIN-beta with live LUNTU-Fork-2.0.0 schema, adds app_settings,
-- creates admin-media storage bucket, and enables admin CRUD policies.

-- 1. Persisted platform & app settings managed from Configuracion
CREATE TABLE IF NOT EXISTS public.app_settings (
  id TEXT PRIMARY KEY DEFAULT 'default',
  platform_name TEXT NOT NULL DEFAULT 'LUNTU',
  platform_tagline TEXT NOT NULL DEFAULT 'Plataforma Deportiva Juvenil',
  support_email TEXT NOT NULL DEFAULT 'soporte@luntu.com',
  support_whatsapp TEXT NOT NULL DEFAULT '+1 (829) 555-0101',
  promax_whatsapp TEXT NOT NULL DEFAULT '+507 6512-1737',
  pricing JSONB NOT NULL DEFAULT '{
    "padres": 10,
    "entrenador": 25,
    "club": 60,
    "colegio": 80,
    "promax_usd": 15,
    "promax_trial_days": 30
  }'::jsonb,
  promax_limits JSONB NOT NULL DEFAULT '{
    "basico_max_atletas": 15,
    "basico_max_sesiones_mes": 60,
    "basico_metricas_visibles": 4,
    "basico_fortalezas_max": 1
  }'::jsonb,
  igdd_weights JSONB NOT NULL DEFAULT '{
    "tecnica": 0.20,
    "tactica": 0.35,
    "fisica": 0.25,
    "mental": 0.15,
    "progreso": 0.05
  }'::jsonb,
  enabled_roles JSONB NOT NULL DEFAULT '{
    "Usuario": true,
    "Padres": true,
    "Atleta": true,
    "Entrenador": true,
    "Club": false,
    "Colegio": false
  }'::jsonb,
  notifications_config JSONB NOT NULL DEFAULT '{
    "email_new_requests": true,
    "email_subscriptions": true,
    "push_events": true,
    "maintenance_mode": false
  }'::jsonb,
  admin_profile JSONB NOT NULL DEFAULT '{
    "name": "Administrador LUNTU",
    "email": "admin@luntu.com",
    "role": "Super Admin",
    "avatar_url": ""
  }'::jsonb,
  updated_at TIMESTAMPTZ NOT NULL DEFAULT now()
);

ALTER TABLE public.app_settings DISABLE ROW LEVEL SECURITY;

INSERT INTO public.app_settings (id)
VALUES ('default')
ON CONFLICT (id) DO NOTHING;

-- 2. Add missing columns to existing tables so admin & user app schemas align
ALTER TABLE public.publicidad_campanas
  ADD COLUMN IF NOT EXISTS tag TEXT DEFAULT 'Destacado',
  ADD COLUMN IF NOT EXISTS button_text TEXT DEFAULT 'Ver más',
  ADD COLUMN IF NOT EXISTS color_gradient TEXT DEFAULT 'from-indigo-600 to-purple-600';

ALTER TABLE public.clubs
  ADD COLUMN IF NOT EXISTS created_at TIMESTAMPTZ DEFAULT now();

ALTER TABLE public.athletes
  ADD COLUMN IF NOT EXISTS created_at TIMESTAMPTZ DEFAULT now();

ALTER TABLE public.coaches
  ADD COLUMN IF NOT EXISTS created_at TIMESTAMPTZ DEFAULT now();

-- 3. Create public admin-media storage bucket for banners, news, guides, interviews, clubs
INSERT INTO storage.buckets (id, name, public, file_size_limit)
VALUES ('admin-media', 'admin-media', true, 10485760)
ON CONFLICT (id) DO UPDATE SET public = true, file_size_limit = 10485760;

DO $$
BEGIN
  IF NOT EXISTS (
    SELECT 1 FROM pg_policies
    WHERE schemaname = 'storage' AND tablename = 'objects' AND policyname = 'admin_media_public_read'
  ) THEN
    CREATE POLICY admin_media_public_read ON storage.objects
      FOR SELECT TO public USING (bucket_id = 'admin-media');
  END IF;

  IF NOT EXISTS (
    SELECT 1 FROM pg_policies
    WHERE schemaname = 'storage' AND tablename = 'objects' AND policyname = 'admin_media_public_insert'
  ) THEN
    CREATE POLICY admin_media_public_insert ON storage.objects
      FOR INSERT TO public WITH CHECK (bucket_id = 'admin-media');
  END IF;

  IF NOT EXISTS (
    SELECT 1 FROM pg_policies
    WHERE schemaname = 'storage' AND tablename = 'objects' AND policyname = 'admin_media_public_update'
  ) THEN
    CREATE POLICY admin_media_public_update ON storage.objects
      FOR UPDATE TO public USING (bucket_id = 'admin-media') WITH CHECK (bucket_id = 'admin-media');
  END IF;

  IF NOT EXISTS (
    SELECT 1 FROM pg_policies
    WHERE schemaname = 'storage' AND tablename = 'objects' AND policyname = 'admin_media_public_delete'
  ) THEN
    CREATE POLICY admin_media_public_delete ON storage.objects
      FOR DELETE TO public USING (bucket_id = 'admin-media');
  END IF;
END $$;

-- 4. Grant anon full CRUD on RLS-enabled tables used by the admin panel
-- (Preserves existing authenticated user-app RLS policies untouched)
DO $$
DECLARE
  tbl TEXT;
  tables TEXT[] := ARRAY[
    'athletes',
    'disciplines',
    'coach_events',
    'coach_tasks',
    'task_assignments',
    'coach_motivation',
    'motivation_assignments',
    'parent_athlete_relations',
    'training_requests',
    'faqs',
    'athlete_sports_history',
    'luntu_genius_chat_logs',
    'user_follows',
    'video_supports'
  ];
BEGIN
  FOREACH tbl IN ARRAY tables LOOP
    IF NOT EXISTS (
      SELECT 1 FROM pg_policies
      WHERE schemaname = 'public' AND tablename = tbl AND policyname = 'admin_anon_full_access'
    ) THEN
      EXECUTE format(
        'CREATE POLICY admin_anon_full_access ON public.%I FOR ALL TO anon USING (true) WITH CHECK (true);',
        tbl
      );
    END IF;
  END LOOP;
END $$;
