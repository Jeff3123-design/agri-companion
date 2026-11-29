-- Multi-crop tracking and admin analytics foundation
ALTER TABLE public.profiles
  ADD COLUMN IF NOT EXISTS role TEXT NOT NULL DEFAULT 'farmer' CHECK (role IN ('farmer', 'admin')),
  ADD COLUMN IF NOT EXISTS last_active_at TIMESTAMPTZ;

ALTER TABLE public.farming_sessions
  ADD COLUMN IF NOT EXISTS crop_type TEXT NOT NULL DEFAULT 'maize',
  ADD COLUMN IF NOT EXISTS variety_type TEXT,
  ADD COLUMN IF NOT EXISTS gdu_anchor_date DATE,
  ADD COLUMN IF NOT EXISTS manual_stage_override BOOLEAN NOT NULL DEFAULT false;

ALTER TABLE public.crop_photos
  ADD COLUMN IF NOT EXISTS recorded_stage TEXT,
  ADD COLUMN IF NOT EXISTS recorded_gdu DECIMAL(10, 2),
  ADD COLUMN IF NOT EXISTS milestone_stage TEXT,
  ADD COLUMN IF NOT EXISTS milestone_confidence DECIMAL(5, 4),
  ADD COLUMN IF NOT EXISTS photo_type TEXT DEFAULT 'growth';

CREATE TABLE IF NOT EXISTS public.page_visits (
  id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  user_id UUID REFERENCES auth.users(id) ON DELETE SET NULL,
  session_key TEXT,
  path TEXT NOT NULL,
  user_agent TEXT,
  device_type TEXT,
  location_region TEXT,
  created_at TIMESTAMPTZ NOT NULL DEFAULT now()
);

ALTER TABLE public.page_visits ENABLE ROW LEVEL SECURITY;

CREATE POLICY "Users can insert their own page visits"
  ON public.page_visits FOR INSERT
  WITH CHECK (auth.uid() = user_id OR user_id IS NULL);

CREATE OR REPLACE FUNCTION public.is_admin()
RETURNS BOOLEAN
LANGUAGE sql
SECURITY DEFINER
STABLE
SET search_path = public
AS $$
  SELECT EXISTS (
    SELECT 1 FROM public.profiles
    WHERE id = auth.uid() AND role = 'admin'
  );
$$;

CREATE POLICY "Admins can view all profiles"
  ON public.profiles FOR SELECT USING (public.is_admin() OR auth.uid() = id);

CREATE POLICY "Admins can view all farming sessions"
  ON public.farming_sessions FOR SELECT USING (public.is_admin() OR auth.uid() = user_id);

CREATE POLICY "Admins can view all crop photos"
  ON public.crop_photos FOR SELECT USING (public.is_admin() OR auth.uid() = user_id);

CREATE POLICY "Admins can view all page visits"
  ON public.page_visits FOR SELECT USING (public.is_admin());

CREATE POLICY "Admins can view all GDU records"
  ON public.daily_gdu FOR SELECT USING (public.is_admin() OR auth.uid() = user_id);

CREATE POLICY "Admins can view all task completions"
  ON public.task_completions FOR SELECT USING (public.is_admin() OR auth.uid() = user_id);

CREATE INDEX IF NOT EXISTS farming_sessions_crop_type_idx ON public.farming_sessions(crop_type);
CREATE INDEX IF NOT EXISTS farming_sessions_current_stage_idx ON public.farming_sessions(current_stage);
CREATE INDEX IF NOT EXISTS crop_photos_session_idx ON public.crop_photos(session_id);
CREATE INDEX IF NOT EXISTS crop_photos_milestone_idx ON public.crop_photos(milestone_stage);
CREATE INDEX IF NOT EXISTS page_visits_created_at_idx ON public.page_visits(created_at);
CREATE INDEX IF NOT EXISTS page_visits_user_idx ON public.page_visits(user_id);
