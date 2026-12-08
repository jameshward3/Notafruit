import { describe, expect, it } from 'vitest'
import { addDays, serviceStatus } from '@/lib/cityServices'
import { blockLabel, phoneDigits } from '@/lib/concerns'
import { maskReference } from '@/lib/requests311'

// Payload stores a date-only pick as midnight New York time, in UTC.
const d = (ymd: string) => `${ymd}T05:00:00.000Z`
const settings = {
  sweepingDays: ['tue', 'thu'],
  schoolYearStart: d('2026-09-08'), schoolYearEnd: d('2027-06-22'),
  holidays: [{ date: d('2026-12-25'), name: 'Christmas Day', trash: 'no_collection', sweeping: 'suspended', schools: 'closed' }],
  overrides: [{ service: 'trash', status: 'delayed', from: d('2026-12-16'), until: d('2026-12-17'), message: 'Snow emergency' }],
}

describe('311 service status', () => {
  it('uses the regular schedule on an ordinary day', () => {
    expect(serviceStatus(settings, 'trash', '2026-12-08').status).toBe('on_schedule')
    expect(serviceStatus(settings, 'sweeping', '2026-12-08').status).toBe('in_effect') // Tuesday
    expect(serviceStatus(settings, 'sweeping', '2026-12-09').status).toBe('not_scheduled') // Wednesday
    expect(serviceStatus(settings, 'schools', '2026-12-08').status).toBe('open')
  })
  it('applies holiday rules on the date', () => {
    expect(serviceStatus(settings, 'trash', '2026-12-25')).toMatchObject({ status: 'no_collection', reason: 'Christmas Day' })
    expect(serviceStatus(settings, 'trash', '2026-12-25').reasonKey).toBeUndefined() // staff-entered holiday name, shown as entered
    expect(serviceStatus(settings, 'sweeping', '2026-12-25').status).toBe('suspended')
    expect(serviceStatus(settings, 'schools', '2026-12-25').status).toBe('closed')
  })
  it('lets an override win, inclusive of both end dates', () => {
    expect(serviceStatus(settings, 'trash', '2026-12-16')).toMatchObject({ status: 'delayed', message: 'Snow emergency' })
    expect(serviceStatus(settings, 'trash', '2026-12-17').status).toBe('delayed')
    expect(serviceStatus(settings, 'trash', '2026-12-18').status).toBe('on_schedule')
    expect(serviceStatus(settings, 'schools', '2026-12-16').status).toBe('open') // override was for trash only
  })
  it('closes schools on weekends and outside the school year, and admits when it does not know', () => {
    expect(serviceStatus(settings, 'schools', '2026-12-12').status).toBe('closed') // Saturday
    expect(serviceStatus(settings, 'schools', '2027-07-06')).toMatchObject({ reason: 'Outside the school year', reasonKey: 'outside_year' })
    expect(serviceStatus({}, 'schools', '2026-12-08').status).toBe('unknown')
    expect(serviceStatus({}, 'sweeping', '2026-12-08').status).toBe('see_signs')
  })
  it('adds days across month ends', () => expect(addDays('2026-12-31', 1)).toBe('2027-01-01'))
})

describe('311 privacy helpers', () => {
  it('reduces addresses to the block and never keeps the house number', () => {
    expect(blockLabel('349 Fairview Avenue')).toBe('300 block of Fairview Avenue')
    expect(blockLabel('29 North Day Street, Orange NJ')).toBe('1–99 block of North Day Street')
    expect(blockLabel('Main St & Day St')).toBe('Main St & Day St')
    expect(blockLabel('behind the house of my neighbor John at number 12')).toBeNull()
  })
  it('normalizes phones and masks references', () => {
    expect(phoneDigits('+1 (973) 555-0100')).toBe('9735550100')
    expect(maskReference('OR-20261208-ABCDFP')).toBe('OR-20261208-••••FP')
  })
})
