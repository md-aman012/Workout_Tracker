'use client'

import { useState } from 'react'
import { Check, Minus, Plus } from 'lucide-react'
import { createClient } from '@/lib/supabase/client'
import type { LoggedSet } from '@/lib/types'

interface Props {
  set: LoggedSet
  setNumber: number
  previousSet?: { reps: number | null; weight: number | null } | null
  onUpdated: () => void
}

function Stepper({
  value, onChange, step = 1, min = 0, label, suffix = ''
}: {
  value: number; onChange: (v: number) => void; step?: number; min?: number; label: string; suffix?: string
}) {
  return (
    <div style={{ display: 'flex', flexDirection: 'column', alignItems: 'center', gap: 4 }}>
      <span style={{ fontSize: 10, fontWeight: 600, letterSpacing: '0.05em', color: 'var(--text-muted)', textTransform: 'uppercase' }}>
        {label}
      </span>
      <div className="stepper">
        <button
          type="button"
          id={`stepper-dec-${label}`}
          onClick={() => onChange(Math.max(min, value - step))}
        >
          <Minus size={14} />
        </button>
        <input
          type="number"
          value={value === 0 ? '' : value}
          onChange={e => onChange(e.target.value === '' ? 0 : Number(e.target.value))}
          min={min}
          step={step}
          placeholder="0"
          aria-label={label}
        />
        <button
          type="button"
          id={`stepper-inc-${label}`}
          onClick={() => onChange(value + step)}
        >
          <Plus size={14} />
        </button>
      </div>
      {suffix && (
        <span style={{ fontSize: 10, color: 'var(--text-muted)', fontWeight: 500 }}>{suffix}</span>
      )}
    </div>
  )
}

export default function SetRow({ set, setNumber, previousSet, onUpdated }: Props) {
  const supabase = createClient()
  const [reps, setReps] = useState<number>(set.reps ?? (previousSet?.reps ?? 8))
  const [weight, setWeight] = useState<number>(set.weight ?? (previousSet?.weight ?? 0))
  const [completed, setCompleted] = useState(set.completed)
  const [saving, setSaving] = useState(false)

  async function toggleComplete() {
    setSaving(true)
    const newCompleted = !completed
    setCompleted(newCompleted)
    await supabase
      .from('logged_sets')
      .update({ reps, weight, unit: set.unit, completed: newCompleted })
      .eq('id', set.id)
    setSaving(false)
    onUpdated()
  }

  async function handleBlur() {
    await supabase
      .from('logged_sets')
      .update({ reps, weight })
      .eq('id', set.id)
  }

  return (
    <div
      style={{
        display: 'flex',
        alignItems: 'center',
        gap: 12,
        padding: '10px 0',
        borderBottom: '1px solid var(--border)',
        opacity: completed ? 0.65 : 1,
        transition: 'opacity 0.2s',
        animation: 'fadeIn 0.2s ease',
      }}
    >
      {/* Set number */}
      <div style={{
        width: 28, height: 28, borderRadius: 8,
        background: completed ? 'var(--success-dim)' : 'var(--surface-3)',
        border: `1px solid ${completed ? 'var(--success)' : 'var(--border)'}`,
        display: 'flex', alignItems: 'center', justifyContent: 'center',
        fontSize: 12, fontWeight: 700,
        color: completed ? 'var(--success)' : 'var(--text-muted)',
        flexShrink: 0,
        transition: 'all 0.2s',
      }}>
        {setNumber}
      </div>

      {/* Inputs */}
      <div style={{ flex: 1, display: 'flex', gap: 8, justifyContent: 'center' }}>
        <Stepper
          value={reps}
          onChange={v => { setReps(v); }}
          min={0}
          step={1}
          label="Reps"
          suffix={previousSet?.reps != null ? `prev: ${previousSet.reps}` : ''}
        />
        <div style={{ width: 1, background: 'var(--border)', alignSelf: 'stretch', margin: '4px 4px' }} />
        <Stepper
          value={weight}
          onChange={v => { setWeight(v); }}
          min={0}
          step={2.5}
          label={`Weight (${set.unit})`}
          suffix={previousSet?.weight != null ? `prev: ${previousSet.weight}` : ''}
        />
      </div>

      {/* Complete toggle */}
      <button
        id={`set-complete-${set.id}`}
        onClick={toggleComplete}
        onBlur={handleBlur}
        disabled={saving}
        style={{
          width: 38, height: 38,
          borderRadius: 10,
          border: `2px solid ${completed ? 'var(--success)' : 'var(--border-2)'}`,
          background: completed ? 'var(--success)' : 'transparent',
          display: 'flex', alignItems: 'center', justifyContent: 'center',
          cursor: 'pointer',
          transition: 'all 0.2s',
          flexShrink: 0,
          color: completed ? 'white' : 'var(--text-muted)',
          animation: completed ? 'check-pop 0.3s ease' : 'none',
        }}
      >
        <Check size={18} strokeWidth={3} />
      </button>
    </div>
  )
}
