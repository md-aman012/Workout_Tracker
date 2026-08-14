'use client'

import { useEffect, useState, use } from 'react'
import Link from 'next/link'
import { useRouter } from 'next/navigation'
import { ArrowLeft, ChartLine, Calendar, Trophy, BarChart2 } from 'lucide-react'
import { createClient } from '@/lib/supabase/client'
import type { PlanExercise, LoggedSet, ExerciseHistory } from '@/lib/types'
import { formatDate, calcVolume } from '@/lib/utils'
import ProgressChart from '@/components/ProgressChart'

interface PageProps {
  params: Promise<{ id: string }>
}

export default function ExerciseDetailPage({ params }: PageProps) {
  const router = useRouter()
  const resolvedParams = use(params)
  const exerciseId = resolvedParams.id
  const supabase = createClient()

  const [loading, setLoading] = useState(true)
  const [exercise, setExercise] = useState<PlanExercise | null>(null)
  const [history, setHistory] = useState<ExerciseHistory[]>([])
  const [stats, setStats] = useState({
    allTimeMax: 0,
    totalSessions: 0,
    totalReps: 0,
    totalVolume: 0,
  })

  useEffect(() => {
    async function loadExerciseDetail() {
      setLoading(true)
      const { data: { user } } = await supabase.auth.getUser()
      if (!user) return

      // Load planned exercise
      const { data: exData } = await supabase
        .from('plan_exercises')
        .select('*')
        .eq('id', exerciseId)
        .single()

      if (!exData) {
        setLoading(false)
        return
      }
      setExercise(exData)

      // Query logged exercises by matching plan_exercise_id or name
      const { data: loggedExData } = await supabase
        .from('logged_exercises')
        .select(`
          id,
          exercise_name,
          session_id,
          workout_sessions (
            session_date
          )
        `)
        .or(`plan_exercise_id.eq.${exerciseId},exercise_name.eq."${exData.name}"`)

      if (loggedExData && loggedExData.length > 0) {
        const leIds = loggedExData.map(le => le.id)

        // Load sets for these logged exercises
        const { data: setsData } = await supabase
          .from('logged_sets')
          .select('*')
          .in('logged_exercise_id', leIds)
          .eq('completed', true)
          .order('created_at')

        const setsByLE = (setsData ?? []).reduce((acc, curr) => {
          if (!acc[curr.logged_exercise_id]) {
            acc[curr.logged_exercise_id] = []
          }
          acc[curr.logged_exercise_id].push(curr)
          return acc
        }, {} as Record<string, LoggedSet[]>)

        // Compile history grouped by date
        const historyMap: Record<string, LoggedSet[]> = {}
        loggedExData.forEach(le => {
          const date = (le.workout_sessions as any)?.session_date
          if (date) {
            const sets = setsByLE[le.id] ?? []
            if (sets.length > 0) {
              if (!historyMap[date]) {
                historyMap[date] = []
              }
              historyMap[date].push(...sets)
            }
          }
        })

        const compiledHistory: ExerciseHistory[] = Object.keys(historyMap)
          .map(date => {
            const sets = historyMap[date]
            const volume = calcVolume(sets)
            const maxWeight = Math.max(...sets.map(s => s.weight ?? 0), 0)
            return {
              session_date: date,
              sets,
              total_volume: volume,
              max_weight: maxWeight,
            }
          })
          .sort((a, b) => new Date(a.session_date).getTime() - new Date(b.session_date).getTime())

        setHistory(compiledHistory)

        // Calculate stats
        let allTimeMax = 0
        let totalReps = 0
        let totalVolume = 0
        compiledHistory.forEach(h => {
          if (h.max_weight > allTimeMax) allTimeMax = h.max_weight
          totalVolume += h.total_volume
          totalReps += h.sets.reduce((sum, s) => sum + (s.reps ?? 0), 0)
        })

        setStats({
          allTimeMax,
          totalSessions: compiledHistory.length,
          totalReps,
          totalVolume: Math.round(totalVolume),
        })
      }

      setLoading(false)
    }

    loadExerciseDetail()
  }, [exerciseId])

  if (loading) {
    return (
      <div style={{ maxWidth: 680, width: '100%', overflowX: 'hidden', margin: '0 auto', padding: '24px 16px' }}>
        <div className="shimmer" style={{ height: 40, width: 120, borderRadius: 8, marginBottom: 20 }} />
        <div className="shimmer" style={{ height: 180, borderRadius: 'var(--radius-lg)', marginBottom: 20 }} />
        <div className="shimmer" style={{ height: 280, borderRadius: 'var(--radius-lg)' }} />
      </div>
    )
  }

  if (!exercise) {
    return (
      <div style={{ maxWidth: 680, width: '100%', overflowX: 'hidden', margin: '0 auto', padding: '40px 16px', textAlign: 'center' }}>
        <p style={{ color: 'var(--text-muted)' }}>Exercise not found.</p>
        <button onClick={() => router.back()} className="btn btn-ghost" style={{ marginTop: 16 }}>
          Go Back
        </button>
      </div>
    )
  }

  return (
    <div style={{ maxWidth: 680, width: '100%', overflowX: 'hidden', margin: '0 auto', padding: '24px 16px 40px' }}>
      {/* Back button */}
      <button
        onClick={() => router.back()}
        style={{
          display: 'flex', alignItems: 'center', gap: 6,
          background: 'none', border: 'none', color: 'var(--text-secondary)',
          cursor: 'pointer', fontSize: 14, fontWeight: 500, marginBottom: 20,
          padding: '4px 0',
        }}
      >
        <ArrowLeft size={16} /> Back to Workout
      </button>

      {/* Title section */}
      <div style={{ marginBottom: 24 }}>
        <div style={{ display: 'flex', alignItems: 'center', gap: 8, marginBottom: 4 }}>
          <h1 style={{ fontSize: 24, fontWeight: 800, color: 'var(--text-primary)' }}>
            {exercise.name}
          </h1>
          {exercise.category && (
            <span style={{
              fontSize: 10, fontWeight: 700, padding: '2px 8px', borderRadius: 9999,
              background: 'var(--surface-3)', color: 'var(--text-secondary)',
              border: '1px solid var(--border)',
            }}>
              {exercise.category}
            </span>
          )}
        </div>
        <p style={{ color: 'var(--text-muted)', fontSize: 13 }}>
          Target: {exercise.target_sets}×{exercise.target_reps} @ {exercise.target_weight}{exercise.unit}
        </p>
      </div>

      {/* Stats Cards Grid */}
      <div style={{
        display: 'grid',
        gridTemplateColumns: 'repeat(4, 1fr)',
        gap: 12,
        marginBottom: 24,
      }} className="stats-grid">
        <style>{`
          @media (max-width: 540px) {
            .stats-grid {
              grid-template-columns: repeat(2, 1fr) !important;
            }
          }
        `}</style>
        <div className="card" style={{ padding: 12, textAlign: 'center' }}>
          <span style={{ fontSize: 10, fontWeight: 600, color: 'var(--text-muted)', textTransform: 'uppercase' }}>All-Time Max</span>
          <p style={{ fontSize: 18, fontWeight: 800, color: 'var(--accent)', marginTop: 4 }}>
            {stats.allTimeMax} {exercise.unit}
          </p>
        </div>
        <div className="card" style={{ padding: 12, textAlign: 'center' }}>
          <span style={{ fontSize: 10, fontWeight: 600, color: 'var(--text-muted)', textTransform: 'uppercase' }}>Sessions</span>
          <p style={{ fontSize: 18, fontWeight: 800, color: 'var(--text-primary)', marginTop: 4 }}>{stats.totalSessions}</p>
        </div>
        <div className="card" style={{ padding: 12, textAlign: 'center' }}>
          <span style={{ fontSize: 10, fontWeight: 600, color: 'var(--text-muted)', textTransform: 'uppercase' }}>Total Reps</span>
          <p style={{ fontSize: 18, fontWeight: 800, color: 'var(--text-primary)', marginTop: 4 }}>{stats.totalReps}</p>
        </div>
        <div className="card" style={{ padding: 12, textAlign: 'center' }}>
          <span style={{ fontSize: 10, fontWeight: 600, color: 'var(--text-muted)', textTransform: 'uppercase' }}>Volume</span>
          <p style={{ fontSize: 18, fontWeight: 800, color: 'var(--text-primary)', marginTop: 4 }}>{stats.totalVolume} {exercise.unit}</p>
        </div>
      </div>

      {/* Chart container */}
      <div className="card" style={{ padding: '16px 20px', marginBottom: 24 }}>
        <ProgressChart history={history} unit={exercise.unit} />
      </div>

      {/* Detailed history list */}
      <div>
        <h2 style={{ fontSize: 16, fontWeight: 700, marginBottom: 16, display: 'flex', alignItems: 'center', gap: 8 }}>
          <Calendar size={18} color="var(--text-muted)" /> Past Performances
        </h2>

        {history.length === 0 ? (
          <div style={{
            textAlign: 'center', padding: 32, color: 'var(--text-muted)',
            background: 'var(--surface)', border: '1px dashed var(--border)',
            borderRadius: 'var(--radius-lg)', fontSize: 13,
          }}>
            No logged performance history yet.
          </div>
        ) : (
          <div style={{ display: 'flex', flexDirection: 'column', gap: 12 }}>
            {[...history].reverse().map(h => (
              <div
                key={h.session_date}
                style={{
                  background: 'var(--surface)',
                  border: '1px solid var(--border)',
                  borderRadius: 'var(--radius-lg)',
                  padding: '14px 16px',
                  display: 'flex',
                  justifyContent: 'space-between',
                  alignItems: 'center',
                }}
              >
                <div>
                  <div style={{ fontSize: 14, fontWeight: 700, color: 'var(--text-primary)' }}>
                    {formatDate(h.session_date)}
                  </div>
                  <div style={{ display: 'flex', gap: 12, marginTop: 4 }}>
                    <span style={{ fontSize: 11, color: 'var(--text-secondary)' }}>
                      Volume: <strong>{Math.round(h.total_volume)}{exercise.unit}</strong>
                    </span>
                    <span style={{ fontSize: 11, color: 'var(--text-secondary)' }}>
                      Max Weight: <strong>{h.max_weight}{exercise.unit}</strong>
                    </span>
                  </div>
                </div>

                {/* Sets bullet list */}
                <div style={{ display: 'flex', gap: 6, flexWrap: 'wrap', maxWidth: '50%', justifyContent: 'flex-end' }}>
                  {h.sets.map(set => (
                    <div
                      key={set.id}
                      style={{
                        padding: '4px 8px',
                        background: 'var(--surface-2)',
                        border: '1px solid var(--border)',
                        borderRadius: 'var(--radius-sm)',
                        fontSize: 11,
                        fontWeight: 600,
                        color: 'var(--text-primary)',
                      }}
                    >
                      {set.reps} × {set.weight}{set.unit}
                    </div>
                  ))}
                </div>
              </div>
            ))}
          </div>
        )}
      </div>
    </div>
  )
}
