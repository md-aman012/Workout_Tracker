'use client'

import { useEffect, useState } from 'react'
import Link from 'next/link'
import { Calendar, Dumbbell, Play, ChevronRight, CheckCircle2 } from 'lucide-react'
import { createClient } from '@/lib/supabase/client'
import { DAY_NAMES, type PlanExercise, type DayOfWeek } from '@/lib/types'
import { getTodayDayOfWeek, getTodayDateStr } from '@/lib/utils'

interface DaySummary {
  dayOfWeek: DayOfWeek
  name: string
  label: string
  exerciseCount: number
  exercises: string[]
  status: 'completed' | 'in_progress' | null
}

export default function WeekPage() {
  const supabase = createClient()
  const today = getTodayDayOfWeek()
  const [loading, setLoading] = useState(true)
  const [days, setDays] = useState<DaySummary[]>([])

  function getWeekStart() {
    const now = new Date()
    const day = now.getDay()
    const diff = (day === 0 ? -6 : 1 - day)
    const mon = new Date(now)
    mon.setDate(now.getDate() + diff)
    return `${mon.getFullYear()}-${String(mon.getMonth() + 1).padStart(2, '0')}-${String(mon.getDate()).padStart(2, '0')}`
  }

  useEffect(() => {
    async function loadWeekData() {
      setLoading(true)
      const { data: { user } } = await supabase.auth.getUser()
      if (!user) return

      // Load all planned exercises
      const { data: planEx } = await supabase
        .from('plan_exercises')
        .select('*')
        .eq('user_id', user.id)
        .order('sort_order')

      // Load all day labels
      const { data: labels } = await supabase
        .from('day_labels')
        .select('*')
        .eq('user_id', user.id)

      // Load sessions for this week
      const { data: sessions } = await supabase
        .from('workout_sessions')
        .select('*')
        .eq('user_id', user.id)
        .gte('session_date', getWeekStart())

      const labelMap = (labels ?? []).reduce((acc, curr) => {
        acc[curr.day_of_week] = curr.label
        return acc
      }, {} as Record<number, string>)

      const sessionMap = (sessions ?? []).reduce((acc, curr) => {
        acc[curr.day_of_week] = curr.status as 'completed' | 'in_progress'
        return acc
      }, {} as Record<number, 'completed' | 'in_progress'>)

      const summaries: DaySummary[] = DAY_NAMES.map((name, index) => {
        const dayIdx = index as DayOfWeek
        const dayExercises = (planEx ?? []).filter(ex => ex.day_of_week === dayIdx)
        return {
          dayOfWeek: dayIdx,
          name,
          label: labelMap[dayIdx] ?? '',
          exerciseCount: dayExercises.length,
          exercises: dayExercises.map(ex => ex.name),
          status: sessionMap[dayIdx] ?? null,
        }
      })

      setDays(summaries)
      setLoading(false)
    }

    loadWeekData()
  }, [])

  return (
    <div style={{ maxWidth: 800, margin: '0 auto', padding: '24px 16px 40px' }}>
      <div style={{ display: 'flex', alignItems: 'center', gap: 12, marginBottom: 24 }}>
        <div style={{
          width: 44, height: 44, borderRadius: 12,
          background: 'var(--accent-dim)',
          display: 'flex', alignItems: 'center', justifyContent: 'center',
          color: 'var(--accent)',
          border: '1px solid var(--border)',
        }}>
          <Calendar size={22} />
        </div>
        <div>
          <h1 style={{ fontSize: 24, fontWeight: 800, letterSpacing: '-0.02em' }}>Weekly Split</h1>
          <p style={{ color: 'var(--text-secondary)', fontSize: 13, marginTop: 2 }}>
            Manage and schedule your weekly workout routine
          </p>
        </div>
      </div>

      {loading ? (
        <div style={{ display: 'grid', gridTemplateColumns: 'repeat(auto-fill, minmax(240px, 1fr))', gap: 16 }}>
          {Array.from({ length: 7 }).map((_, i) => (
            <div key={i} className="shimmer" style={{ height: 160, borderRadius: 'var(--radius-lg)' }} />
          ))}
        </div>
      ) : (
        <div style={{
          display: 'grid',
          gridTemplateColumns: 'repeat(auto-fill, minmax(240px, 1fr))',
          gap: 16,
        }} className="week-grid">
          <style>{`
            @media (max-width: 580px) {
              .week-grid {
                grid-template-columns: 1fr !important;
              }
            }
          `}</style>
          {days.map(day => {
            const isToday = day.dayOfWeek === today
            const hasWorkout = day.exerciseCount > 0

            return (
              <div
                key={day.dayOfWeek}
                style={{
                  background: 'var(--surface)',
                  border: isToday ? '1px solid var(--accent)' : '1px solid var(--border)',
                  borderRadius: 'var(--radius-lg)',
                  padding: 16,
                  display: 'flex',
                  flexDirection: 'column',
                  justifyContent: 'space-between',
                  gap: 16,
                  position: 'relative',
                  boxShadow: isToday ? '0 4px 20px var(--accent-glow)' : 'none',
                  animation: 'fadeIn 0.3s ease',
                }}
              >
                {/* Header info */}
                <div>
                  <div style={{ display: 'flex', alignItems: 'center', justifyContent: 'space-between', marginBottom: 4 }}>
                    <span style={{ fontSize: 14, fontWeight: 700, color: 'var(--text-primary)' }}>
                      {day.name}
                    </span>
                    {isToday && (
                      <span style={{
                        fontSize: 9, fontWeight: 700, padding: '2px 6px',
                        borderRadius: 9999, background: 'var(--accent-dim)',
                        color: 'var(--accent)', border: '1px solid var(--border)',
                      }}>TODAY</span>
                    )}
                  </div>

                  {/* Day label */}
                  <div style={{
                    fontSize: 12,
                    fontWeight: 600,
                    color: day.label ? 'var(--text-secondary)' : 'var(--text-muted)',
                    fontStyle: day.label ? 'normal' : 'italic',
                    marginBottom: 12,
                  }}>
                    {day.label || 'Rest Day'}
                  </div>

                  {/* Exercise list or empty state */}
                  {hasWorkout ? (
                    <div style={{ display: 'flex', flexDirection: 'column', gap: 6 }}>
                      {day.exercises.slice(0, 3).map((ex, i) => (
                        <div key={i} style={{ display: 'flex', alignItems: 'center', gap: 6, fontSize: 12, color: 'var(--text-secondary)' }}>
                          <Dumbbell size={12} color="var(--text-muted)" />
                          <span style={{ overflow: 'hidden', textOverflow: 'ellipsis', whiteSpace: 'nowrap' }}>{ex}</span>
                        </div>
                      ))}
                      {day.exerciseCount > 3 && (
                        <span style={{ fontSize: 11, color: 'var(--text-muted)', fontWeight: 500, marginLeft: 18 }}>
                          + {day.exerciseCount - 3} more
                        </span>
                      )}
                    </div>
                  ) : (
                    <div style={{ fontSize: 12, color: 'var(--text-muted)', fontStyle: 'italic', padding: '10px 0' }}>
                      No exercises planned
                    </div>
                  )}
                </div>

                {/* Footer action / status */}
                <div style={{ display: 'flex', alignItems: 'center', justifyContent: 'space-between', borderTop: '1px solid var(--border)', paddingTop: 12 }}>
                  <div style={{ display: 'flex', alignItems: 'center', gap: 6 }}>
                    {day.status === 'completed' && (
                      <div style={{ display: 'flex', alignItems: 'center', gap: 4, color: 'var(--success)', fontSize: 11, fontWeight: 600 }}>
                        <CheckCircle2 size={14} /> Complete
                      </div>
                    )}
                    {day.status === 'in_progress' && (
                      <div style={{ display: 'flex', alignItems: 'center', gap: 4, color: 'var(--warning)', fontSize: 11, fontWeight: 600 }}>
                        <div className="animate-pulse" style={{ width: 8, height: 8, borderRadius: '50%', background: 'var(--warning)' }} /> In Progress
                      </div>
                    )}
                    {!day.status && hasWorkout && (
                      <span style={{ fontSize: 11, color: 'var(--text-muted)' }}>Planned</span>
                    )}
                    {!day.status && !hasWorkout && (
                      <span style={{ fontSize: 11, color: 'var(--text-muted)' }}>Rest</span>
                    )}
                  </div>

                  <Link
                    id={`view-day-${day.dayOfWeek}`}
                    href={`/today?day=${day.dayOfWeek}`}
                    style={{
                      display: 'flex',
                      alignItems: 'center',
                      gap: 4,
                      fontSize: 12,
                      fontWeight: 600,
                      color: 'var(--accent)',
                      textDecoration: 'none',
                      transition: 'color 0.2s',
                    }}
                    className="hover-accent"
                  >
                    {hasWorkout ? 'Start' : 'Setup'} <ChevronRight size={14} />
                  </Link>
                </div>
              </div>
            )
          })}
        </div>
      )}
    </div>
  )
}
