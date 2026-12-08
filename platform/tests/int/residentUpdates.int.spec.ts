import { readFile } from 'node:fs/promises'
import { beforeAll, describe, expect, it } from 'vitest'
import type { Payload } from 'payload'
import { deliverOutbox } from '@/jobs/tasks'
import { createConcern } from '@/lib/concerns'
import { stopUpdates, stopUrl, verifyStopToken } from '@/lib/residentNotify'
import { payloadForTests } from '../helpers'

let payload: Payload
beforeAll(async () => {
  payload = await payloadForTests()
  const pw = await payload.find({ collection: 'departments', where: { slug: { equals: 'public-works' } }, overrideAccess: true, limit: 1 })
  if (!pw.docs.length) await payload.create({ collection: 'departments', overrideAccess: true, data: { name: 'Public Works', slug: 'public-works', email: 'dpw@example.test' } as any })
})

const lines = async (f: string) => (await readFile(`test-results/mail/${f}`, 'utf8').catch(() => '')).trim().split('\n').filter(Boolean).map((l) => JSON.parse(l))
const outbox = async (ref: string) => (await payload.find({ collection: 'outbox', where: { dedupeKey: { like: `concern:${ref}` } }, overrideAccess: true, limit: 50, sort: 'id' })).docs as any[]

async function file(extra: object) {
  const email = `res${Math.random().toString(36).slice(2, 8)}@example.test`
  const r = await createConcern(payload, { category: 'pothole', d_size: 'large', description: 'Deep pothole by the crosswalk', locationText: '120 Main Street', ward: 'north',
    contactEmail: email, contactPhone: '973-555-0142', ...extra })
  if (!r.ok) throw new Error(JSON.stringify(r.errors))
  const [doc] = (await payload.find({ collection: 'service-requests', where: { reference: { equals: r.reference } }, overrideAccess: true })).docs as any[]
  return { r, doc, email }
}
const setStatus = (id: number, data: object) => payload.update({ collection: 'service-requests', id, overrideAccess: true, data: data as any })

describe('resident status updates', () => {
  it('requires an email or phone for the updates the resident asks for', async () => {
    const r = await createConcern(payload, { category: 'pothole', d_size: 'large', description: 'Deep pothole by the crosswalk', locationText: '120 Main Street', notifyEmail: 'on', notifySms: 'on' })
    expect(r.ok).toBe(false)
    expect(!r.ok && r.errors.map((e) => e.field).sort()).toEqual(['notifyEmail', 'notifySms'])
  })

  it('sends nothing to residents who did not opt in', async () => {
    const { r, doc } = await file({})
    await setStatus(doc.id, { status: 'in_progress' })
    expect((await outbox(r.reference)).map((m) => m.dedupeKey)).toEqual([])
  })

  it('sends a receipt and each status change by email and text, in the resident\'s language', async () => {
    const { r, doc, email } = await file({ notifyEmail: 'on', notifySms: 'on', language: 'es' })
    expect(doc).toMatchObject({ notifyEmail: true, notifySms: true, language: 'es' })
    // The submission sends both receipts (the department email is sent by the resident).
    expect(await deliverOutbox(payload, 3, r.dedupeKey)).toMatchObject({ sent: 2 })
    const receipt = (await lines('outbox.jsonl')).find((m) => m.to === email)
    expect(receipt.subject).toBe(`Recibimos su solicitud de Orange 311 ${r.reference}`)
    expect(receipt.text).toContain('Bache o superficie de la calle')
    expect(receipt.text).toContain(stopUrl(r.reference))

    await setStatus(doc.id, { status: 'resolved', statusNote: 'Crew filled the pothole.' })
    const keys = (await outbox(r.reference)).map((m) => [m.dedupeKey, m.channel, m.status])
    expect(keys).toContainEqual([`concern:${r.reference}:resident:h2:email`, 'email', 'sent'])
    expect(keys).toContainEqual([`concern:${r.reference}:resident:h2:sms`, 'sms', 'sent'])
    const sms = (await lines('sms.jsonl')).filter((m) => m.text.includes(r.reference))
    expect(sms.map((m) => m.to)).toEqual(['+19735550142', '+19735550142'])
    expect(sms[1].text).toBe(`Orange 311: la solicitud ${r.reference} (Bache o superficie de la calle) ahora está Resuelta. Crew filled the pothole. Detalles: http://localhost:3000/311?ref=${r.reference}#lookup Responda STOP para cancelar.`)
    const update = (await lines('outbox.jsonl')).find((m) => m.to === email && m.subject.includes('Resuelta'))
    expect(update.text).toContain('Actualización de la Ciudad: Crew filled the pothole.')

    // An edit that is not a status change or a new note sends nothing more.
    await setStatus(doc.id, { internalNotes: 'checked' })
    expect((await outbox(r.reference)).length).toBe(4)
  })

  it('the signed stop link turns updates off and suppresses anything still queued', async () => {
    const { r, doc } = await file({ notifyEmail: 'on' })
    expect(verifyStopToken(r.reference, new URL(stopUrl(r.reference)).searchParams.get('t')!)).toBe(true)
    expect(verifyStopToken(r.reference, 'forged')).toBe(false)
    expect(verifyStopToken('OR-20261208-ZZZZZZ', new URL(stopUrl(r.reference)).searchParams.get('t')!)).toBe(false)
    await stopUpdates(payload, r.reference)
    // The receipt queued at submission was never sent; it is now suppressed rather than delivered.
    expect(await deliverOutbox(payload, 3, r.dedupeKey)).toMatchObject({ sent: 0, suppressed: 1 })
    await setStatus(doc.id, { status: 'in_progress' })
    expect((await outbox(r.reference)).filter((m) => m.dedupeKey.includes(':h'))).toHaveLength(0)
  })
})
