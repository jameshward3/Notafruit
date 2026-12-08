'use server'
import { headers } from 'next/headers'
import { createConcern, routedSummary, type ResidentEmail } from '@/lib/concerns'
import { emailToken, recordResidentEmail, verifyEmailToken } from '@/lib/residentNotify'
import { fmt, getLocale, t, wardName } from '@/lib/i18n'
import { t311 } from '@/lib/strings311'
import { processPhotos } from '@/lib/concernPhotos'
import { deliverOutbox } from '@/jobs/tasks'
import { getClient } from '@/lib/payload'
import { clientKey, rateLimit } from '@/lib/ratelimit'
import { subscribe } from '@/lib/subscriptions'

export type FormState = { status: 'idle' } | { status: 'error'; message: string; errors?: { field: string; message: string }[]; values?: Record<string, string> } | { status: 'ok'; message: string; reference?: string; routedTo?: string[]; updates?: boolean; email?: ResidentEmail; photoUrls?: string[]; token?: string }

export async function subscribeAction(_p: FormState, form: FormData): Promise<FormState> {
  const payload = await getClient()
  if (!(await rateLimit(payload, 'subscribe', clientKey(await headers()), Number(process.env.RATE_LIMIT_SUBSCRIBE_PER_HOUR ?? 10), 3600)).allowed) return { status: 'error', message: 'Too many requests. Please try again later.' }
  const r = await subscribe(payload, { email: form.get('email'), topicType: form.get('topicType'), topicId: form.get('topicId') || '*' })
  return r.ok ? { status: 'ok', message: 'Check your email for a confirmation link. Nothing will be sent until you confirm.' } : { status: 'error', message: r.error }
}

export async function concernAction(_p: FormState, form: FormData): Promise<FormState> {
  const payload = await getClient()
  const locale = await getLocale()
  const s = t311(locale)
  if (!(await rateLimit(payload, 'concern', clientKey(await headers()), Number(process.env.RATE_LIMIT_CONCERNS_PER_HOUR ?? 5), 3600)).allowed) return { status: 'error', message: s.tooManySubmissions }
  const files = form.getAll('photos').filter((f): f is File => f instanceof File && f.size > 0)
  const photos = await processPhotos(files)
  const fields = Object.fromEntries([...form.entries()].filter(([k]) => k !== 'photos'))
  const r = photos.ok ? await createConcern(payload, fields, photos.photos)
    : { ok: false as const, errors: [{ field: 'photos', message: fmt((s as any)[`err_${photos.code}`], { name: photos.name ?? '' }) }] }
  if (!r.ok) {
    // Echo back what the resident typed so nothing is lost (never echo the honeypot).
    const values = Object.fromEntries(['category', 'locationText', 'ward', 'description', 'contactName', 'contactEmail', 'contactPhone', 'notifyEmail', 'notifySms', 'pinLng', 'pinLat'].map((k) => [k, String(form.get(k) ?? '').slice(0, 4000)]))
    const errors = r.errors.map((e) => ({ field: e.field, message: e.field === 'photos' ? e.message : ((s as any)[`err_${e.field}`] ?? e.message) }))
    return { status: 'error', message: s.fixFields, errors, values }
  }
  // The resident sends the report from their own email; only the optional receipts are sent by the site.
  await deliverOutbox(payload, 2, r.dedupeKey)
  const ws = t(locale)
  return { status: 'ok', reference: r.reference, updates: fields.notifyEmail === 'on' || fields.notifySms === 'on',
    email: r.email, photoUrls: r.photoUrls, token: emailToken(r.reference),
    routedTo: routedSummary(r.route, r.ward, { routedWard: s.routedWard, routedAtLarge: s.routedAtLarge, wardLabel: (w) => wardName(ws, w) }),
    message: r.email.to.length ? s.emailReady : s.savedOnly }
}

/** What the resident did with the prepared email (opened it, copied it, or says they sent it). */
export async function residentEmailAction(reference: string, token: string, event: 'mail_app' | 'gmail' | 'outlook' | 'copied' | 'sent') {
  if (!['mail_app', 'gmail', 'outlook', 'copied', 'sent'].includes(event) || !verifyEmailToken(String(reference), String(token))) return { ok: false }
  return { ok: await recordResidentEmail(await getClient(), reference, event) }
}
