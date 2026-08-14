'use client'

import { useState, useEffect } from 'react'
import { ChevronDown, ChevronUp, Pencil, Trash2, Clock, ChartLine, MoreVertical } from 'lucide-react'
import type { PlanExercise, LoggedExercise, LoggedSet, WorkoutSession } from '@/lib/types'
import { categoryColor, formatDate } from '@/lib/utils'
import { createClient } from '@/lib/supabase/client'
import { toast } from 'sonner'
import SetRow from './SetRow'
import Link from 'next/link'

interface Props {
  exercise: PlanExercise
  session: WorkoutSession | null
  loggedExercise: LoggedExercise | null
  loggedSets: LoggedSet[]
  previousSets: LoggedSet[]
  previousDate: string | null
  onUpdated: () => void
  onEdit: () => void
  onDelete: () => void
}

export default function ExerciseCard({
  exercise, session, loggedExercise, loggedSets, previousSets, previousDate, onUpdated, onEdit, onDelete
}: Props) {
  const supabase = createClient()
  const [expanded, setExpanded] = useState(false)
  const [menuOpen, setMenuOpen] = useState(false)
  const [initializingSession, setInitializingSession] = useState(false)

  const completedSets = loggedSets.filter(s => s.completed).length
  const totalSets = loggedSets.length || exercise.target_sets
  const progress = loggedSets.length > 0 ? completedSets / totalSets : 0
  const isCompleted = loggedExercise?.completed ?? false

  const catColor = categoryColor(exercise.category)

  // Auto-mark exercise complete when all sets done
  useEffect(() => {
    if (loggedExercise && loggedSets.length > 0) {
      const allDone = loggedSets.every(s => s.completed) && loggedSets.length === exercise.target_sets
      if (allDone && !loggedExercise.completed) {
        supabase.from('logged_exercises').update({ completed: true }).eq('id', loggedExercise.id).then(() => onUpdated())
      }
    }
  }, [loggedSets, loggedExercise, exercise.target_sets])

  async function ensureSessionAndExercise() {
    setInitializingSession(true)
    let sessionId = session?.id

    if (!sessionId) {
      const { data: { user } } = await supabase.auth.getUser()
      if (!user) return null

      const today = new Date()
      const dateStr = `${today.getFullYear()}-${String(today.getMonth() + 1).padStart(2, '0')}-${String(today.getDate()).padStart(2, '0')}`

      let { data: newSession, error: sErr } = await supabase
        .from('workout_sessions')
        .select()
        .eq('user_id', user.id)
        .eq('session_date', dateStr)
        .maybeSingle()

      if (!newSession && !sErr) {
        const { data: inserted, error: iErr } = await supabase
          .from('workout_sessions')
          .insert({
            user_id: user.id,
            session_date: dateStr,
            day_of_week: exercise.day_of_week,
            status: 'in_progress',
          })
          .select()
          .single()
        newSession = inserted
        sErr = iErr
      }

      if (sErr) { toast.error('Failed to start session'); setInitializingSession(false); return null }
      sessionId = newSession.id
      onUpdated()
    }

    let loggedExId = loggedExercise?.id
    if (!loggedExId) {
      const { data: le, error: leErr } = await supabase
        .from('logged_exercises')
        .insert({
          session_id: sessionId,
          plan_exercise_id: exercise.id,
          exercise_name: exercise.name,
          category: exercise.category,
          sort_order: exercise.sort_order,
        })
        .select()
        .single()

      if (leErr) { toast.error('Failed to initialize exercise'); setInitializingSession(false); return null }
      loggedExId = le.id

      // Create empty logged sets based on target
      const setsToCreate = Array.from({ length: exercise.target_sets }, (_, i) => ({
        logged_exercise_id: loggedExId!,
        set_number: i + 1,
        reps: null,
        weight: null,
        unit: exercise.unit,
        completed: false,
      }))
      await supabase.from('logged_sets').insert(setsToCreate)
      onUpdated()
    }

    setInitializingSession(false)
    return { sessionId, loggedExId }
  }

  async function handleExpand() {
    if (!expanded) {
      await ensureSessionAndExercise()
    }
    setExpanded(v => !v)
  }

  // Previous performance summary
  const prevSummary = previousDate && previousSets.length > 0
    ? `${previousSets.length}×${previousSets[0]?.reps ?? '?'} @ ${previousSets[0]?.weight ?? '?'}${exercise.unit}`
    : null

  return (
    <div
      style={{
        background: 'var(--surface)',
        border: `1px solid ${isCompleted ? 'rgba(34,197,94,0.3)' : 'var(--border)'}`,
        borderRadius: 'var(--radius-lg)',
        transition: 'border-color 0.3s',
        animation: 'fadeIn 0.3s ease',
      }}
    >
      {/* Card header */}
      <div
        style={{
          display: 'flex',
          alignItems: 'center',
          gap: 8,
          padding: '14px 12px 14px 16px',
          cursor: 'pointer',
          userSelect: 'none',
          width: '100%',
          minWidth: 0,
        }}
        onClick={handleExpand}
      >
        {/* Category stripe */}
        <div style={{
          width: 4, height: 36, borderRadius: 9999,
          background: catColor, flexShrink: 0,
        }} />

        {/* Info */}
        <div style={{ flex: 1, minWidth: 0 }}>
          <div style={{ display: 'flex', alignItems: 'center', gap: 8, marginBottom: 4 }}>
            <span style={{
              fontSize: 15, fontWeight: 700,
              textDecoration: isCompleted ? 'line-through' : 'none',
              color: isCompleted ? 'var(--text-muted)' : 'var(--text-primary)',
              overflow: 'hidden', textOverflow: 'ellipsis', whiteSpace: 'nowrap',
            }}>
              {exercise.name}
            </span>
            {isCompleted && (
              <span style={{
                fontSize: 10, fontWeight: 700, padding: '2px 6px',
                borderRadius: 9999, background: 'var(--success-dim)',
                color: 'var(--success)', border: '1px solid rgba(34,197,94,0.3)',
                flexShrink: 0,
              }}>DONE</span>
            )}
          </div>
          <div style={{ display: 'flex', alignItems: 'center', gap: 8 }}>
            <span style={{ fontSize: 12, color: 'var(--text-muted)' }}>
              {exercise.target_sets}×{exercise.target_reps} @ {exercise.target_weight}{exercise.unit}
            </span>
            {prevSummary && (
              <span style={{
                fontSize: 11, color: 'var(--accent)',
                background: 'var(--accent-dim)',
                padding: '1px 6px', borderRadius: 9999,
                fontWeight: 500,
              }}>
                ↑ {prevSummary}
              </span>
            )}
          </div>
        </div>

        {/* Progress ring + menu */}
        <div style={{ display: 'flex', alignItems: 'center', gap: 4, flexShrink: 0 }}>
          {loggedSets.length > 0 && (
            <div style={{ position: 'relative', width: 36, height: 36 }}>
              <svg width={36} height={36} style={{ transform: 'rotate(-90deg)' }}>
                <circle cx={18} cy={18} r={14} fill="none" stroke="var(--surface-3)" strokeWidth={3} />
                <circle
                  cx={18} cy={18} r={14} fill="none"
                  stroke={isCompleted ? 'var(--success)' : 'var(--accent)'}
                  strokeWidth={3}
                  strokeDasharray={`${2 * Math.PI * 14}`}
                  strokeDashoffset={`${2 * Math.PI * 14 * (1 - progress)}`}
                  strokeLinecap="round"
                  style={{ transition: 'stroke-dashoffset 0.4s ease' }}
                />
              </svg>
              <span style={{
                position: 'absolute', inset: 0,
                display: 'flex', alignItems: 'center', justifyContent: 'center',
                fontSize: 10, fontWeight: 700,
                color: isCompleted ? 'var(--success)' : 'var(--text-primary)',
              }}>
                {completedSets}/{totalSets}
              </span>
            </div>
          )}

          {/* Menu button */}
          <div style={{ position: 'relative' }}>
            <button
              id={`exercise-menu-${exercise.id}`}
              onClick={e => { e.stopPropagation(); setMenuOpen(v => !v) }}
              style={{
                width: 32, height: 32, borderRadius: 8,
                background: 'transparent',
                border: 'none',
                display: 'flex', alignItems: 'center', justifyContent: 'center',
                cursor: 'pointer', color: 'var(--text-muted)',
                transition: 'background 0.15s',
              }}
              onMouseEnter={e => (e.currentTarget.style.background = 'var(--surface-2)')}
              onMouseLeave={e => (e.currentTarget.style.background = 'transparent')}
            >
              <MoreVertical size={16} />
            </button>
            {menuOpen && (
              <div
                style={{
                  position: 'absolute', right: 0, top: '100%', marginTop: 4,
                  background: 'var(--surface-2)', border: '1px solid var(--border)',
                  borderRadius: 'var(--radius)', zIndex: 50,
                  minWidth: 140, overflow: 'hidden',
                  animation: 'slideDown 0.15s ease',
                }}
                onClick={e => e.stopPropagation()}
              >
                <Link
                  href={`/exercise/${exercise.id}`}
                  style={{
                    display: 'flex', alignItems: 'center', gap: 8,
                    padding: '10px 14px', fontSize: 13, color: 'var(--text-secondary)',
                    textDecoration: 'none', transition: 'background 0.1s',
                  }}
                  onMouseEnter={e => (e.currentTarget.style.background = 'var(--surface-3)')}
                  onMouseLeave={e => (e.currentTarget.style.background = 'transparent')}
                  onClick={() => setMenuOpen(false)}
                >
                  <ChartLine size={14} /> Progress
                </Link>
                <button
                  style={{
                    display: 'flex', alignItems: 'center', gap: 8,
                    padding: '10px 14px', fontSize: 13, color: 'var(--text-secondary)',
                    background: 'none', border: 'none', cursor: 'pointer', width: '100%',
                    transition: 'background 0.1s',
                  }}
                  onMouseEnter={e => (e.currentTarget.style.background = 'var(--surface-3)')}
                  onMouseLeave={e => (e.currentTarget.style.background = 'transparent')}
                  onClick={() => { setMenuOpen(false); onEdit() }}
                >
                  <Pencil size={14} /> Edit
                </button>
                <button
                  style={{
                    display: 'flex', alignItems: 'center', gap: 8,
                    padding: '10px 14px', fontSize: 13, color: '#ef4444',
                    background: 'none', border: 'none', cursor: 'pointer', width: '100%',
                    transition: 'background 0.1s',
                  }}
                  onMouseEnter={e => (e.currentTarget.style.background = 'rgba(239,68,68,0.08)')}
                  onMouseLeave={e => (e.currentTarget.style.background = 'transparent')}
                  onClick={() => { setMenuOpen(false); onDelete() }}
                >
                  <Trash2 size={14} /> Delete
                </button>
              </div>
            )}
          </div>

          <div style={{ color: 'var(--text-muted)' }}>
            {expanded ? <ChevronUp size={18} /> : <ChevronDown size={18} />}
          </div>
        </div>
      </div>

      {/* Progress bar */}
      {loggedSets.length > 0 && (
        <div className="progress-bar" style={{ margin: '0 16px', marginTop: -4, marginBottom: 0 }}>
          <div className="progress-bar-fill" style={{ width: `${progress * 100}%` }} />
        </div>
      )}

      {/* Expanded set rows */}
      {expanded && (
        <div style={{ padding: '8px 16px 16px', animation: 'slideDown 0.2s ease' }}>
          {/* Previous performance banner */}
          {prevSummary && previousDate && (
            <div style={{
              padding: '8px 12px',
              background: 'var(--accent-dim)',
              border: '1px solid var(--border)',
              borderRadius: 'var(--radius-sm)',
              marginBottom: 12,
              display: 'flex', alignItems: 'center', gap: 8,
            }}>
              <Clock size={14} color="var(--accent)" />
              <span style={{ fontSize: 12, color: 'var(--text-secondary)' }}>
                Last session ({formatDate(previousDate)}):
              </span>
              <span style={{ fontSize: 12, fontWeight: 700, color: 'var(--accent)' }}>
                {prevSummary}
              </span>
            </div>
          )}

          {/* Notes */}
          {exercise.notes && (
            <p style={{ fontSize: 12, color: 'var(--text-muted)', marginBottom: 12, lineHeight: 1.6, fontStyle: 'italic' }}>
              📋 {exercise.notes}
            </p>
          )}

          {/* Set rows */}
          {loggedSets.length === 0 && initializingSession ? (
            <div style={{ textAlign: 'center', padding: 20, color: 'var(--text-muted)' }}>
              Initializing...
            </div>
          ) : (
            loggedSets.map((set, idx) => (
              <SetRow
                key={set.id}
                set={set}
                setNumber={set.set_number}
                previousSet={previousSets[idx] ?? null}
                onUpdated={onUpdated}
              />
            ))
          )}

          {/* Rest timer hint */}
          {exercise.rest_seconds && (
            <div style={{ marginTop: 10, display: 'flex', alignItems: 'center', gap: 6 }}>
              <Clock size={12} color="var(--text-muted)" />
              <span style={{ fontSize: 11, color: 'var(--text-muted)' }}>
                Rest: {exercise.rest_seconds}s between sets
              </span>
            </div>
          )}
        </div>
      )}
    </div>
  )
}
