import { randomBytes } from 'node:crypto'
import type { Payload } from 'payload'
import { z } from 'zod'
import { exactAddress } from './address'
import { CONCERN_CATEGORIES, isWard, wardName, WARDS, type ConcernCategory, type Ward } from './concernCategories'
import { geocode } from './geocode'
import { lookupWard } from './gis'
import { photoUrl, savePhotos, type Photo } from './concernPhotos'
import { codeReferenceFor, readAnswers, type CodeReference } from './concernQuestions'
import { enqueueReceipt } from './residentNotify'

const CATEGORY_VALUES = CONCERN_CATEGORIES.map((c) => c.value) as [ConcernCategory, ...ConcernCategory[]]

export const ConcernInput = z.object({
  category: z.enum(CATEGORY_VALUES),
  description: z.string().trim().min(10, 'Please describe the issue in at least 10 characters.').max(4000),
  locationText: z.string().trim().min(3, 'Please tell us where.').max(300),
  ward: z.enum([...WARDS, 'unsure']).optional().or(z.literal('')),
  contactName: z.string().trim().max(120).optional().or(z.literal('')),
  contactEmail: z.email('Enter a valid email or leave it blank.').max(200).optional().or(z.literal('')),
  contactPhone: z.string().trim().max(40).optional().or(z.literal('')),
  // Exact spot from the map pin (optional). Roughly the City of Orange Township and its edges.
  pinLng: z.coerce.number().min(-74.28).max(-74.19).optional().or(z.literal('')),
  pinLat: z.coerce.number().min(40.74).max(40.80).optional().or(z.literal('')),
  notifyEmail: z.literal('on').optional(),
  notifySms: z.literal('on').optional(),
  language: z.enum(['en', 'es', 'ht']).optional().catch('en'),
  website: z.string().max(0).optional(), // honeypot
}).superRefine((v, ctx) => {
  if (v.notifyEmail && !v.contactEmail) ctx.addIssue({ code: 'custom', path: ['notifyEmail'], message: 'Enter your email to get email updates.' })
  if (v.notifySms && phoneDigits(v.contactPhone).length !== 10) ctx.addIssue({ code: 'custom', path: ['notifySms'], message: 'Enter your phone number to get text updates.' })
})

const ALPHABET = '23456789ABCDEFGHJKMNPQRSTUVWXYZ'
export function newReference(now = new Date()) {
  const ymd = now.toISOString().slice(0, 10).replace(/-/g, '')
  const r = [...randomBytes(6)].map((b) => ALPHABET[b % ALPHABET.length]).join('')
  return `OR-${ymd}-${r}`
}

type Point = { lng: number; lat: number; label: string }

/** Ward of the reported location: address lookup first, else the resident's choice, else null. */
async function wardFor(payload: Payload, location: string, chosen: unknown, pin?: Point | null): Promise<{ ward: Ward | null; how: string; pt: Point | null }> {
  let pt: Point | null = pin ?? await exactAddress(payload, location)
  if (!pt) {
    const g = await geocode(location)
    if (g.status === 'ok' && !g.illustrative) pt = { lng: g.lng, lat: g.lat, label: g.matched }
  }
  if (pt) {
    const w = await lookupWard(payload, pt.lng, pt.lat, { allowUnverified: true })
    if ((w.status === 'ok' || w.status === 'unofficial') && isWard(w.ward)) return { ward: w.ward, how: 'from the location', pt }
  }
  if (isWard(chosen)) return { ward: chosen, how: 'as reported by the resident', pt }
  return { ward: null, how: 'could not be determined', pt }
}

/**
 * Block-level public location: "300 block of Main Street" for a street address, an intersection
 * as typed ("Main St & Day St"), otherwise null (the public sees the ward only). Never the house number.
 */
