/**
 * 311 request reads. Public reads return only category, block-level location, ward, status,
 * public status notes and dates — never names, contact details, descriptions or photos.
 * Coordinates are rounded to 3 decimals (about one block).
 */
import type { Payload } from 'payload'
import { OPEN_STATUSES } from './concernCategories'
import { q } from './db'

const OPEN = `status IN (${OPEN_STATUSES.map((s) => `'${s}'`).join(',')})`
const PUBLIC_COLS = `id, category, status, ward, public_location AS "publicLocation", created_at AS "createdAt", closed_at AS "closedAt",
  ROUND(lng::numeric, 3)::float AS lng, ROUND(lat::numeric, 3)::float AS lat`

export type PublicRequest = { id: number; category: string; status: string; ward: string | null; publicLocation: string | null; createdAt: string; closedAt: string | null; lng: number | null; lat: number | null }
export type HistoryEntry = { status: string; at: string; note: string | null }
export type Filters = { ward?: string; category?: string; state?: 'open' | 'closed'; page?: number }
export const PAGE_SIZE = 50

export async function publicRequests(payload: Payload, f: Filters = {}) {
  const where: string[] = ['TRUE'], params: unknown[] = []
  if (f.ward) { params.push(f.ward); where.push(`ward = $${params.length}`) }
  if (f.category) { params.push(f.category); where.push(`category = $${params.length}`) }
  if (f.state === 'open') where.push(OPEN)
  if (f.state === 'closed') where.push(`NOT ${OPEN}`)
  const page = Math.max(1, f.page ?? 1)
  const [{ total }] = await q<{ total: number }>(payload, `SELECT count(*)::int AS total FROM service_requests WHERE ${where.join(' AND ')}`, params)
  const rows = await q<PublicRequest>(payload, `SELECT ${PUBLIC_COLS} FROM service_requests WHERE ${where.join(' AND ')}
    ORDER BY created_at DESC LIMIT ${PAGE_SIZE} OFFSET ${(page - 1) * PAGE_SIZE}`, params)
  return { rows, total, page, pages: Math.max(1, Math.ceil(total / PAGE_SIZE)) }
}

const history = (payload: Payload, id: number) => q<HistoryEntry>(payload,
  'SELECT status, at, note FROM service_requests_history WHERE _parent_id=$1 ORDER BY _order', [id])

export async function publicRequest(payload: Payload, id: number) {
  const [r] = await q<PublicRequest>(payload, `SELECT ${PUBLIC_COLS} FROM service_requests WHERE id=$1`, [id])
  return r ? { ...r, history: await history(payload, id) } : null
}

/** Full view for whoever holds the complete reference number (the resident who filed it). Still no contact details or photos. */
export async function requestByReference(payload: Payload, reference: string) {
  const [r] = await q<Omit<PublicRequest, "lng" | "lat"> & { reference: string; description: string; locationText: string; department: string | null }>(payload,
    `SELECT r.id, r.reference, r.category, r.status, r.ward, r.public_location AS "publicLocation", r.created_at AS "createdAt",
            r.closed_at AS "closedAt", r.description, r.location_text AS "locationText", d.name AS department
       FROM service_requests r LEFT JOIN departments_locales d ON d._parent_id = r.department_id AND d._locale = 'en'
      WHERE r.reference = $1`, [reference.trim().toUpperCase()])
  return r ? { ...r, history: await history(payload, r.id) } : null
}

/** Masks all but the last two characters of a reference's random part: OR-20261208-••••FP. */
export const maskReference = (ref: string) => ref.replace(/^(OR-\d{8}-)(.*)(..)$/, (_m, a, mid, end) => `${a}${'•'.repeat(mid.length)}${end}`)

/** Limited view by phone number: masked reference, category, status, dates. No location or description. */
export async function requestsByPhone(payload: Payload, digits: string) {
  if (digits.length !== 10) return []
  const rows = await q<{ reference: string; category: string; status: string; createdAt: string; closedAt: string | null }>(payload,
    `SELECT reference, category, status, created_at AS "createdAt", closed_at AS "closedAt" FROM service_requests
      WHERE contact_phone_digits = $1 ORDER BY created_at DESC LIMIT 25`, [digits])
  return rows.map(({ reference, ...r }) => ({ ...r, maskedReference: maskReference(reference) }))
}

/** Headline numbers for the public 311 page. */
export async function publicStats(payload: Payload) {
  const [s] = await q<{ last30: number; open: number; closed30: number; medianDays: number | null }>(payload, `SELECT
      count(*) FILTER (WHERE created_at > now() - interval '30 days')::int AS last30,
      count(*) FILTER (WHERE ${OPEN})::int AS open,
      count(*) FILTER (WHERE closed_at > now() - interval '30 days')::int AS closed30,
      percentile_cont(0.5) WITHIN GROUP (ORDER BY EXTRACT(EPOCH FROM closed_at - created_at) / 86400)
        FILTER (WHERE closed_at > now() - interval '90 days') AS "medianDays"
    FROM service_requests`)
  return s
}

const mapPoint = (r: PublicRequest) => ({ type: 'Feature', geometry: { type: 'Point', coordinates: [r.lng, r.lat] },
  // CivicMap draws "municipal" as a filled navy dot (open) and anything else as a white dot (closed).
  properties: { slug: String(r.id), name: r.category, jurisdiction: OPEN_STATUSES.includes(r.status as any) ? 'municipal' : 'closed' } })
export const requestsGeoJSON = (rows: PublicRequest[]) =>
  ({ type: 'FeatureCollection' as const, features: rows.filter((r) => r.lng != null && r.lat != null).map(mapPoint) })
