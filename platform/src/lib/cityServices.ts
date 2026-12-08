/**
 * Daily status of trash, alternate-side parking and schools, from the `city-services` global.
 * Precedence: an override covering the date > a holiday rule on the date > the regular schedule.
 * Pure (no imports with side effects) so it is unit-testable and safe to use in config.
 */
export const SERVICE_STATUSES = [
  { value: 'on_schedule', label: 'On schedule', tone: 'ok' },
  { value: 'delayed', label: 'Delayed one day', tone: 'warn' },
  { value: 'no_collection', label: 'No collection', tone: 'stop' },
  { value: 'in_effect', label: 'In effect', tone: 'ok' },
  { value: 'not_scheduled', label: 'Not in effect today', tone: 'off' },
  { value: 'suspended', label: 'Suspended', tone: 'warn' },
  { value: 'see_signs', label: 'Follow posted signs', tone: 'off' },
  { value: 'open', label: 'Open', tone: 'ok' },
  { value: 'closed', label: 'Closed', tone: 'stop' },
  { value: 'delayed_opening', label: 'Delayed opening', tone: 'warn' },
  { value: 'early_dismissal', label: 'Early dismissal', tone: 'warn' },
  { value: 'unknown', label: 'Check with the district', tone: 'off' },
] as const
export type ServiceStatus = (typeof SERVICE_STATUSES)[number]['value']
export type Service = 'trash' | 'sweeping' | 'schools'
export const SERVICE_LABELS: Record<Service, string> = { trash: 'Trash & recycling', sweeping: 'Alternate-side parking', schools: 'Schools' }

/** `reasonKey` names a built-in reason (translated in strings311 as rs_<key>); a holiday has none: its reason is the name staff entered. */
export type DayStatus = { status: ServiceStatus; label: string; tone: string; reason: string; reasonKey?: string; message?: string }
type Settings = {
  sweepingDays?: string[] | null
  schoolYearStart?: string | null
  schoolYearEnd?: string | null
  holidays?: { date: string; name: string; trash?: string | null; sweeping?: string | null; schools?: string | null }[] | null
  overrides?: { service: string; status: string; from: string; until: string; message?: string | null }[] | null
}

const WEEKDAYS = ['sun', 'mon', 'tue', 'wed', 'thu', 'fri', 'sat']
/** Civil date (YYYY-MM-DD) in America/New_York of a stored date value. */
const day = (v: string) => new Intl.DateTimeFormat('en-CA', { timeZone: 'America/New_York', year: 'numeric', month: '2-digit', day: '2-digit' }).format(new Date(v))
const weekday = (d: string) => WEEKDAYS[new Date(`${d}T12:00:00Z`).getUTCDay()]
const REASON_KEYS: Record<string, string> = {
  'City notice': 'notice', 'Regular schedule': 'regular', 'Regular rules': 'regular_rules', Weekend: 'weekend',
  'School calendar not entered': 'no_calendar', 'Outside the school year': 'outside_year', 'School day': 'school_day',
}
const make = (status: string, reason: string, message?: string | null, builtIn = true): DayStatus => {
  const s = SERVICE_STATUSES.find((x) => x.value === status) ?? SERVICE_STATUSES.find((x) => x.value === 'unknown')!
  return { status: s.value, label: s.label, tone: s.tone, reason, ...(builtIn ? { reasonKey: REASON_KEYS[reason] } : {}), ...(message ? { message } : {}) }
}

/** Status of one service on a civil date (YYYY-MM-DD). */
export function serviceStatus(settings: Settings, service: Service, date: string): DayStatus {
  const o = (settings.overrides ?? []).find((x) => x.service === service && day(x.from) <= date && date <= day(x.until))
  if (o) return make(o.status, 'City notice', o.message)
  const h = (settings.holidays ?? []).find((x) => day(x.date) === date)
  if (h?.[service]) return make(h[service]!, h.name, null, false)
  const wd = weekday(date)
  if (service === 'trash') return make('on_schedule', 'Regular schedule')
  if (service === 'sweeping') {
    const days = settings.sweepingDays ?? []
    if (!days.length) return make('see_signs', 'Regular rules')
    return days.includes(wd) ? make('in_effect', 'Regular schedule') : make('not_scheduled', 'Regular schedule')
  }
  if (wd === 'sat' || wd === 'sun') return make('closed', 'Weekend')
  if (!settings.schoolYearStart || !settings.schoolYearEnd) return make('unknown', 'School calendar not entered')
  if (date < day(settings.schoolYearStart) || date > day(settings.schoolYearEnd)) return make('closed', 'Outside the school year')
  return make('open', 'School day')
}

/** Civil date `offset` days after `date` (YYYY-MM-DD). */
export const addDays = (date: string, offset: number) => {
  const d = new Date(`${date}T12:00:00Z`)
  d.setUTCDate(d.getUTCDate() + offset)
  return d.toISOString().slice(0, 10)
}