export function blockLabel(text: string): string | null {
  const t = text.trim().replace(/\s+/g, ' ')
  const addr = /^(\d+)[a-z]?(?:-\d+)?\s+([A-Za-z][A-Za-z .'-]{1,40}?)(?:,|$)/i.exec(t)
  if (addr) {
    const n = Number(addr[1])
    return `${n < 100 ? '1–99' : Math.floor(n / 100) * 100} block of ${addr[2].trim()}`
  }
  if (/^[A-Za-z][A-Za-z .'-]{1,40}\s+(?:&|and|at|\/)\s+[A-Za-z][A-Za-z .'-]{1,40}$/i.test(t)) return t
  return null
}

/** Last 10 digits of a phone number, for lookup. */
export const phoneDigits = (p: string | undefined | null) => (p ?? '').replace(/\D/g, '').slice(-10)

type Person = { name: string; office: string; email: string }
export type ConcernRoute = Awaited<ReturnType<typeof routeConcern>>

/**
 * Recipients, all from the public directory. To: the responsible department (its own email,
 * else its head's email, else the City Clerk). Cc: the ward's council member and every council
 * member who does not hold one of the four ward seats (the at-large members).
 */
export async function routeConcern(payload: Payload, category: ConcernCategory, ward: Ward | null) {
  const find = (collection: 'departments' | 'officials', where: any) =>
    payload.find({ collection, where, depth: 0, limit: 200, pagination: false, sort: 'sortOrder', overrideAccess: true }).then((r) => r.docs as any[])
  const withEmail = { email: { exists: true } }
  const slugs: readonly string[] = CONCERN_CATEGORIES.find((c) => c.value === category)!.departments
  const depts = await find('departments', { slug: { in: slugs } })
  const dept = slugs.map((s) => depts.find((d) => d.slug === s)).find(Boolean)

  let to: Person | undefined
  if (dept?.email) to = { name: dept.name, office: 'Department', email: dept.email }
  else if (dept) {
    const [head] = await find('officials', { and: [{ department: { equals: dept.id } }, { category: { equals: 'department' } }, withEmail] })
    if (head) to = { name: head.name, office: `${head.office} (${dept.name})`, email: head.email }
  }
  if (!to) {
    const [clerk] = await find('officials', { and: [{ category: { equals: 'clerk' } }, withEmail] })
    if (clerk) to = { name: clerk.name, office: clerk.office, email: clerk.email }
  }

  const council = await find('officials', { and: [{ category: { equals: 'council' } }, withEmail] })
  const asPerson = (o: any): Person => ({ name: o.name, office: o.office, email: o.email })
  const wardMember = ward ? council.filter((o) => o.ward === ward).map(asPerson) : []
  const atLarge = council.filter((o) => !isWard(o.ward)).map(asPerson)
  const seen = new Set([to?.email.toLowerCase()])
  const cc = [...wardMember, ...atLarge].filter((p) => !seen.has(p.email.toLowerCase()) && !!seen.add(p.email.toLowerCase()))
  return { department: dept as { id: number; name: string } | undefined, to, cc, wardMember, atLarge }
}

/**
 * Persists a private request (and its photos) and prepares the email the resident sends from their
 * own email account: addressed to the responsible department, copying the ward and at-large council
 * members. The site does not send it; the prepared email is kept on the request for staff review.
 */
export async function createConcern(payload: Payload, raw: unknown, photos: Photo[] = []) {
  const parsed = ConcernInput.safeParse(raw)
  if (!parsed.success) return { ok: false as const, errors: parsed.error.issues.map((i) => ({ field: String(i.path[0] ?? ''), message: i.message })) }
  const answers = readAnswers(parsed.data.category, raw as Record<string, unknown>)
  if (!answers.ok) return { ok: false as const, errors: [{ field: answers.field, message: 'Please answer this question.' }] }
  const details = answers.lines
  const services = (await payload.findGlobal({ slug: 'city-services', depth: 0 })) as { codeReferences?: CodeReference[] | null }
  const code = codeReferenceFor(services.codeReferences, parsed.data.category, raw as Record<string, string>)
  const { website: _hp, ward: chosenWard, notifyEmail, notifySms, language, pinLng, pinLat, ...data } = parsed.data
  const pin = typeof pinLng === 'number' && typeof pinLat === 'number' ? { lng: pinLng, lat: pinLat, label: data.locationText } : null
  const { ward, pt } = await wardFor(payload, data.locationText, chosenWard, pin)
  const route = await routeConcern(payload, data.category, ward)
  const reference = newReference()
  const now = new Date().toISOString()
  const notify = { notifyEmail: !!notifyEmail, notifySms: !!notifySms, language: language ?? 'en' }
  const photoIds = await savePhotos(payload, reference, photos)
  const email = residentEmail({ ...data, reference, ward, pin, details, code, photoUrls: photoIds.map(photoUrl) }, route)
  const addressee = route.department?.name ?? route.to?.office
  await payload.create({
    collection: 'service-requests', overrideAccess: true,
    data: { ...data, ...notify, contactEmail: data.contactEmail || undefined, contactPhoneDigits: phoneDigits(data.contactPhone) || undefined,
      reference, ward: ward ?? undefined, department: route.department?.id, status: 'received',
      publicLocation: blockLabel(data.locationText) ?? (pt ? blockLabel(pt.label) : null) ?? undefined, lng: pt?.lng, lat: pt?.lat,
      details, codeReference: code?.citation,
      residentEmail: { to: email.to.join(', '), cc: email.cc.join(', '), subject: email.subject, body: email.body },
      history: [{ status: 'received' as const, at: now, note: addressee ? `Email to ${addressee} prepared for the resident to send.` : undefined }] },
  })
  await enqueueReceipt(payload, { ...data, ...notify, reference, status: 'received' }, addressee)
  return { ok: true as const, reference, dedupeKey: `concern:${reference}`, email, photoUrls: photoIds.map(photoUrl), ward, route, routedTo: routedSummary(route, ward) }
}

export type ResidentEmail = { to: string[]; cc: string[]; subject: string; body: string }

/** The email as the resident sends it, in their own words, from their own account (English, for City staff). */
export function residentEmail(c: Omit<z.infer<typeof ConcernInput>, 'ward' | 'pinLng' | 'pinLat'> & { reference: string; ward: Ward | null; pin?: Point | null; details?: { question: string; answer: string }[]; code?: CodeReference | null; photoUrls: string[] }, route: ConcernRoute): ResidentEmail {
  const label = CONCERN_CATEGORIES.find((x) => x.value === c.category)!.label
  const site = process.env.PUBLIC_SITE_URL ?? 'http://localhost:3000'
  const greeting = route.to ? `Dear ${route.department?.name ?? route.to.name},` : 'Hello,'
  return {
    to: route.to ? [route.to.email] : [],
    cc: route.cc.map((p) => p.email),
    subject: `Resident concern ${c.reference}: ${label} — ${c.locationText.slice(0, 80)}`,
    body: [
      greeting,
      '',
      'I am writing to report a non-emergency problem in Orange.',
      '',
      `Reference: ${c.reference}`,
      `Problem: ${label}`,
      `Location: ${c.locationText}`,
      ...(c.pin ? [`Map pin: https://www.openstreetmap.org/?mlat=${c.pin.lat.toFixed(6)}&mlon=${c.pin.lng.toFixed(6)}#map=19/${c.pin.lat.toFixed(6)}/${c.pin.lng.toFixed(6)} (${c.pin.lat.toFixed(6)}, ${c.pin.lng.toFixed(6)})`] : []),
      ...(c.ward ? [`Ward: ${wardName(c.ward)}`] : []),
      ...(c.details?.length ? ['', ...c.details.map((d) => `${d.question} ${d.answer}`)] : []),
      '',
      c.description,
      ...(c.code ? ['', `This may fall under ${c.code.citation}${c.code.url ? ` (${c.code.url})` : ''}.`] : []),
      ...(c.photoUrls.length ? ['', `Photos (${c.photoUrls.length}):`, ...c.photoUrls] : []),
      '',
      ...(route.cc.length ? [route.wardMember.length && route.atLarge.length ? 'I am copying my ward council member and the at-large council members.'
        : route.wardMember.length ? 'I am copying my ward council member.' : 'I am copying the at-large council members.', ''] : []),
      'Thank you,',
      c.contactName || 'A resident of Orange',
      ...(c.contactPhone ? [c.contactPhone] : []),
      '',
      '—',
      `Logged with Orange 311 (${site}/311) as ${c.reference}.`,
    ].join('\n'),
  }
}

/** Plain-language list of who received the report, for the resident's confirmation. */
export function routedSummary(route: ConcernRoute, ward: Ward | null, s: { routedWard: string; routedAtLarge: string; wardLabel: (w: Ward) => string } =
  { routedWard: '{name}, {ward} council member', routedAtLarge: 'the at-large council members ({names})', wardLabel: wardName }) {
  const parts: string[] = []
  if (route.to) parts.push(route.department?.name ?? route.to.office)
  if (ward) for (const p of route.wardMember) parts.push(s.routedWard.replace('{name}', p.name).replace('{ward}', s.wardLabel(ward)))
  if (route.atLarge.length) parts.push(s.routedAtLarge.replace('{names}', route.atLarge.map((p) => p.name).join(', ')))
  return parts
}
