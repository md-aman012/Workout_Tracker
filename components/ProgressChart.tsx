'use client'

import {
  LineChart, Line, XAxis, YAxis, CartesianGrid,
  Tooltip, ResponsiveContainer, ReferenceLine, Area, AreaChart,
} from 'recharts'
import type { ExerciseHistory } from '@/lib/types'
import { formatDate } from '@/lib/utils'

interface Props {
  history: ExerciseHistory[]
  unit: string
}

const CustomTooltip = ({ active, payload, label }: {
  active?: boolean; payload?: { value: number }[]; label?: string
}) => {
  if (active && payload && payload.length) {
    return (
      <div style={{
        background: 'var(--surface-2)',
        border: '1px solid var(--border)',
        borderRadius: 'var(--radius-sm)',
        padding: '8px 12px',
        fontSize: 12,
      }}>
        <p style={{ color: 'var(--text-muted)', marginBottom: 4 }}>{label}</p>
        <p style={{ color: 'var(--accent)', fontWeight: 700 }}>{payload[0].value} kg</p>
      </div>
    )
  }
  return null
}

export default function ProgressChart({ history, unit }: Props) {
  if (history.length < 2) {
    return (
      <div style={{
        height: 160, display: 'flex', alignItems: 'center', justifyContent: 'center',
        color: 'var(--text-muted)', fontSize: 13,
        background: 'var(--surface-2)', borderRadius: 'var(--radius)',
        border: '1px solid var(--border)',
      }}>
        Log at least 2 sessions to see your progress chart
      </div>
    )
  }

  const data = history.map(h => ({
    date: formatDate(h.session_date),
    weight: h.max_weight,
    volume: Math.round(h.total_volume),
  }))

  return (
    <div>
      <p style={{ fontSize: 11, fontWeight: 600, letterSpacing: '0.06em', color: 'var(--text-muted)', textTransform: 'uppercase', marginBottom: 12 }}>
        Max Weight ({unit}) Over Time
      </p>
      <ResponsiveContainer width="100%" height={180}>
        <AreaChart data={data} margin={{ top: 4, right: 4, left: -20, bottom: 0 }}>
          <defs>
            <linearGradient id="weightGrad" x1="0" y1="0" x2="0" y2="1">
              <stop offset="5%" stopColor="#6c63ff" stopOpacity={0.3} />
              <stop offset="95%" stopColor="#6c63ff" stopOpacity={0} />
            </linearGradient>
          </defs>
          <CartesianGrid stroke="var(--border)" strokeDasharray="3 3" vertical={false} />
          <XAxis
            dataKey="date"
            tick={{ fill: 'var(--text-muted)', fontSize: 10 }}
            axisLine={false}
            tickLine={false}
          />
          <YAxis
            tick={{ fill: 'var(--text-muted)', fontSize: 10 }}
            axisLine={false}
            tickLine={false}
          />
          <Tooltip content={<CustomTooltip />} />
          <Area
            type="monotone"
            dataKey="weight"
            stroke="#6c63ff"
            strokeWidth={2.5}
            fill="url(#weightGrad)"
            dot={{ fill: '#6c63ff', r: 4, strokeWidth: 0 }}
            activeDot={{ r: 6, fill: '#8b83ff', strokeWidth: 2, stroke: 'var(--bg)' }}
          />
        </AreaChart>
      </ResponsiveContainer>
    </div>
  )
}
