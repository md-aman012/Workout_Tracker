'use client'

import { useState, useEffect } from 'react'
import { X, Loader2 } from 'lucide-react'
import { CATEGORIES, type PlanExercise, type DayOfWeek } from '@/lib/types'
import { createClient } from '@/lib/supabase/client'
import { toast } from 'sonner'

interface Props {
  open: boolean
  onClose: () => void
  onSaved: () => void
  dayOfWeek: DayOfWeek
  editExercise?: PlanExercise | null
}

interface FormState {
  name: string
  category: string
  target_sets: number | string
  target_reps: string
  target_weight: number | string
  unit: 'kg' | 'lb'
  notes: string
  rest_seconds: number | string
}

const defaultForm: FormState = {
  name: '',
  category: '',
  target_sets: 3,
  target_reps: '8',
  target_weight: '',
  unit: 'kg',
  notes: '',
  rest_seconds: 90,
}

export default function AddExerciseModal({ open, onClose, onSaved, dayOfWeek, editExercise }: Props) {
  const supabase = createClient()
  const [form, setForm] = useState<FormState>(defaultForm)
  const [loading, setLoading] = useState(false)
  const isEdit = !!editExercise

  useEffect(() => {
    if (editExercise) {
      setForm({
        name: editExercise.name,
        category: editExercise.category ?? '',
        target_sets: editExercise.target_sets,
        target_reps: editExercise.target_reps,
        target_weight: editExercise.target_weight === 0 ? '' : editExercise.target_weight,
        unit: editExercise.unit,
        notes: editExercise.notes ?? '',
        rest_seconds: editExercise.rest_seconds ?? 90,
      })
    } else {
      setForm(defaultForm)
    }
  }, [editExercise, open])

  async function handleSave(e: React.FormEvent) {
    e.preventDefault()
    setLoading(true)
    const { data: { user } } = await supabase.auth.getUser()
    if (!user) return

    const payload = {
      name: form.name.trim(),
      category: form.category || null,
      target_sets: Number(form.target_sets) || 1,
      target_reps: form.target_reps.trim(),
      target_weight: form.target_weight === '' ? 0 : Number(form.target_weight),
      unit: form.unit,
      notes: form.notes.trim() || null,
      rest_seconds: form.rest_seconds === '' ? null : Number(form.rest_seconds),
    }

    let error
    if (isEdit && editExercise) {
      ;({ error } = await supabase.from('plan_exercises').update(payload).eq('id', editExercise.id))
    } else {
      const { data: existing } = await supabase
        .from('plan_exercises')
        .select('sort_order')
        .eq('user_id', user.id)
        .eq('day_of_week', dayOfWeek)
        .order('sort_order', { ascending: false })
        .limit(1)
      const nextOrder = (existing?.[0]?.sort_order ?? -1) + 1
      ;({ error } = await supabase.from('plan_exercises').insert({
        ...payload,
        user_id: user.id,
        day_of_week: dayOfWeek,
        sort_order: nextOrder,
      }))
    }

    setLoading(false)
    if (error) {
      toast.error(error.message)
    } else {
      toast.success(isEdit ? 'Exercise updated' : 'Exercise added!')
      onSaved()
      onClose()
    }
  }

  if (!open) return null

  return (
    <div
      style={{
        position: 'fixed', inset: 0, zIndex: 200,
        display: 'flex', alignItems: 'flex-end', justifyContent: 'center',
        background: 'rgba(0,0,0,0.7)',
        backdropFilter: 'blur(4px)',
      }}
      onClick={e => { if (e.target === e.currentTarget) onClose() }}
    >
      <div style={{
        width: '100%', maxWidth: 520,
        background: 'var(--surface)',
        border: '1px solid var(--border)',
        borderRadius: 'var(--radius-xl) var(--radius-xl) 0 0',
        padding: 24,
        animation: 'slideUp 0.3s ease',
        maxHeight: '90vh',
        overflowY: 'auto',
      }}
        className="desktop-modal-center"
      >
        <style>{`
          @media (min-width: 641px) {
            .desktop-modal-center {
              border-radius: var(--radius-xl) !important;
              margin-bottom: 0 !important;
            }
          }
        `}</style>

        {/* Header */}
        <div style={{ display: 'flex', alignItems: 'center', justifyContent: 'space-between', marginBottom: 24 }}>
          <h2 style={{ fontSize: 18, fontWeight: 700 }}>{isEdit ? 'Edit Exercise' : 'Add Exercise'}</h2>
          <button
            onClick={onClose}
            style={{
              width: 32, height: 32, borderRadius: 8,
              background: 'var(--surface-2)', border: 'none',
              display: 'flex', alignItems: 'center', justifyContent: 'center',
              cursor: 'pointer', color: 'var(--text-muted)',
            }}
          >
            <X size={16} />
          </button>
        </div>

        <form onSubmit={handleSave} style={{ display: 'flex', flexDirection: 'column', gap: 16 }}>
          {/* Name */}
          <div>
            <label style={{ fontSize: 13, fontWeight: 500, color: 'var(--text-secondary)', marginBottom: 6, display: 'block' }}>
              Exercise name *
            </label>
            <input
              id="exercise-name"
              className="input"
              placeholder="e.g. Bench Press"
              value={form.name}
              onChange={e => setForm(f => ({ ...f, name: e.target.value }))}
              required
              autoFocus
            />
          </div>

          {/* Category */}
          <div>
            <label style={{ fontSize: 13, fontWeight: 500, color: 'var(--text-secondary)', marginBottom: 6, display: 'block' }}>
              Category
            </label>
            <select
              id="exercise-category"
              className="input"
              value={form.category}
              onChange={e => setForm(f => ({ ...f, category: e.target.value }))}
              style={{ appearance: 'none' }}
            >
              <option value="">— None —</option>
              {CATEGORIES.map(c => <option key={c} value={c}>{c}</option>)}
            </select>
          </div>

          {/* Sets / Reps / Weight in a row */}
          <div style={{ display: 'grid', gridTemplateColumns: '1fr 1fr 1fr', gap: 12 }}>
            <div>
              <label style={{ fontSize: 13, fontWeight: 500, color: 'var(--text-secondary)', marginBottom: 6, display: 'block' }}>
                Sets
              </label>
              <input
                id="target-sets"
                type="number"
                className="input"
                style={{ textAlign: 'center' }}
                min={1} max={20}
                value={form.target_sets}
                onFocus={e => e.target.select()}
                onChange={e => setForm(f => ({ ...f, target_sets: e.target.value }))}
                required
              />
            </div>
            <div>
              <label style={{ fontSize: 13, fontWeight: 500, color: 'var(--text-secondary)', marginBottom: 6, display: 'block' }}>
                Reps
              </label>
              <input
                id="target-reps"
                className="input"
                style={{ textAlign: 'center' }}
                placeholder="8-10"
                value={form.target_reps}
                onFocus={e => e.target.select()}
                onChange={e => setForm(f => ({ ...f, target_reps: e.target.value }))}
                required
              />
            </div>
            <div>
              <label style={{ fontSize: 13, fontWeight: 500, color: 'var(--text-secondary)', marginBottom: 6, display: 'block' }}>
                Weight
              </label>
              <input
                id="target-weight"
                type="number"
                className="input"
                style={{ textAlign: 'center' }}
                min={0} step={0.5}
                placeholder="0"
                value={form.target_weight}
                onFocus={e => e.target.select()}
                onChange={e => setForm(f => ({ ...f, target_weight: e.target.value }))}
              />
            </div>
          </div>

          {/* Unit + Rest */}
          <div style={{ display: 'grid', gridTemplateColumns: '1fr 1fr', gap: 12 }}>
            <div>
              <label style={{ fontSize: 13, fontWeight: 500, color: 'var(--text-secondary)', marginBottom: 6, display: 'block' }}>
                Unit
              </label>
              <select
                id="exercise-unit"
                className="input"
                value={form.unit}
                onChange={e => setForm(f => ({ ...f, unit: e.target.value as 'kg' | 'lb' }))}
                style={{ appearance: 'none' }}
              >
                <option value="kg">kg</option>
                <option value="lb">lb</option>
              </select>
            </div>
            <div>
              <label style={{ fontSize: 13, fontWeight: 500, color: 'var(--text-secondary)', marginBottom: 6, display: 'block' }}>
                Rest (seconds)
              </label>
              <input
                id="rest-seconds"
                type="number"
                className="input"
                style={{ textAlign: 'center' }}
                min={0} step={15} max={600}
                placeholder="90"
                value={form.rest_seconds}
                onFocus={e => e.target.select()}
                onChange={e => setForm(f => ({ ...f, rest_seconds: e.target.value }))}
              />
            </div>
          </div>

          {/* Notes */}
          <div>
            <label style={{ fontSize: 13, fontWeight: 500, color: 'var(--text-secondary)', marginBottom: 6, display: 'block' }}>
              Notes (optional)
            </label>
            <textarea
              id="exercise-notes"
              className="input"
              rows={2}
              placeholder="e.g. Keep elbows tucked"
              value={form.notes}
              onChange={e => setForm(f => ({ ...f, notes: e.target.value }))}
              style={{ resize: 'vertical', lineHeight: 1.5 }}
            />
          </div>

          {/* Actions */}
          <div style={{ display: 'flex', gap: 12, marginTop: 8 }}>
            <button
              type="button"
              className="btn btn-ghost"
              style={{ flex: 1, height: 48 }}
              onClick={onClose}
            >
              Cancel
            </button>
            <button
              type="submit"
              className="btn btn-primary"
              style={{ flex: 2, height: 48 }}
              disabled={loading}
            >
              {loading ? <Loader2 size={18} className="animate-spin" /> : isEdit ? 'Save changes' : 'Add exercise'}
            </button>
          </div>
        </form>
      </div>
    </div>
  )
}
