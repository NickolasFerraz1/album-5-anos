export interface Together {
  years: number
  months: number
  days: number
  totalDays: number
  hours: number
  minutes: number
  seconds: number
}

/** Tempo juntos desde startDate (YYYY-MM-DD, meia-noite local). */
export function together(startDate: string, now = new Date()): Together {
  const [y, m, d] = startDate.split('-').map(Number)
  const start = new Date(y, (m || 1) - 1, d || 1)
  let years = now.getFullYear() - start.getFullYear()
  let months = now.getMonth() - start.getMonth()
  let days = now.getDate() - start.getDate()
  if (days < 0) {
    months -= 1
    days += new Date(now.getFullYear(), now.getMonth(), 0).getDate()
  }
  if (months < 0) {
    years -= 1
    months += 12
  }
  const diff = Math.max(0, now.getTime() - start.getTime())
  return {
    years: Math.max(0, years),
    months: Math.max(0, months),
    days: Math.max(0, days),
    totalDays: Math.floor(diff / 86400000),
    hours: now.getHours(),
    minutes: now.getMinutes(),
    seconds: now.getSeconds(),
  }
}

export function formatDateBR(iso: string | null | undefined): string {
  if (!iso) return ''
  const [y, m, d] = iso.split('-')
  return `${d}/${m}/${y}`
}

export function plural(n: number, one: string, many: string) {
  return `${n} ${n === 1 ? one : many}`
}
