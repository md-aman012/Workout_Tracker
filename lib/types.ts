// Database types matching the Supabase schema

export type Unit = 'kg' | 'lb'

export type DayOfWeek = 0 | 1 | 2 | 3 | 4 | 5 | 6

export const DAY_NAMES = ['Monday', 'Tuesday', 'Wednesday', 'Thursday', 'Friday', 'Saturday', 'Sunday'] as const
export const DAY_ABBR = ['Mon', 'Tue', 'Wed', 'Thu', 'Fri', 'Sat', 'Sun'] as const

export const CATEGORIES = [
  'Chest', 'Back', 'Shoulders', 'Arms', 'Legs', 'Core', 'Cardio', 'Full Body', 'Other'
] as const

export type Category = typeof CATEGORIES[number]

export interface UserSettings {
  id: string
  user_id: string
  default_unit: Unit
  created_at: string
}

export interface DayLabel {
  id: string
  user_id: string
  day_of_week: DayOfWeek
  label: string
}

export interface PlanExercise {
  id: string
  user_id: string
  day_of_week: DayOfWeek
  name: string
  category: Category | null
  target_sets: number
  target_reps: string
  target_weight: number
  unit: Unit
  notes: string | null
  rest_seconds: number | null
  sort_order: number
  created_at: string
}

export interface WorkoutSession {
  id: string
  user_id: string
  session_date: string
  day_of_week: DayOfWeek
  status: 'in_progress' | 'completed'
  created_at: string
}

export interface LoggedExercise {
  id: string
  session_id: string
  plan_exercise_id: string | null
  exercise_name: string
  category: string | null
  completed: boolean
  sort_order: number
  logged_sets?: LoggedSet[]
}

export interface LoggedSet {
  id: string
  logged_exercise_id: string
  set_number: number
  reps: number | null
  weight: number | null
  unit: Unit
  completed: boolean
  created_at: string
}

// Compound types for UI
export interface SessionWithExercises extends WorkoutSession {
  logged_exercises: (LoggedExercise & { logged_sets: LoggedSet[] })[]
}

export interface ExerciseHistory {
  session_date: string
  sets: LoggedSet[]
  total_volume: number
  max_weight: number
}
