/**
 * ONE-TIME UPDATE (pilot): written-out text + in-page PDF for the ordinances and
 * resolutions on the December 1 and December 15, 2026 Council agendas.
 *
 * The Clerk's PDFs (Adobe Acrobat links) are scanned images with no text, so a screen
 * reader cannot read them. Each was OCR'd and the text is added as a text version marked
 * unofficial (reviewedAgainstOriginal = false) until the Clerk reviews it. The PDFs
 * themselves are shown in the page through /documents/adobe. Original checksums and links
 * are recorded in data/records/legislation-text-2026-12/text.json.
 *
 * Idempotent: replaces only the text versions this pilot created.
 * Runs before `next build` (package.json "build"); remove once live.
 */
import 'dotenv/config'
import { readFileSync } from 'node:fs'
import { join } from 'node:path'
import { getPayload } from 'payload'
import config from '../../src/payload.config'

if (process.env.SKIP_ONE_TIME_UPDATES === '1') { console.log('[legislation text] skipped'); process.exit(0) }
if (!process.env.DATABASE_URL) { console.log('[legislation text] skipped: DATABASE_URL not set in this build'); process.exit(0) }

type Item = { identifier: string; meetings: string[]; originalSha256: string; originalUrl: string; pages: number; text: string }
const items = JSON.parse(readFileSync(join(process.cwd(), 'data', 'records', 'legislation-text-2026-12', 'text.json'), 'utf8')) as Item[]
const payload = await getPayload({ config })
const sys = { overrideAccess: true, context: { system: true, skipNotify: true } } as const
const PREFIX = 'Text of the document posted for'
const fmt = (d: string) => new Date(`${d}T12:00:00Z`).toLocaleDateString('en-US', { month: 'long', day: 'numeric', year: 'numeric', timeZone: 'UTC' })
const keepVer = (v: any) => ({ label: v.label, date: v.date, text: v.text, reviewedAgainstOriginal: v.reviewedAgainstOriginal, original: v.original && typeof v.original === 'object' ? v.original.id : v.original })

/** The schema allows 40,000 characters per text version; long documents are split at paragraph breaks. */
const MAX = 39_000
function split(text: string): string[] {
  const parts: string[] = []
  let cur = ''
  for (const para of text.split('\n\n')) {
    for (let p = para; p.length; p = p.slice(MAX)) {
      const chunk = p.slice(0, MAX)
      if (cur && cur.length + 2 + chunk.length > MAX) { parts.push(cur); cur = '' }
      cur = cur ? `${cur}\n\n${chunk}` : chunk
    }
  }
  if (cur) parts.push(cur)
  return parts
}

const byId = new Map<string, Item[]>()
for (const it of items) byId.set(it.identifier, [...(byId.get(it.identifier) ?? []), it])
let updated = 0, missing: string[] = []
for (const [identifier, versions] of byId) {
  const doc: any = (await payload.find({ collection: 'legislation', where: { identifier: { equals: identifier } }, limit: 1, depth: 0, overrideAccess: true })).docs[0]
  if (!doc) { missing.push(identifier); continue }
  const textVersions = [
    ...(doc.textVersions ?? []).filter((v: any) => !String(v.label ?? '').startsWith(PREFIX)).map(keepVer),
    ...versions.flatMap((v) => {
      const parts = split(v.text)
      return parts.map((text, i) => ({
        label: `${PREFIX} the ${v.meetings.map(fmt).join(' and ')} meeting${v.meetings.length > 1 ? 's' : ''} (machine-read from the ${v.pages}-page scanned PDF)${parts.length > 1 ? `, part ${i + 1} of ${parts.length}` : ''}`,
        date: v.meetings[v.meetings.length - 1], text, reviewedAgainstOriginal: false,
      }))
    }),
  ]
  await payload.update({ collection: 'legislation', id: doc.id, data: { textVersions } as any, ...sys })
  updated++
}
console.log(`[legislation text] updated ${updated} records${missing.length ? `; not found: ${missing.join(', ')}` : ''}`)
process.exit(0)
