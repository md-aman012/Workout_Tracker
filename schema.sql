-- Workout Tracker Database Schema for Supabase

-- 1. Create plan_exercises table
CREATE TABLE IF NOT EXISTS public.plan_exercises (
  id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  user_id UUID NOT NULL REFERENCES auth.users(id) ON DELETE CASCADE,
  day_of_week SMALLINT NOT NULL CHECK (day_of_week BETWEEN 0 AND 6),
  name TEXT NOT NULL,
  category TEXT,
  target_sets INT NOT NULL DEFAULT 3,
  target_reps TEXT NOT NULL DEFAULT '8',
  target_weight NUMERIC NOT NULL DEFAULT 0,
  unit TEXT NOT NULL DEFAULT 'kg',
  notes TEXT,
  rest_seconds INT DEFAULT 90,
  sort_order INT NOT NULL DEFAULT 0,
  created_at TIMESTAMPTZ NOT NULL DEFAULT now()
);

-- 2. Create day_labels table
CREATE TABLE IF NOT EXISTS public.day_labels (
  id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  user_id UUID NOT NULL REFERENCES auth.users(id) ON DELETE CASCADE,
  day_of_week SMALLINT NOT NULL CHECK (day_of_week BETWEEN 0 AND 6),
  label TEXT NOT NULL,
  created_at TIMESTAMPTZ NOT NULL DEFAULT now(),
  CONSTRAINT day_labels_user_day_unique UNIQUE (user_id, day_of_week)
);

-- 3. Create workout_sessions table
CREATE TABLE IF NOT EXISTS public.workout_sessions (
  id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  user_id UUID NOT NULL REFERENCES auth.users(id) ON DELETE CASCADE,
  session_date TEXT NOT NULL,
  day_of_week SMALLINT NOT NULL CHECK (day_of_week BETWEEN 0 AND 6),
  status TEXT NOT NULL DEFAULT 'in_progress' CHECK (status IN ('in_progress', 'completed')),
  created_at TIMESTAMPTZ NOT NULL DEFAULT now()
);

-- 4. Create logged_exercises table
CREATE TABLE IF NOT EXISTS public.logged_exercises (
  id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  session_id UUID NOT NULL REFERENCES public.workout_sessions(id) ON DELETE CASCADE,
  plan_exercise_id UUID REFERENCES public.plan_exercises(id) ON DELETE SET NULL,
  exercise_name TEXT NOT NULL,
  category TEXT,
  completed BOOLEAN NOT NULL DEFAULT false,
  sort_order INT NOT NULL DEFAULT 0
);

-- 5. Create logged_sets table
CREATE TABLE IF NOT EXISTS public.logged_sets (
  id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  logged_exercise_id UUID NOT NULL REFERENCES public.logged_exercises(id) ON DELETE CASCADE,
  set_number INT NOT NULL,
  reps INT,
  weight NUMERIC,
  unit TEXT NOT NULL DEFAULT 'kg',
  completed BOOLEAN NOT NULL DEFAULT false,
  created_at TIMESTAMPTZ NOT NULL DEFAULT now()
);

-- 6. Create user_settings table
CREATE TABLE IF NOT EXISTS public.user_settings (
  id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  user_id UUID NOT NULL UNIQUE REFERENCES auth.users(id) ON DELETE CASCADE,
  default_unit TEXT NOT NULL DEFAULT 'kg',
  created_at TIMESTAMPTZ NOT NULL DEFAULT now()
);

-- Enable Row Level Security (RLS) on all tables
ALTER TABLE public.plan_exercises ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.day_labels ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.workout_sessions ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.logged_exercises ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.logged_sets ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.user_settings ENABLE ROW LEVEL SECURITY;

-- RLS Policies for plan_exercises
DROP POLICY IF EXISTS "Users can manage their own plan exercises" ON public.plan_exercises;
CREATE POLICY "Users can manage their own plan exercises" ON public.plan_exercises
  FOR ALL USING (auth.uid() = user_id) WITH CHECK (auth.uid() = user_id);

-- RLS Policies for day_labels
DROP POLICY IF EXISTS "Users can manage their own day labels" ON public.day_labels;
CREATE POLICY "Users can manage their own day labels" ON public.day_labels
  FOR ALL USING (auth.uid() = user_id) WITH CHECK (auth.uid() = user_id);

-- RLS Policies for workout_sessions
DROP POLICY IF EXISTS "Users can manage their own workout sessions" ON public.workout_sessions;
CREATE POLICY "Users can manage their own workout sessions" ON public.workout_sessions
  FOR ALL USING (auth.uid() = user_id) WITH CHECK (auth.uid() = user_id);

-- RLS Policies for user_settings
DROP POLICY IF EXISTS "Users can manage their own user settings" ON public.user_settings;
CREATE POLICY "Users can manage their own user settings" ON public.user_settings
  FOR ALL USING (auth.uid() = user_id) WITH CHECK (auth.uid() = user_id);

-- RLS Policies for logged_exercises
DROP POLICY IF EXISTS "Users can manage logged exercises in their sessions" ON public.logged_exercises;
CREATE POLICY "Users can manage logged exercises in their sessions" ON public.logged_exercises
  FOR ALL USING (
    EXISTS (
      SELECT 1 FROM public.workout_sessions
      WHERE workout_sessions.id = logged_exercises.session_id
      AND workout_sessions.user_id = auth.uid()
    )
  )
  WITH CHECK (
    EXISTS (
      SELECT 1 FROM public.workout_sessions
      WHERE workout_sessions.id = logged_exercises.session_id
      AND workout_sessions.user_id = auth.uid()
    )
  );

-- RLS Policies for logged_sets
DROP POLICY IF EXISTS "Users can manage logged sets in their sessions" ON public.logged_sets;
CREATE POLICY "Users can manage logged sets in their sessions" ON public.logged_sets
  FOR ALL USING (
    EXISTS (
      SELECT 1 FROM public.logged_exercises
      JOIN public.workout_sessions ON workout_sessions.id = logged_exercises.session_id
      WHERE logged_exercises.id = logged_sets.logged_exercise_id
      AND workout_sessions.user_id = auth.uid()
    )
  )
  WITH CHECK (
    EXISTS (
      SELECT 1 FROM public.logged_exercises
      JOIN public.workout_sessions ON workout_sessions.id = logged_exercises.session_id
      WHERE logged_exercises.id = logged_sets.logged_exercise_id
      AND workout_sessions.user_id = auth.uid()
    )
  );

-- Reload Schema Cache
NOTIFY pgrst, 'reload schema';
