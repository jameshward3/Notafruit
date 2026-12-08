'use server'
import { headers } from 'next/headers'
import { phoneDigits } from '@/lib/concerns'
import { getLocale } from '@/lib/i18n'
import { getClient } from '@/lib/payload'
import { t311 } from '@/lib/strings311'
import { clientKey, rateLimit } from '@/lib/ratelimit'
import { requestByReference, requestsByPhone } from '@/lib/requests311'

export type LookupState =
  | { status: 'idle' }
  | { status: 'error'; message: string; query?: string }
  | { status: 'reference'; request: NonNullable<Awaited<ReturnType<typeof requestByReference>>> }
  | { status: 'phone'; requests: Awaited<ReturnType<typeof requestsByPhone>> }

/** Look up by full reference number (full details) or by phone number (limited, masked references). */
export async function lookupRequest(_p: LookupState, form: FormData): Promise<LookupState> {
  const query = String(form.get('query') ?? '').trim().slice(0, 40)
  const payload = await getClient()
  const s = t311(await getLocale())
  if (!(await rateLimit(payload, 'lookup-311', clientKey(await headers()), 20, 3600)).allowed) return { status: 'error', message: s.errTooMany }
  if (/^OR-\d{8}-[A-Z0-9]{6}$/i.test(query)) {
    const request = await requestByReference(payload, query)
    return request ? { status: 'reference', request } : { status: 'error', message: s.errNoRef, query }
  }
  const digits = phoneDigits(query)
  if (digits.length === 10 && query.replace(/[\d\s().+-]/g, '') === '') {
    const requests = await requestsByPhone(payload, digits)
    return requests.length ? { status: 'phone', requests } : { status: 'error', message: s.errNoPhone, query }
  }
  return { status: 'error', message: s.errFormat, query }
}
