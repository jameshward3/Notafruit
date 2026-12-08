import { randomBytes } from 'node:crypto'
import type { Payload } from 'payload'
import { z } from 'zod'
import { exactAddress } from './address'
import { CONCERN_CATEGORIES, isWard, wardName, WARDS, type ConcernCategory, type Ward } from './concernCategories'
import { geocode } from './geocode'
import { lookupWard } from './gis'

const CATEGORY_VALUES = CONCERN_CATEGORIES.map((c) => c.value) as [ConcernCategory, ...ConcernCategory[]]

export const ConcernInput = z.object({
  category: z.enum(CATEGORY_VALUES),
  description: z.string().trim().min(10, 'Please describe the issue in at least 10 characters.').max(4000),
  locationText: z.string().trim().min(3, 'Please tell us where.').max(300),
  ward: z.enum([...WARDS, 'unsure']).optional().or(z.literal('')),
  contactName: z.string().trim().max(120).optional().or(z.literal('')),
  contactEmail: z.email('Enter a valid email or leave it blank.').max(200).optional().or(z.literal('')),
  contactPhone: z.string().trim().max(40).optional().or(z.literal('')),
  website: z.string().max(0).optional(), // honeypot
})

const ALPHABET = '23456789ABCDEFGHJKMNPQRSTUVWXYZ'
export function newReference(now = new Date()) {
  const ymd = now.toISOString().slice(0, 10).replace(/-/g, '')
  const r = [...randomBytes(6)].map((b) => ALPHABET[b % ALPHABET.length]).join('')
  return `OR-${ymd}-${r}`
}

/** Ward of the reported location: address lookup first, else the resident's choice, else null. */
async function wardFor(payload: Payload, location: string, chosen: unknown): Promise<{ ward: Ward | null; how: string }> {
  let pt: { lng: number; lat: number } | null = await exactAddress(payload, location)
  if (!pt) {
    const g = await geocode(location)
    if (g.status === 'ok' && !g.illustrative) pt = g
  }
  if (pt) {
    const w = await lookupWard(payload, pt.lng, pt.lat, { allowUnverified: true })
    if ((w.status === 'ok' || w.status === 'unofficial') && isWard(w.ward)) return { ward: w.ward, how: 'from the location' }
  }
  if (isWard(chosen)) return { ward: chosen, how: 'as reported by the resident' }
  return { ward: null, how: 'could not be determined' }
}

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

/** Persists a private request, queues the routed email, and returns its real reference number. */
export async function createConcern(payload: Payload, raw: unknown) {
  const parsed = ConcernInput.safeParse(raw)
  if (!parsed.success) return { ok: false as const, errors: parsed.error.issues.map((i) => ({ field: String(i.path[0] ?? ''), message: i.message })) }
  const { website: _hp, ward: chosenWard, ...data } = parsed.data
  const { ward, how } = await wardFor(payload, data.locationText, chosenWard)
  const route = await routeConcern(payload, data.category, ward)
  const reference = newReference()
  await payload.create({
    collection: 'service-requests', overrideAccess: true,
    data: { ...data, contactEmail: data.contactEmail || undefined, reference, ward: ward ?? undefined, department: route.department?.id,
      status: route.to ? 'routed' : 'received' },
  })
  const [first, ...rest] = route.to ? [route.to, ...route.cc] : route.cc
  const dedupeKey = first ? `concern:${reference}` : undefined
  if (first) await payload.create({ collection: 'outbox', overrideAccess: true, data: {
    dedupeKey: dedupeKey!, to: first.email, cc: rest.map((p) => p.email).join(', ') || undefined, status: 'pending', attempts: 0,
    ...concernEmail({ ...data, reference, ward, how }, route),
  } })
  return { ok: true as const, reference, dedupeKey, routedTo: routedSummary(route, ward) }
}

function concernEmail(c: Omit<z.infer<typeof ConcernInput>, 'ward'> & { reference: string; ward: Ward | null; how: string }, route: ConcernRoute) {
  const label = CONCERN_CATEGORIES.find((x) => x.value === c.category)!.label
  const who = (p: Person) => `${p.name}, ${p.office} <${p.email}>`
  const site = process.env.PUBLIC_SITE_URL ?? 'http://localhost:3000'
  return {
    subject: `Resident concern ${c.reference}: ${label} — ${c.locationText.slice(0, 80)}`,
    text: [
      'A resident submitted a non-emergency concern.',
      '',
      `Reference: ${c.reference}`,
      `Category: ${label}`,
      `Location: ${c.locationText}`,
      `Ward: ${c.ward ? wardName(c.ward) : 'Unknown'} (${c.how})`,
      `Department: ${route.to ? who(route.to) : 'No department email on file'}`,
      ...(route.cc.length ? ['Copied:', ...route.cc.map((p) => `  ${who(p)}`)] : []),
      '',
      'Description:',
      c.description,
      '',
      'Resident contact (optional, provided by the resident):',
      `  Name: ${c.contactName || 'not provided'}`,
      `  Email: ${c.contactEmail || 'not provided'}`,
      `  Phone: ${c.contactPhone || 'not provided'}`,
      '',
      '—',
      `Submitted through the resident concern form at ${site}/report-a-concern.`,
    ].join('\n'),
  }
}

/** Plain-language list of who received the report, for the resident's confirmation. */
function routedSummary(route: ConcernRoute, ward: Ward | null) {
  const parts: string[] = []
  if (route.to) parts.push(route.department?.name ?? route.to.office)
  if (ward) for (const p of route.wardMember) parts.push(`${p.name}, ${wardName(ward)} council member`)
  if (route.atLarge.length) parts.push(`the at-large council members (${route.atLarge.map((p) => p.name).join(', ')})`)
  return parts
}
