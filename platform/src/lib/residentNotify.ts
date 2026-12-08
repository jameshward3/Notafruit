/**
 * Updates to residents who opted in on the concern form: a receipt when they file, then one
 * message per status change (or public update note), by email and/or text, in the language
 * they used. Each message is an outbox row with a key under `concern:<ref>:resident:` so it is
 * sent exactly once, and is suppressed at delivery time if the resident has since stopped updates.
 */
import { createHmac, timingSafeEqual } from 'node:crypto'
import type { Payload } from 'payload'
import { deliverOutbox } from '../jobs/tasks'
import { fmt, isLocale, type Locale } from './strings'
import { cat311, st311, t311 } from './strings311'

const site = () => process.env.PUBLIC_SITE_URL ?? 'http://localhost:3000'

export const stopToken = (reference: string) =>
  createHmac('sha256', process.env.PAYLOAD_SECRET ?? '').update(`stop-updates:${reference}`).digest('base64url')
export const verifyStopToken = (reference: string, token: string) => {
  const a = Buffer.from(stopToken(reference)), b = Buffer.from(token ?? '')
  return a.length === b.length && timingSafeEqual(a, b)
}
/** Lets the browser that filed a request record what the resident did with its prepared email. */
export const emailToken = (reference: string) =>
  createHmac('sha256', process.env.PAYLOAD_SECRET ?? '').update(`resident-email:${reference}`).digest('base64url')
export const verifyEmailToken = (reference: string, token: string) => {
  const a = Buffer.from(emailToken(reference)), b = Buffer.from(token ?? '')
  return a.length === b.length && timingSafeEqual(a, b)
}

/** Records that the resident opened (or copied) the prepared email, or says they sent it. */
export async function recordResidentEmail(payload: Payload, reference: string, event: 'mail_app' | 'gmail' | 'outlook' | 'copied' | 'sent') {
  const found = await payload.find({ collection: 'service-requests', where: { reference: { equals: reference } }, limit: 1, depth: 1, overrideAccess: true })
  const doc = found.docs[0] as any
  if (!doc) return false
  if (event !== 'sent') {
    await payload.update({ collection: 'service-requests', id: doc.id, overrideAccess: true, context: { residentAction: true }, data: { residentEmail: { ...doc.residentEmail, openedVia: event } } })
    return true
  }
  if (doc.residentEmail?.reportedSentAt) return true
  const to = doc.department?.name ?? doc.residentEmail?.to ?? 'the City'
  await payload.update({ collection: 'service-requests', id: doc.id, overrideAccess: true,
    context: { residentAction: true, historyNote: `The resident reported emailing ${to} from their own email.` },
    data: { residentEmail: { ...doc.residentEmail, reportedSentAt: new Date().toISOString() }, ...(doc.status === 'received' ? { status: 'routed' } : {}) } })
  return true
}

export const stopUrl = (reference: string) => `${site()}/311/stop-updates?ref=${encodeURIComponent(reference)}&t=${stopToken(reference)}`
export const statusUrl = (reference: string) => `${site()}/311?ref=${encodeURIComponent(reference)}#lookup`

type Req = {
  reference: string; category: string; locationText: string; status: string; statusNote?: string | null
  contactEmail?: string | null; contactPhone?: string | null; notifyEmail?: boolean | null; notifySms?: boolean | null
  language?: string | null; history?: { status?: string | null; note?: string | null }[] | null
}

type Msg = { key: string; channel: 'email' | 'sms'; to: string; subject: string; text: string }

function messages(r: Req, event: { kind: 'receipt'; dept?: string } | { kind: 'update'; n: number; status: string; note?: string | null }): Msg[] {
  const l: Locale = isLocale(r.language) ? r.language : 'en'
  const s = t311(l)
  const vars = { ref: r.reference, category: cat311(s, r.category), url: statusUrl(r.reference) }
  const out: Msg[] = []
  const base = `concern:${r.reference}:resident:${event.kind === 'receipt' ? 'receipt' : `h${event.n}`}`
  const note = event.kind === 'update' && event.note?.trim() ? event.note.trim() : ''
  if (r.notifyEmail && r.contactEmail) {
    const body = event.kind === 'receipt'
      ? fmt(s.n_receiptBody, { ...vars, dept: event.dept ?? s.n_theCity, location: r.locationText })
      : fmt(s.n_updateBody, { ...vars, status: st311(s, event.status), note: note ? fmt(s.n_noteLine, { note }) : '' })
    out.push({ key: `${base}:email`, channel: 'email', to: r.contactEmail,
      subject: event.kind === 'receipt' ? fmt(s.n_receiptSubject, vars) : fmt(s.n_updateSubject, { ...vars, status: st311(s, event.status) }),
      text: `${body}\n\n—\n${fmt(s.n_stopLine, { url: stopUrl(r.reference) })}` })
  }
  if (r.notifySms && r.contactPhone) {
    const text = event.kind === 'receipt'
      ? fmt(s.n_smsReceipt, vars)
      : fmt(s.n_sms, { ...vars, status: st311(s, event.status), note: note ? ` ${note.length > 120 ? `${note.slice(0, 119)}…` : note}` : '' })
    out.push({ key: `${base}:sms`, channel: 'sms', to: r.contactPhone, subject: `SMS ${r.reference}`, text })
  }
  return out
}

async function enqueue(payload: Payload, msgs: Msg[]) {
  for (const m of msgs) {
    const existing = await payload.find({ collection: 'outbox', where: { dedupeKey: { equals: m.key } }, limit: 1, depth: 0, overrideAccess: true })
    if (existing.docs.length) continue
    await payload.create({ collection: 'outbox', overrideAccess: true,
      data: { dedupeKey: m.key, channel: m.channel, to: m.to, subject: m.subject, text: m.text, status: 'pending', attempts: 0 } })
  }
}

/** Queues the receipt (sent with the department email right after submission). */
export const enqueueReceipt = (payload: Payload, r: Req, dept?: string) => enqueue(payload, messages(r, { kind: 'receipt', dept }))

/** Queues and sends the update for the request's latest history entry. */
export async function notifyStatusChange(payload: Payload, r: Req) {
  if (!r.notifyEmail && !r.notifySms) return
  const n = r.history?.length ?? 0
  const last = r.history?.[n - 1]
  if (!last) return
  await enqueue(payload, messages(r, { kind: 'update', n, status: last.status ?? r.status, note: last.note }))
  // Send now (the hosted site has no background worker); failures stay queued for the worker to retry.
  await deliverOutbox(payload, 2, `concern:${r.reference}:resident:h${n}`)
}

/** Stops all further updates for a request (signed link in every message). */
export async function stopUpdates(payload: Payload, reference: string) {
  const found = await payload.find({ collection: 'service-requests', where: { reference: { equals: reference } }, limit: 1, depth: 0, overrideAccess: true })
  const doc = found.docs[0]
  if (!doc) return false
  await payload.update({ collection: 'service-requests', id: doc.id, data: { notifyEmail: false, notifySms: false }, overrideAccess: true })
  return true
}
