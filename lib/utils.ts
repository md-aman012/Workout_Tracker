import { type ClassValue, clsx } from 'clsx'
import { twMerge } from 'tailwind-merge'
import { DAY_NAMES, DAY_ABBR, type DayOfWeek } from './types'

export function cn(...inputs: ClassValue[]) {
  return twMerge(clsx(inputs))
}

export function getDayName(day: DayOfWeek) {
  return DAY_NAMES[day]
}

export function getDayAbbr(day: DayOfWeek) {
  return DAY_ABBR[day]
}

export function getTodayDayOfWeek(): DayOfWeek {
  // JS: 0=Sun, 1=Mon ... 6=Sat → convert to 0=Mon ... 6=Sun
  const jsDay = new Date().getDay()
  return ((jsDay + 6) % 7) as DayOfWeek
}

export function formatDate(dateStr: string): string {
  const date = new Date(dateStr)
  return date.toLocaleDateString('en-GB', {
    weekday: 'short',
    day: 'numeric',
    month: 'short',
  })
}

export function getTodayDateStr(): string {
  const now = new Date()
  const yyyy = now.getFullYear()
  const mm = String(now.getMonth() + 1).padStart(2, '0')
  const dd = String(now.getDate()).padStart(2, '0')
  return `${yyyy}-${mm}-${dd}`
}

export function formatWeight(weight: number | null, unit: string): string {
  if (weight === null || weight === 0) return '—'
  return `${weight}${unit}`
}

export function calcVolume(sets: { reps: number | null; weight: number | null }[]): number {
  return sets.reduce((sum, s) => sum + ((s.reps ?? 0) * (s.weight ?? 0)), 0)
}

export function categoryColor(category: string | null): string {
  const map: Record<string, string> = {
    Chest: '#f97316',
    Back: '#3b82f6',
    Shoulders: '#a855f7',
    Arms: '#ec4899',
    Legs: '#22c55e',
    Core: '#eab308',
    Cardio: '#ef4444',
    'Full Body': '#6c63ff',
    Other: '#6b7280',
  }
  return category ? (map[category] ?? '#6b7280') : '#6b7280'
}
