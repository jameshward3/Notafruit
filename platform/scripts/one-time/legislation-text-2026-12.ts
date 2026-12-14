/**
 * ONE-TIME UPDATE (pilot): written-out text + in-page PDF for the ordinances and
 * resolutions on the December 1 and December 15, 2026 Council agendas.
 *
 * The Clerk's PDFs (Adobe Acrobat links) are scanned images with no text. Each was
 * OCR'd into a searchable PDF (text layer for screen readers, smaller file) served
 * from this site at /records/legislation/2026/… and the OCR text is added as a
 * text version marked unofficial (reviewedAgainstOriginal = false) until the Clerk
 * reviews it. Original checksums are recorded in data/records/legislation-text-2026-12/.
 *
 * Idempotent: replaces only the text versions / documents this pilot created.
 * Runs before `next build` (package.json "build"); remove once live.
 */
import 'dotenv/config'
import { readFileSync } from 'node:fs'
import { join } from 'node:path'
import { getPayload } from 'payload'
import config from '../../src/payload.config'

if (process.env.SKIP_ONE_TIME_UPDATES === '1') { console.log('[legislation text] skipped'); process.exit(0) }
if (!process.env.DATABASE_URL) { console.log('[legislation text] skipped: DATABASE_URL not set in this build'); process.exit(0) }

type Item = { identifier: string; meetings: string[]; path: string; sha256: string; originalSha256: string; originalUrl: string; pages: number; text: string }
const items = JSON.parse(readFileSync(join(process.cwd(), 'data', 'records', 'legislation-text-2026-12', 'text.json'), 'utf8')) as Item[]
const payload = await getPayload({ config })
const sys = { overrideAccess: true, context: { system: true, skipNotify: true } } as const
const PREFIX = 'Text of the document posted for'
const fmt = (d: string) => new Date(`${d}T12:00:00Z`).toLocaleDateString('en-US', { month: 'long', day: 'numeric', year: 'numeric', timeZone: 'UTC' })
const keepDoc = (d: any) => ({ label: d.label, kind: d.kind, session: d.session, url: d.url, checksumSha256: d.checksumSha256, retrievedAt: d.retrievedAt, text: d.text })
const keepVer = (v: any) => ({ label: v.label, date: v.date, text: v.text, reviewedAgainstOriginal: v.reviewedAgainstOriginal, original: v.original && typeof v.original === 'object' ? v.original.id : v.original })

const byId = new Map<string, Item[]>()
for (const it of items) byId.set(it.identifier, [...(byId.get(it.identifier) ?? []), it])
let updated = 0, missing: string[] = []
for (const [identifier, versions] of byId) {
  const doc: any = (await payload.find({ collection: 'legislation', where: { identifier: { equals: identifier } }, limit: 1, depth: 0, overrideAccess: true })).docs[0]
  if (!doc) { missing.push(identifier); continue }
  const ours = new Set(versions.map((v) => v.path))
  const textVersions = [
    ...(doc.textVersions ?? []).filter((v: any) => !String(v.label ?? '').startsWith(PREFIX)).map(keepVer),
    ...versions.map((v) => ({
      label: `${PREFIX} the ${v.meetings.map(fmt).join(' and ')} meeting${v.meetings.length > 1 ? 's' : ''} (machine-read from the scanned PDF)`,
      date: v.meetings[v.meetings.length - 1], text: v.text, reviewedAgainstOriginal: false,
    })),
  ]
  const documents = [
    ...(doc.documents ?? []).filter((d: any) => !ours.has(d.url)).map(keepDoc),
    ...versions.map((v) => ({ label: `${identifier} — searchable PDF (${v.pages} page${v.pages === 1 ? '' : 's'}, as posted for ${v.meetings.map(fmt).join(' and ')})`, kind: 'legislation', url: v.path, checksumSha256: v.sha256, retrievedAt: '2026-12-14T12:00:00.000Z' })),
  ]
  await payload.update({ collection: 'legislation', id: doc.id, data: { textVersions, documents } as any, ...sys })
  updated++
}
console.log(`[legislation text] updated ${updated} records${missing.length ? `; not found: ${missing.join(', ')}` : ''}`)
process.exit(0)
