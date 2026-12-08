export type RentalPeriod = {
  startDate: string
  endDate: string
}

function nextCalendarDate(value: string) {
  const date = new Date(`${value}T00:00:00.000Z`)
  date.setUTCDate(date.getUTCDate() + 1)
  return date.toISOString().slice(0, 10)
}

export function maximumConcurrentRentals(periods: RentalPeriod[]) {
  const events = new Map<string, number>()

  for (const period of periods) {
    events.set(period.startDate, (events.get(period.startDate) ?? 0) + 1)
    const afterEnd = nextCalendarDate(period.endDate)
    events.set(afterEnd, (events.get(afterEnd) ?? 0) - 1)
  }

  let active = 0
  let maximum = 0
  for (const date of Array.from(events.keys()).sort()) {
    active += events.get(date) ?? 0
    maximum = Math.max(maximum, active)
  }

  return maximum
}
