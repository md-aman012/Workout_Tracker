'use client'

import { useEffect, useState, useCallback } from 'react'
import { useSearchParams } from 'next/navigation'
import { Plus, Trophy, Flame, Dumbbell } from 'lucide-react'
import confetti from 'canvas-confetti'
import { createClient } from '@/lib/supabase/client'
import type { PlanExercise, WorkoutSession, LoggedExercise, LoggedSet, DayOfWeek } from '@/lib/types'
import { getTodayDayOfWeek, getDayName, getTodayDateStr, formatDate } from '@/lib/utils'
import DaySwitcher from '@/components/DaySwitcher'
import ExerciseCard from '@/components/ExerciseCard'
import AddExerciseModal from '@/components/AddExerciseModal'
import { toast } from 'sonner'

interface PreviousData {
  sets: LoggedSet[]
  date: string
}

export default function TodayPageInner() {
  const supabase = createClient()
  const searchParams = useSearchParams()
  const today = getTodayDayOfWeek()

  const dayParam = searchParams.get('day')
  const activeDay: DayOfWeek = dayParam !== null ? (Number(dayParam) as DayOfWeek) : today

  const [exercises, setExercises] = useState<PlanExercise[]>([])
  const [session, setSession] = useState<WorkoutSession | null>(null)
  const [loggedExercises, setLoggedExercises] = useState<LoggedExercise[]>([])
  const [loggedSets, setLoggedSets] = useState<LoggedSet[]>([])
  const [previousData, setPreviousData] = useState<Record<string, PreviousData>>({})
  const [dayLabel, setDayLabel] = useState('')
  const [editingLabel, setEditingLabel] = useState(false)
  const [sessionStatus, setSessionStatus] = useState<Record<number, 'completed' | 'in_progress' | null>>({})
  const [loading, setLoading] = useState(true)
  const [showAddModal, setShowAddModal] = useState(false)
  const [editingExercise, setEditingExercise] = useState<PlanExercise | null>(null)
  const [celebrated, setCelebrated] = useState(false)

  function getWeekStart() {
    const now = new Date()
    const day = now.getDay()
    const diff = (day === 0 ? -6 : 1 - day)
    const mon = new Date(now)
    mon.setDate(now.getDate() + diff)
    return `${mon.getFullYear()}-${String(mon.getMonth() + 1).padStart(2, '0')}-${String(mon.getDate()).padStart(2, '0')}`
  }

  const loadData = useCallback(async (showSkeleton = false) => {
    if (showSkeleton) setLoading(true)
    const { data: { user } } = await supabase.auth.getUser()
    if (!user) return

    const [exResult, labelResult] = await Promise.all([
      supabase.from('plan_exercises').select('*').eq('user_id', user.id).eq('day_of_week', activeDay).order('sort_order'),
      supabase.from('day_labels').select('label').eq('user_id', user.id).eq('day_of_week', activeDay).single(),
    ])

    const exData = exResult.data ?? []
    setExercises(exData)
    setDayLabel(labelResult.data?.label ?? '')

    // Session
    const todayDate = getTodayDateStr()
    const { data: sessionData } = await supabase
      .from('workout_sessions')
      .select('*')
      .eq('user_id', user.id)
      .eq('session_date', todayDate)
      .single()
    setSession(sessionData ?? null)

    // Logged exercises + sets
    if (sessionData) {
      const { data: leData } = await supabase
        .from('logged_exercises')
        .select('*')
        .eq('session_id', sessionData.id)
        .order('sort_order')
      const le = leData ?? []
      setLoggedExercises(le)

      if (le.length > 0) {
        const { data: setsData } = await supabase
          .from('logged_sets')
          .select('*')
          .in('logged_exercise_id', le.map(l => l.id))
          .order('set_number')
        setLoggedSets(setsData ?? [])
      } else {
        setLoggedSets([])
      }
    } else {
      setLoggedExercises([])
      setLoggedSets([])
    }

    // Previous sessions for ghost data
    if (exData.length > 0) {
      const { data: prevSessions } = await supabase
        .from('workout_sessions')
        .select('id, session_date')
        .eq('user_id', user.id)
        .eq('day_of_week', activeDay)
        .neq('session_date', todayDate)
        .order('session_date', { ascending: false })
        .limit(1)

      if (prevSessions?.[0]) {
        const prevSession = prevSessions[0]
        const { data: prevLEs } = await supabase
          .from('logged_exercises')
          .select('id, plan_exercise_id')
          .eq('session_id', prevSession.id)

        if (prevLEs && prevLEs.length > 0) {
          const { data: prevSets } = await supabase
            .from('logged_sets')
            .select('*')
            .in('logged_exercise_id', prevLEs.map(le => le.id))
            .order('set_number')

          const prevMap: Record<string, PreviousData> = {}
          prevLEs.forEach(le => {
            if (le.plan_exercise_id) {
              prevMap[le.plan_exercise_id] = {
                sets: (prevSets ?? []).filter(s => s.logged_exercise_id === le.id),
                date: prevSession.session_date,
              }
            }
          })
          setPreviousData(prevMap)
        }
      }
    }

    // Week status
    const { data: weekSessions } = await supabase
      .from('workout_sessions')
      .select('day_of_week, status')
      .eq('user_id', user.id)
      .gte('session_date', getWeekStart())
    const statusMap: Record<number, 'completed' | 'in_progress' | null> = {}
    weekSessions?.forEach(s => { statusMap[s.day_of_week] = s.status as 'completed' | 'in_progress' })
    setSessionStatus(statusMap)

    setLoading(false)
  }, [activeDay])

  // Stable refresh function that never shows skeleton — used as onUpdated callback
  const refreshData = useCallback(() => {
    loadData(false)
  }, [loadData])

  useEffect(() => {
    setCelebrated(false)
    loadData(true)
  }, [loadData])

  // Check for day completion and fire confetti
  useEffect(() => {
    if (!loading && exercises.length > 0 && loggedExercises.length === exercises.length) {
      const allDone = loggedExercises.every(le => le.completed)
      if (allDone && !celebrated && session && session.status !== 'completed') {
        setCelebrated(true)
        supabase.from('workout_sessions')
          .update({ status: 'completed' })
          .eq('id', session.id)
          .then(() => {
            toast.success('🎉 Workout complete! Great job!', { duration: 4000 })
            confetti({
              particleCount: 120, spread: 80, origin: { y: 0.4 },
              colors: ['#6c63ff', '#ff6584', '#22c55e', '#f59e0b'],
            })
            refreshData()
          })
      }
    }
  }, [loggedExercises, loading, celebrated])

  async function saveDayLabel(newLabel: string) {
    const { data: { user } } = await supabase.auth.getUser()
    if (!user) return
    await supabase.from('day_labels').upsert(
      { user_id: user.id, day_of_week: activeDay, label: newLabel },
      { onConflict: 'user_id,day_of_week' }
    )
    setDayLabel(newLabel)
    setEditingLabel(false)
  }

  async function deleteExercise(ex: PlanExercise) {
    if (!confirm(`Delete "${ex.name}"? This won't affect past logs.`)) return
    await supabase.from('plan_exercises').delete().eq('id', ex.id)
    toast.success('Exercise deleted')
    refreshData()
  }

  const totalExercises = exercises.length
  const completedExercises = loggedExercises.filter(le => le.completed).length
  const dayProgress = totalExercises > 0 ? completedExercises / totalExercises : 0
  const isToday = activeDay === today

  return (
    <div style={{ maxWidth: 680, width: '100%', margin: '0 auto', paddingBottom: 32 }}>
      {/* Sticky header */}
      <div style={{
        padding: '16px 20px 0',
        borderBottom: '1px solid var(--border)',
        background: 'var(--surface)',
        position: 'sticky', top: 0, zIndex: 40,
      }}>
        <div style={{ display: 'flex', alignItems: 'flex-start', gap: 12, marginBottom: 10 }}>
          <div style={{ flex: 1 }}>
            <div style={{ display: 'flex', alignItems: 'center', gap: 8, flexWrap: 'wrap' }}>
              <h1 style={{ fontSize: 22, fontWeight: 800, letterSpacing: '-0.01em' }}>
                {getDayName(activeDay)}
              </h1>
              {isToday && (
                <span style={{
                  fontSize: 10, fontWeight: 700, padding: '2px 8px', borderRadius: 9999,
                  background: 'var(--accent-dim)', color: 'var(--accent)',
                  border: '1px solid var(--border)', letterSpacing: '0.05em',
                }}>TODAY</span>
              )}
              {session?.status === 'completed' && <Trophy size={18} color="var(--warning)" />}
            </div>

            {/* Editable day label */}
            {editingLabel ? (
              <input
                autoFocus
                className="input"
                style={{ marginTop: 4, fontSize: 13, padding: '4px 8px', height: 28, maxWidth: 220 }}
                defaultValue={dayLabel}
                placeholder="e.g. Push Day, Rest, Legs…"
                onBlur={e => saveDayLabel(e.target.value)}
                onKeyDown={e => {
                  if (e.key === 'Enter') saveDayLabel((e.target as HTMLInputElement).value)
                  if (e.key === 'Escape') setEditingLabel(false)
                }}
              />
            ) : (
              <button
                id="edit-day-label"
                onClick={() => setEditingLabel(true)}
                style={{
                  background: 'none', border: 'none', cursor: 'pointer',
                  color: dayLabel ? 'var(--text-secondary)' : 'var(--text-muted)',
                  fontSize: 13, padding: '2px 0', marginTop: 2,
                  fontStyle: dayLabel ? 'normal' : 'italic',
                }}
              >
                {dayLabel || 'Tap to add day label…'}
              </button>
            )}
          </div>

          {totalExercises > 0 && (
            <div style={{ textAlign: 'right', flexShrink: 0 }}>
              <div style={{
                fontSize: 24, fontWeight: 800, lineHeight: 1,
                color: session?.status === 'completed' ? 'var(--success)' : 'var(--text-primary)',
              }}>
                {completedExercises}
                <span style={{ fontSize: 14, color: 'var(--text-muted)', fontWeight: 500 }}>/{totalExercises}</span>
              </div>
              <div style={{ fontSize: 10, color: 'var(--text-muted)', fontWeight: 600, letterSpacing: '0.05em', textTransform: 'uppercase', marginTop: 2 }}>
                Done
              </div>
            </div>
          )}
        </div>

        {/* Day progress bar */}
        {totalExercises > 0 && (
          <div className="progress-bar" style={{ marginBottom: 10 }}>
            <div
              className="progress-bar-fill"
              style={{
                width: `${dayProgress * 100}%`,
                background: session?.status === 'completed'
                  ? 'linear-gradient(90deg, var(--success), #4ade80)'
                  : 'linear-gradient(90deg, var(--accent), var(--accent-2))',
              }}
            />
          </div>
        )}

        <DaySwitcher activeDay={activeDay} sessionStatus={sessionStatus} />
      </div>

      {/* Exercise list */}
      <div style={{ padding: '20px 16px', display: 'flex', flexDirection: 'column', gap: 12 }}>
        {loading ? (
          Array.from({ length: 3 }).map((_, i) => (
            <div key={i} className="shimmer" style={{ height: 76, borderRadius: 'var(--radius-lg)' }} />
          ))
        ) : exercises.length === 0 ? (
          <div style={{
            textAlign: 'center', padding: '64px 24px',
            display: 'flex', flexDirection: 'column', alignItems: 'center', gap: 16,
          }}>
            <div style={{
              width: 80, height: 80, borderRadius: 24,
              background: 'var(--surface-2)', border: '1px solid var(--border)',
              display: 'flex', alignItems: 'center', justifyContent: 'center',
            }}>
              <Dumbbell size={32} color="var(--text-muted)" />
            </div>
            <div>
              <h3 style={{ fontSize: 18, fontWeight: 700, marginBottom: 6 }}>No exercises planned</h3>
              <p style={{ color: 'var(--text-muted)', fontSize: 13, lineHeight: 1.6, maxWidth: 280 }}>
                Add exercises to build your {getDayName(activeDay)} routine
              </p>
            </div>
            <button className="btn btn-primary" onClick={() => setShowAddModal(true)}>
              <Plus size={16} /> Add first exercise
            </button>
          </div>
        ) : (
          <>
            {exercises.map(ex => {
              const le = loggedExercises.find(l => l.plan_exercise_id === ex.id) ?? null
              const sets = le ? loggedSets.filter(s => s.logged_exercise_id === le.id) : []
              const prev = previousData[ex.id]
              return (
                <ExerciseCard
                  key={ex.id}
                  exercise={ex}
                  session={session}
                  loggedExercise={le}
                  loggedSets={sets}
                  previousSets={prev?.sets ?? []}
                  previousDate={prev?.date ?? null}
                  onUpdated={refreshData}
                  onEdit={() => { setEditingExercise(ex); setShowAddModal(true) }}
                  onDelete={() => deleteExercise(ex)}
                />
              )
            })}

            <button
              id="add-exercise-btn"
              className="btn btn-ghost"
              style={{ width: '100%', height: 52, border: '1px dashed var(--border-2)' }}
              onClick={() => { setEditingExercise(null); setShowAddModal(true) }}
            >
              <Plus size={16} /> Add exercise
            </button>

            {session?.status === 'completed' && (
              <div style={{
                display: 'flex', alignItems: 'center', justifyContent: 'center', gap: 10,
                padding: 18, borderRadius: 'var(--radius-lg)',
                background: 'linear-gradient(135deg, rgba(108,99,255,0.12), rgba(255,101,132,0.12))',
                border: '1px solid var(--border)',
                animation: 'fadeIn 0.5s ease',
              }}>
                <Flame size={20} color="var(--coral)" />
                <span style={{ fontWeight: 700, fontSize: 14 }}>
                  Day complete! Keep the streak going 🔥
                </span>
              </div>
            )}
          </>
        )}
      </div>

      <AddExerciseModal
        open={showAddModal}
        onClose={() => { setShowAddModal(false); setEditingExercise(null) }}
        onSaved={refreshData}
        dayOfWeek={activeDay}
        editExercise={editingExercise}
      />
    </div>
  )
}
