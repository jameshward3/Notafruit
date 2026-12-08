'use server'
import { headers } from 'next/headers'
import { phoneDigits } from '@/lib/concerns'
import { getClient } from '@/lib/payload'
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
  if (!(await rateLimit(payload, 'lookup-311', clientKey(await headers()), 20, 3600)).allowed) return { status: 'error', message: 'Too many lookups. Please try again later or call City Hall.' }
  if (/^OR-\d{8}-[A-Z0-9]{6}$/i.test(query)) {
    const request = await requestByReference(payload, query)
    return request ? { status: 'reference', request } : { status: 'error', message: 'No request has that reference number. Check it and try again.', query }
  }
  const digits = phoneDigits(query)
  if (digits.length === 10 && query.replace(/[\d\s().+-]/g, '') === '') {
    const requests = await requestsByPhone(payload, digits)
    return requests.length ? { status: 'phone', requests } : { status: 'error', message: 'No requests were filed with that phone number.', query }
  }
  return { status: 'error', message: 'Enter a reference number (like OR-20261208-ABC234) or a 10-digit phone number.', query }
}
