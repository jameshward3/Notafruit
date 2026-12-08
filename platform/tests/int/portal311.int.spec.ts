import sharp from 'sharp'
import { beforeAll, describe, expect, it } from 'vitest'
import type { Payload } from 'payload'
import { analytics } from '@/lib/analytics311'
import { createConcern } from '@/lib/concerns'
import { processPhotos, verifyPhotoToken } from '@/lib/concernPhotos'
import { recordResidentEmail } from '@/lib/residentNotify'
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
    category: 'property', d_problem: 'overgrown', description: 'Overgrown lot with broken fence, private detail here', locationText: '349 Fairview Avenue',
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
    expect(doc.history.map((h: any) => h.status)).toEqual(['received'])
    expect(doc.history[0].note).toBe('Email to Code Enforcement Division prepared for the resident to send.')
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
    expect(d.history).toHaveLength(3) // an edit without a status change or new note adds nothing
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

  it('re-encodes photos without GPS metadata and links them in the resident\'s email', async () => {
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

    const r = await createConcern(payload, { category: 'property', d_problem: 'overgrown', description: 'Photo test for attachments', locationText: 'Main St & Day St' }, p.photos)
    if (!r.ok) throw new Error('expected ok')
    // The resident's email links each photo with a signed URL; a forged or wrong-photo token does not verify.
    expect(r.photoUrls).toHaveLength(1)
    expect(r.email.body).toContain(r.photoUrls[0])
    const u = new URL(r.photoUrls[0]), id = Number(u.pathname.split('/').pop())
    expect(verifyPhotoToken(id, u.searchParams.get('t')!)).toBe(true)
    expect(verifyPhotoToken(id + 1, u.searchParams.get('t')!)).toBe(false)
    expect(verifyPhotoToken(id, 'forged')).toBe(false)
  })

  it('records what the resident did with the email; "I sent it" moves the request to Sent to department', async () => {
    const { r, doc } = await file()
    await recordResidentEmail(payload, r.reference, 'mail_app')
    await recordResidentEmail(payload, r.reference, 'sent')
    await recordResidentEmail(payload, r.reference, 'sent') // twice is harmless
    const d = await payload.findByID({ collection: 'service-requests', id: doc.id, overrideAccess: true }) as any
    expect(d.status).toBe('routed')
    expect(d.residentEmail).toMatchObject({ openedVia: 'mail_app', reportedSentAt: expect.any(String) })
    expect(d.history.map((h: any) => h.status)).toEqual(['received', 'routed'])
    expect(d.history[1].note).toBe('The resident reported emailing Code Enforcement Division from their own email.')
    expect(d.statusNote ?? '').toBe('') // not shown as a public City update
  })

  it('a map pin sets the exact (private) point, goes in the email, and is rejected outside Orange', async () => {
    const r = await createConcern(payload, { category: 'pothole', d_size: 'large', description: 'Pothole at the exact pin', locationText: 'Near the park entrance', pinLng: '-74.2321', pinLat: '40.7712' })
    if (!r.ok) throw new Error(JSON.stringify(r.errors))
    const [d] = (await payload.find({ collection: 'service-requests', where: { reference: { equals: r.reference } }, overrideAccess: true })).docs as any[]
    expect([d.lng, d.lat]).toEqual([-74.2321, 40.7712])
    expect(r.email.body).toContain('mlat=40.771200&mlon=-74.232100')
    const far = await createConcern(payload, { category: 'pothole', d_size: 'large', description: 'Pothole somewhere far away', locationText: 'Newark', pinLng: '-74.17', pinLat: '40.73' })
    expect(far.ok).toBe(false)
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

describe('311 follow-up questions and code references', () => {
  it('requires the first question for the problem type, stores the answers in English and puts them in the email', async () => {
    const missing = await createConcern(payload, { category: 'trash', description: 'Nobody picked up on our block', locationText: 'Main St & Day St' })
    expect(!missing.ok && missing.errors).toEqual([{ field: 'd_what', message: 'Please answer this question.' }])
    const forged = await createConcern(payload, { category: 'trash', d_what: 'gold', description: 'Nobody picked up on our block', locationText: 'Main St & Day St' })
    expect(forged.ok).toBe(false)
    const r = await createConcern(payload, { category: 'trash', d_what: 'recycling', d_when: 'yesterday', description: 'Nobody picked up on our block', locationText: 'Main St & Day St' })
    if (!r.ok) throw new Error(JSON.stringify(r.errors))
    expect(r.email.body).toContain('What was not picked up? Recycling')
    expect(r.email.body).toContain('When was it missed? Yesterday')
    const [d] = (await payload.find({ collection: 'service-requests', where: { reference: { equals: r.reference } }, overrideAccess: true })).docs as any[]
    expect(d.details.map(({ question, answer }: any) => ({ question, answer }))).toEqual([
      { question: 'What was not picked up?', answer: 'Recycling' }, { question: 'When was it missed?', answer: 'Yesterday' }])
  })

  it('suggests the most specific staff-entered code reference, and none when nothing matches', async () => {
    await payload.updateGlobal({ slug: 'city-services', overrideAccess: true, data: { codeReferences: [
      { match: 'property', citation: 'TEST Chapter A, Property Maintenance', url: 'https://example.test/a' },
      { match: 'property.problem.graffiti', citation: 'TEST Chapter B, Graffiti' },
    ] } as any })
    const g = await createConcern(payload, { category: 'property', d_problem: 'graffiti', description: 'Graffiti on the corner store wall', locationText: 'Main St & Day St' })
    const o = await createConcern(payload, { category: 'property', d_problem: 'overgrown', description: 'Weeds taller than the fence', locationText: 'Main St & Day St' })
    const n = await createConcern(payload, { category: 'noise', d_source: 'alarm', description: 'Car alarm all night long', locationText: 'Main St & Day St' })
    if (!g.ok || !o.ok || !n.ok) throw new Error('expected ok')
    expect(g.email.body).toContain('This may fall under TEST Chapter B, Graffiti.')
    expect(o.email.body).toContain('This may fall under TEST Chapter A, Property Maintenance (https://example.test/a).')
    expect(n.email.body).not.toContain('This may fall under')
    await payload.updateGlobal({ slug: 'city-services', overrideAccess: true, data: { codeReferences: [] } as any })
  })
})
