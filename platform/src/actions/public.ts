'use server'
import { headers } from 'next/headers'
import { createConcern } from '@/lib/concerns'
import { processPhotos } from '@/lib/concernPhotos'
import { deliverOutbox } from '@/jobs/tasks'
import { getClient } from '@/lib/payload'
import { clientKey, rateLimit } from '@/lib/ratelimit'
import { subscribe } from '@/lib/subscriptions'

export type FormState = { status: 'idle' } | { status: 'error'; message: string; errors?: { field: string; message: string }[]; values?: Record<string, string> } | { status: 'ok'; message: string; reference?: string; routedTo?: string[] }

export async function subscribeAction(_p: FormState, form: FormData): Promise<FormState> {
  const payload = await getClient()
  if (!(await rateLimit(payload, 'subscribe', clientKey(await headers()), Number(process.env.RATE_LIMIT_SUBSCRIBE_PER_HOUR ?? 10), 3600)).allowed) return { status: 'error', message: 'Too many requests. Please try again later.' }
  const r = await subscribe(payload, { email: form.get('email'), topicType: form.get('topicType'), topicId: form.get('topicId') || '*' })
  return r.ok ? { status: 'ok', message: 'Check your email for a confirmation link. Nothing will be sent until you confirm.' } : { status: 'error', message: r.error }
}

export async function concernAction(_p: FormState, form: FormData): Promise<FormState> {
  const payload = await getClient()
  if (!(await rateLimit(payload, 'concern', clientKey(await headers()), Number(process.env.RATE_LIMIT_CONCERNS_PER_HOUR ?? 5), 3600)).allowed) return { status: 'error', message: 'Too many submissions from this connection. Please call City Hall.' }
  const files = form.getAll('photos').filter((f): f is File => f instanceof File && f.size > 0)
  const photos = await processPhotos(files)
  const fields = Object.fromEntries([...form.entries()].filter(([k]) => k !== 'photos'))
  const r = photos.ok ? await createConcern(payload, fields, photos.photos) : { ok: false as const, errors: [{ field: 'photos', message: photos.message }] }
  if (!r.ok) {
    // Echo back what the resident typed so nothing is lost (never echo the honeypot).
    const values = Object.fromEntries(['category', 'locationText', 'ward', 'description', 'contactName', 'contactEmail', 'contactPhone'].map((k) => [k, String(form.get(k) ?? '').slice(0, 4000)]))
    return { status: 'error', message: 'Please fix the highlighted fields.', errors: r.errors, values }
  }
  // Send now (the hosted site has no background worker); a failed send stays in the outbox for the worker to retry.
  const sent = r.dedupeKey ? (await deliverOutbox(payload, 1, r.dedupeKey)).sent > 0 : false
  return { status: 'ok', reference: r.reference, routedTo: r.routedTo,
    message: sent ? 'Your report was emailed to:' : r.dedupeKey ? 'Your report was saved and is queued to be emailed to:' : 'Your report was saved for City staff.' }
}
