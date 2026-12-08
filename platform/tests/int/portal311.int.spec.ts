import { readFile } from 'node:fs/promises'
import sharp from 'sharp'
import { beforeAll, describe, expect, it } from 'vitest'
import type { Payload } from 'payload'
import { deliverOutbox } from '@/jobs/tasks'
import { analytics } from '@/lib/analytics311'
import { createConcern } from '@/lib/concerns'
import { processPhotos } from '@/lib/concernPhotos'
import { publicRequest, publicRequests, requestByReference, requestsByPhone } from '@/lib/requests311'
import { payloadForTests } from '../helpers'

let payload: Payload
beforeAll(async () => {
  payload = await payloadForTests()
  await payload.create({ collection: 'departments', overrideAccess: true, data: { name: 'Code Enforcement Division', slug: 'code-enforcement-division', email: 'code@example.test' } as any })
})

const PHONE = '(973) 555-01' + String(Math.floor(Math.random() * 90) + 10)
async function file() {
  const r = await createConcern(payload, {
    category: 'property', description: 'Overgrown lot with broken fence, private detail here', locationText: '349 Fairview Avenue',
    ward: 'east', contactName: 'Pat Resident', contactEmail: 'pat@example.test', contactPhone: PHONE,
  })
  if (!r.ok) throw new Error(JSON.stringify(r.errors))
  const [doc] = (await payload.find({ collection: 'service-requests', where: { reference: { equals: r.reference } }, overrideAccess: true })).docs
  return { r, doc: doc as any }
}

describe('311 portal', () => {
  it('stores a block-level public location, phone digits and an opening history', async () => {
    const { doc } = await file()
    expect(doc.publicLocation).toBe('300 block of Fairview Avenue')
    expect(doc.contactPhoneDigits).toBe(PHONE.replace(/\D/g, ''))
    expect(doc.history.map((h: any) => h.status)).toEqual(['received', 'routed'])
    expect(doc.history[1].note).toBe('Sent to Code Enforcement Division.')
  })

  it('records every status change with its public note, and stamps/clears the close date', async () => {
    const { doc } = await file()
    const step = (data: object) => payload.update({ collection: 'service-requests', id: doc.id, overrideAccess: true, data: data as any }) as Promise<any>
    let d = await step({ status: 'in_progress', statusNote: 'Inspector assigned.' })
    expect(d.history.at(-1)).toMatchObject({ status: 'in_progress', note: 'Inspector assigned.' })
    expect(d.closedAt).toBeFalsy()
    d = await step({ status: 'resolved', statusNote: 'Owner cited; lot cleared.' })
    expect(d.closedAt).toBeTruthy()
    d = await step({ internalNotes: 'unrelated edit' })
    expect(d.history).toHaveLength(4) // an edit without a status change or new note adds nothing
    d = await step({ status: 'in_progress', statusNote: 'Reopened: fence still down.' })
    expect(d.closedAt).toBeFalsy()
  })

  it('public reads never expose names, contact details, descriptions or exact points', async () => {
    const { doc } = await file()
    const pub = await publicRequest(payload, doc.id)
    const text = JSON.stringify(pub) + JSON.stringify((await publicRequests(payload, {})).rows)
    for (const secret of ['Pat Resident', 'pat@example.test', '555-01', 'private detail', doc.reference, '349 Fairview']) expect(text).not.toContain(secret)
    expect(pub!.publicLocation).toBe('300 block of Fairview Avenue')
  })

  it('phone lookup is limited and masked; the full reference shows the details', async () => {
    const { doc } = await file()
    const byPhone = await requestsByPhone(payload, PHONE.replace(/\D/g, ''))
    expect(byPhone.length).toBeGreaterThanOrEqual(1)
    expect(JSON.stringify(byPhone)).not.toContain(doc.reference)
    expect(JSON.stringify(byPhone)).not.toContain('Fairview')
    expect(byPhone[0].maskedReference).toMatch(/^OR-\d{8}-••••[A-Z0-9]{2}$/)
    const full = await requestByReference(payload, doc.reference.toLowerCase())
    expect(full).toMatchObject({ description: expect.stringContaining('Overgrown'), locationText: '349 Fairview Avenue', department: 'Code Enforcement Division' })
    expect(JSON.stringify(full)).not.toContain('pat@example.test')
  })

  it('re-encodes photos without GPS metadata and attaches them to the routed email', async () => {
    const withGps = await sharp({ create: { width: 3000, height: 2000, channels: 3, background: '#996633' } })
      .withExif({ IFD3: { GPSLatitudeRef: 'N', GPSLatitude: '40/1 46/1 0/1' } }).jpeg().toBuffer()
    expect((await sharp(withGps).metadata()).exif).toBeTruthy()
    const p = await processPhotos([new File([new Uint8Array(withGps)], 'pothole.jpg', { type: 'image/jpeg' })])
    if (!p.ok) throw new Error(p.message)
    const meta = await sharp(p.photos[0].bytes).metadata()
    expect(meta.exif).toBeUndefined()
    expect(Math.max(meta.width!, meta.height!)).toBe(1600)

    expect(await processPhotos(Array(4).fill(new File([new Uint8Array(withGps)], 'x.jpg')))).toMatchObject({ ok: false })
    expect(await processPhotos([new File([new Uint8Array([1, 2, 3])], 'notes.txt')])).toMatchObject({ ok: false })

    const r = await createConcern(payload, { category: 'property', description: 'Photo test for attachments', locationText: 'Main St & Day St' }, p.photos)
    if (!r.ok) throw new Error('expected ok')
    expect(await deliverOutbox(payload, 1, r.dedupeKey)).toMatchObject({ sent: 1 })
    const captured = (await readFile('test-results/mail/outbox.jsonl', 'utf8')).trim().split('\n').map((l) => JSON.parse(l))
    const mail = captured.find((m) => m.subject.includes(r.reference))
    expect(mail.attachments).toEqual([{ filename: 'photo-1.jpg', contentType: 'image/jpeg', size: p.photos[0].bytes.length }])
    expect(mail.text).toContain('Photos: 1 attached.')
  })

  it('analytics aggregate by category, ward and department', async () => {
    await file()
    const a = await analytics(payload, 30)
    expect(a.totals.total).toBeGreaterThan(0)
    expect(a.byCategory.find((r) => r.key === 'property')!.total).toBeGreaterThan(0)
    expect(a.byDepartment.find((r) => r.key === 'Code Enforcement Division')).toBeTruthy()
    expect(a.byMonth).toHaveLength(12)
  })
})
