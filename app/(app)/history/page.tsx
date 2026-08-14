'use client'

import { useEffect, useState } from 'react'
import Link from 'next/link'
import { History as HistoryIcon, Search, Calendar, ChevronDown, ChevronUp, Clock, Flame, Dumbbell } from 'lucide-react'
import { createClient } from '@/lib/supabase/client'
import { formatDate, categoryColor } from '@/lib/utils'
import { DAY_NAMES } from '@/lib/types'

interface HistoricSet {
  id: string
  set_number: number
  reps: number | null
  weight: number | null
  unit: string
  completed: boolean
}

interface HistoricExercise {
  id: string
  exercise_name: string
  category: string | null
  completed: boolean
  logged_sets: HistoricSet[]
}

interface HistoricSession {
  id: string
  session_date: string
  day_of_week: number
  status: string
  logged_exercises: HistoricExercise[]
}

export default function HistoryPage() {
  const supabase = createClient()
  const [loading, setLoading] = useState(true)
  const [sessions, setSessions] = useState<HistoricSession[]>([])
  const [searchQuery, setSearchQuery] = useState('')
  const [expandedSessions, setExpandedSessions] = useState<Record<string, boolean>>({})

  useEffect(() => {
    async function loadHistory() {
      setLoading(true)
      const { data: { user } } = await supabase.auth.getUser()
      if (!user) return

      // Fetch sessions order by date desc
      const { data: sData } = await supabase
        .from('workout_sessions')
        .select('*')
        .eq('user_id', user.id)
        .order('session_date', { ascending: false })

      if (sData && sData.length > 0) {
        const sIds = sData.map(s => s.id)

        // Fetch logged exercises
        const { data: leData } = await supabase
          .from('logged_exercises')
          .select('*')
          .in('session_id', sIds)
          .order('sort_order')

        if (leData && leData.length > 0) {
          const leIds = leData.map(le => le.id)

          // Fetch sets
          const { data: setsData } = await supabase
            .from('logged_sets')
            .select('*')
            .in('logged_exercise_id', leIds)
            .order('set_number')

          const setsByLE = (setsData ?? []).reduce((acc, curr) => {
            if (!acc[curr.logged_exercise_id]) {
              acc[curr.logged_exercise_id] = []
            }
            acc[curr.logged_exercise_id].push(curr)
            return acc
          }, {} as Record<string, HistoricSet[]>)

          const leBySession = leData.reduce((acc, curr) => {
            if (!acc[curr.session_id]) {
              acc[curr.session_id] = []
            }
            acc[curr.session_id].push({
              ...curr,
              logged_sets: setsByLE[curr.id] ?? [],
            })
            return acc
          }, {} as Record<string, HistoricExercise[]>)

          const fullSessions: HistoricSession[] = sData.map(s => ({
            ...s,
            logged_exercises: leBySession[s.id] ?? [],
          }))

          setSessions(fullSessions)
          // Expand the first one by default if it exists
          if (fullSessions.length > 0) {
            setExpandedSessions({ [fullSessions[0].id]: true })
          }
        } else {
          setSessions(sData.map(s => ({ ...s, logged_exercises: [] })))
        }
      } else {
        setSessions([])
      }
      setLoading(false)
    }

    loadHistory()
  }, [])

  const toggleExpand = (id: string) => {
    setExpandedSessions(prev => ({ ...prev, [id]: !prev[id] }))
  }

  // Filter sessions based on search query
  const filteredSessions = sessions.filter(session => {
    if (!searchQuery) return true
    const query = searchQuery.toLowerCase()
    return session.logged_exercises.some(le =>
      le.exercise_name.toLowerCase().includes(query)
    )
  })

  return (
    <div style={{ maxWidth: 680, width: '100%', overflowX: 'hidden', margin: '0 auto', padding: '24px 16px 40px' }}>
      {/* Title */}
      <div style={{ display: 'flex', alignItems: 'center', gap: 12, marginBottom: 24 }}>
        <div style={{
          width: 44, height: 44, borderRadius: 12,
          background: 'var(--accent-dim)',
          display: 'flex', alignItems: 'center', justifyContent: 'center',
          color: 'var(--accent)',
          border: '1px solid var(--border)',
        }}>
          <HistoryIcon size={22} />
        </div>
        <div>
          <h1 style={{ fontSize: 24, fontWeight: 800, letterSpacing: '-0.02em' }}>Workout History</h1>
          <p style={{ color: 'var(--text-secondary)', fontSize: 13, marginTop: 2 }}>
            Review your past performances and progressive overload history
          </p>
        </div>
      </div>

      {/* Search Filter */}
      {sessions.length > 0 && (
        <div style={{ position: 'relative', marginBottom: 20 }}>
          <Search size={16} style={{ position: 'absolute', left: 14, top: '50%', transform: 'translateY(-50%)', color: 'var(--text-muted)' }} />
          <input
            id="history-search"
            className="input"
            style={{ paddingLeft: 40, height: 44, borderRadius: 'var(--radius)' }}
            placeholder="Filter by exercise name (e.g. Bench Press)..."
            value={searchQuery}
            onChange={e => setSearchQuery(e.target.value)}
          />
        </div>
      )}

      {/* History Timeline */}
      {loading ? (
        <div style={{ display: 'flex', flexDirection: 'column', gap: 16 }}>
          {Array.from({ length: 3 }).map((_, i) => (
            <div key={i} className="shimmer" style={{ height: 100, borderRadius: 'var(--radius-lg)' }} />
          ))}
        </div>
      ) : filteredSessions.length === 0 ? (
        <div style={{
          textAlign: 'center', padding: '64px 24px',
          display: 'flex', flexDirection: 'column', alignItems: 'center', gap: 16,
          background: 'var(--surface)', border: '1px solid var(--border)',
          borderRadius: 'var(--radius-lg)',
        }}>
          <div style={{
            width: 72, height: 72, borderRadius: 20,
            background: 'var(--surface-2)',
            display: 'flex', alignItems: 'center', justifyContent: 'center',
          }}>
            <Calendar size={28} color="var(--text-muted)" />
          </div>
          <div>
            <h3 style={{ fontSize: 17, fontWeight: 700, marginBottom: 6 }}>
              {sessions.length === 0 ? 'No workouts logged yet' : 'No matches found'}
            </h3>
            <p style={{ color: 'var(--text-muted)', fontSize: 13, lineHeight: 1.6, maxWidth: 280, margin: '0 auto' }}>
              {sessions.length === 0
                ? 'Your logged workout sessions will appear here once you complete sets in the Today view.'
                : 'Try searching for another exercise or clear the filter.'}
            </p>
          </div>
          {sessions.length === 0 && (
            <Link href="/today" className="btn btn-primary">
              Log Today&apos;s Workout
            </Link>
          )}
        </div>
      ) : (
        <div style={{ display: 'flex', flexDirection: 'column', gap: 16 }}>
          {filteredSessions.map(session => {
            const isExpanded = !!expandedSessions[session.id]
            const dayName = DAY_NAMES[session.day_of_week]

            // Count completed exercises in this session
            const exercisesCount = session.logged_exercises.length
            const completedCount = session.logged_exercises.filter(le => le.completed).length

            return (
              <div
                key={session.id}
                style={{
                  background: 'var(--surface)',
                  border: '1px solid var(--border)',
                  borderRadius: 'var(--radius-lg)',
                  overflow: 'hidden',
                  transition: 'border-color 0.2s',
                }}
              >
                {/* Session Header */}
                <div
                  style={{
                    padding: '16px 20px',
                    display: 'flex',
                    alignItems: 'center',
                    justifyContent: 'space-between',
                    cursor: 'pointer',
                    userSelect: 'none',
                  }}
                  onClick={() => toggleExpand(session.id)}
                >
                  <div style={{ display: 'flex', alignItems: 'center', gap: 12 }}>
                    <div style={{
                      width: 40, height: 40, borderRadius: 10,
                      background: session.status === 'completed' ? 'var(--success-dim)' : 'var(--surface-2)',
                      display: 'flex', alignItems: 'center', justifyContent: 'center',
                      color: session.status === 'completed' ? 'var(--success)' : 'var(--text-secondary)',
                      flexShrink: 0,
                    }}>
                      <Dumbbell size={18} />
                    </div>
                    <div>
                      <div style={{ fontSize: 15, fontWeight: 700, color: 'var(--text-primary)' }}>
                        {dayName} Workout
                      </div>
                      <div style={{ fontSize: 12, color: 'var(--text-secondary)', marginTop: 2, display: 'flex', alignItems: 'center', gap: 4 }}>
                        <span>{formatDate(session.session_date)}</span>
                        <span>•</span>
                        <span>{completedCount}/{exercisesCount} exercises done</span>
                      </div>
                    </div>
                  </div>

                  <div style={{ display: 'flex', alignItems: 'center', gap: 12 }}>
                    {session.status === 'completed' && (
                      <span style={{
                        fontSize: 10, fontWeight: 700, padding: '2px 8px',
                        borderRadius: 9999, background: 'var(--success-dim)',
                        color: 'var(--success)', border: '1px solid rgba(34,197,94,0.3)',
                      }}>COMPLETED</span>
                    )}
                    <div style={{ color: 'var(--text-muted)' }}>
                      {isExpanded ? <ChevronUp size={18} /> : <ChevronDown size={18} />}
                    </div>
                  </div>
                </div>

                {/* Session Details */}
                {isExpanded && (
                  <div style={{
                    padding: '0 20px 20px',
                    borderTop: '1px solid var(--border)',
                    background: 'rgba(255,255,255,0.01)',
                    display: 'flex',
                    flexDirection: 'column',
                    gap: 16,
                  }}>
                    {session.logged_exercises.map((le, leIdx) => {
                      const completedSets = le.logged_sets.filter(s => s.completed)
                      const isLeMatch = searchQuery && le.exercise_name.toLowerCase().includes(searchQuery.toLowerCase())

                      return (
                        <div
                          key={le.id}
                          style={{
                            paddingTop: leIdx === 0 ? 16 : 0,
                            paddingBottom: leIdx === session.logged_exercises.length - 1 ? 0 : 16,
                            borderBottom: leIdx === session.logged_exercises.length - 1 ? 'none' : '1px solid var(--border)',
                            background: isLeMatch ? 'rgba(108,99,255,0.04)' : 'transparent',
                            borderRadius: isLeMatch ? 'var(--radius-sm)' : 'none',
                            padding: isLeMatch ? '8px' : '0',
                          }}
                        >
                          <div style={{ display: 'flex', alignItems: 'center', gap: 8, marginBottom: 8 }}>
                            <div style={{ width: 3, height: 14, borderRadius: 999, background: categoryColor(le.category) }} />
                            <span style={{ fontSize: 14, fontWeight: 700, color: 'var(--text-primary)' }}>
                              {le.exercise_name}
                            </span>
                            {le.completed ? (
                              <span style={{ fontSize: 9, fontWeight: 600, padding: '1px 5px', borderRadius: 9999, background: 'var(--success-dim)', color: 'var(--success)' }}>
                                ALL SETS
                              </span>
                            ) : (
                              <span style={{ fontSize: 9, fontWeight: 600, padding: '1px 5px', borderRadius: 9999, background: 'var(--surface-3)', color: 'var(--text-muted)' }}>
                                {completedSets.length}/{le.logged_sets.length} SETS
                              </span>
                            )}
                          </div>

                          {/* Sets grid */}
                          <div style={{
                            display: 'grid',
                            gridTemplateColumns: 'repeat(auto-fill, minmax(130px, 1fr))',
                            gap: 8,
                          }}>
                            {le.logged_sets.map(set => (
                              <div
                                key={set.id}
                                style={{
                                  background: 'var(--surface-2)',
                                  border: '1px solid var(--border)',
                                  borderRadius: 'var(--radius-sm)',
                                  padding: '8px 10px',
                                  display: 'flex',
                                  alignItems: 'center',
                                  justifyContent: 'space-between',
                                  opacity: set.completed ? 1 : 0.5,
                                }}
                              >
                                <span style={{ fontSize: 11, fontWeight: 600, color: 'var(--text-secondary)' }}>
                                  Set {set.set_number}
                                </span>
                                <span style={{ fontSize: 12, fontWeight: 700, color: 'var(--text-primary)' }}>
                                  {set.reps ?? 0} reps @ {set.weight ?? 0}{set.unit}
                                </span>
                              </div>
                            ))}
                          </div>
                        </div>
                      )
                    })}
                  </div>
                )}
              </div>
            )
          })}
        </div>
      )}
    </div>
  )
}
