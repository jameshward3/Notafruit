/**
 * ONE-TIME UPDATE: December 15, 2026 City Council meetings (Special, Conference,
 * Regular) and the 40 ordinances/resolutions on their agendas.
 *
 * Source: the Municipal Clerk's document list and Adobe Acrobat links (shared as
 * the Google Doc "Dec 15th council" while orangetwpnjcc.org was unavailable).
 * The public notice and three agendas were downloaded from those links and are
 * archived unmodified in data/records/2026-12-15/ (SHA256SUMS); captions were
 * transcribed from the agenda text layer into meeting.json.
 *
 * Follows scripts/crawl/import-council.ts conventions: meeting slugs
 * council-2026-12-15-<session>; "listed for first/second reading" actions only;
 * outcomes NOT inferred; verificationStatus 'unverified' until Clerk review;
 * no subscriber notifications. Discrepancies in the agenda are noted, not fixed.
 *
 * Idempotent. Runs before `next build` on Vercel (package.json "build").
 * Remove it from the build once the update is live.
 */
import 'dotenv/config'
import { readFileSync } from 'node:fs'
import { join } from 'node:path'
import { getPayload, type CollectionSlug } from 'payload'
import config from '../../src/payload.config'

if (process.env.SKIP_ONE_TIME_UPDATES === '1') { console.log('[dec-15 update] skipped'); process.exit(0) }
if (!process.env.DATABASE_URL) { console.log('[dec-15 update] skipped: DATABASE_URL not set in this build'); process.exit(0) }

type Doc = { label: string; url: string; file: string; sha256: string }
type Leg = { identifier: string; type: 'ordinance' | 'resolution' | 'bond_ordinance'; title: string; meeting: 'special' | 'regular'; stage: string; sponsors: string[]; documentUrl: string | null; discrepancies: string[] }
type Mtg = { key: 'special' | 'conference' | 'regular'; title: string; meetingType: string; startsAt: string; location: string; participation: string; documents: string[]; discrepancies: string[]; agenda: { number: string; title: string; description?: string; legislation?: string[] }[] }
const data = JSON.parse(readFileSync(join(process.cwd(), 'data', 'records', '2026-12-15', 'meeting.json'), 'utf8')) as {
  source: { title: string; owner: string; retrievedAt: string; notes: string; documents: Record<string, Doc> }; meetings: Mtg[]; legislation: Leg[]
}

const payload = await getPayload({ config })
const sys = { overrideAccess: true, context: { system: true, skipNotify: true } } as const
const NOW = new Date().toISOString()
const RETRIEVED = `${data.source.retrievedAt}T12:00:00.000Z`
const DATE = '2026-12-15'
const slugify = (s: string) => s.toLowerCase().normalize('NFKD').replace(/[^a-z0-9]+/g, '-').replace(/^-+|-+$/g, '').slice(0, 80).replace(/-+$/g, '')
const idOf = (v: any) => (v && typeof v === 'object' ? v.id : v)
const keepDoc = (d: any) => ({ label: d.label, kind: d.kind, session: d.session, url: d.url, checksumSha256: d.checksumSha256, retrievedAt: d.retrievedAt, text: d.text })
const find = async (collection: CollectionSlug, key: string, value: unknown) =>
  (await payload.find({ collection, where: { [key]: { equals: value } }, limit: 1, depth: 0, overrideAccess: true })).docs[0] as any
async function upsert(collection: CollectionSlug, key: string, d: Record<string, any>) {
  const found = await find(collection, key, d[key])
  if (found) return payload.update({ collection, id: found.id, data: d, ...sys } as any) as any
  return payload.create({ collection, data: d, ...sys } as any) as any
}

// ---- sources: the Clerk's list + each archived agenda/notice
const listSrc = await upsert('source-records', 'title', {
  title: data.source.title, owner: data.source.owner, ownerType: 'official', retrievedAt: RETRIEVED, status: 'captured', notes: data.source.notes,
})
const docSrc: Record<string, any> = {}
for (const [key, d] of Object.entries(data.source.documents)) {
  docSrc[key] = await upsert('source-records', 'url', {
    title: `Official ${d.label.toLowerCase()}, December 15, 2026`, url: d.url, owner: data.source.owner, ownerType: 'official',
    retrievedAt: RETRIEVED, status: 'captured', checksumSha256: d.sha256,
    notes: `Archived copy: platform/data/records/2026-12-15/${d.file}. Captions transcribed from the PDF text layer; not yet reviewed by the City Clerk.`,
  })
}

// ---- legislation (merge with any existing record; official agenda caption as title)
const legId: Record<string, number> = {}
for (const l of data.legislation) {
  const ex = await find('legislation', 'identifier', l.identifier)
  const docs = (ex?.documents ?? []).map(keepDoc)
  if (l.documentUrl && !docs.some((d: any) => d.url === l.documentUrl)) docs.push({ label: `${l.identifier} (PDF)`, kind: 'legislation', url: l.documentUrl })
  const listed = `Listed on the December 15, 2026 City Council agenda: ${l.stage}.`
  const summary = [ex?.summary && !ex.summary.includes('December 15, 2026') ? ex.summary : null, listed,
    l.discrepancies.length ? `Discrepancy in the official record (pending Clerk review): ${l.discrepancies.join(' ')}` : null].filter(Boolean).join('\n\n')
  const doc = await upsert('legislation', 'identifier', {
    identifier: l.identifier, slug: ex?.slug ?? slugify(l.identifier), type: ex?.type ?? l.type, title: l.title.slice(0, 250), summary,
    sponsors: l.sponsors.length ? l.sponsors.map((name) => ({ name, verified: true })) : (ex?.sponsors ?? []),
    documents: docs, workflowStatus: 'published', publishedAt: ex?.publishedAt ?? NOW, verificationStatus: ex?.verificationStatus ?? 'unverified',
    sources: [...new Set([...(ex?.sources ?? []).map(idOf), listSrc.id, docSrc[l.meeting].id])],
  })
  legId[l.identifier] = doc.id
}

// ---- meetings (same slugs as the archive importer)
const mtgId: Record<string, number> = {}
for (const m of data.meetings) {
  const slug = `council-${DATE}-${m.key}`
  const ex = await find('meetings', 'slug', slug)
  const mine = m.documents.map((k) => data.source.documents[k])
  const docs = [...(ex?.documents ?? []).filter((d: any) => !mine.some((x) => x.url === d.url)).map(keepDoc),
    ...mine.map((d, i) => ({ label: d.label, kind: m.documents[i] === 'notice' ? 'notice' : 'agenda', session: m.key, url: d.url, checksumSha256: d.sha256, retrievedAt: RETRIEVED }))]
  const participation = [m.participation, m.discrepancies.length ? `Note: ${m.discrepancies.join(' ')}` : null].filter(Boolean).join('\n\n')
  const doc = await upsert('meetings', 'slug', {
    title: m.title, slug, body: 'city_council', meetingType: m.meetingType, startsAt: m.startsAt, timeConfirmed: true,
    location: m.location, participation, meetingStatus: ex?.meetingStatus === 'held' ? 'held' : 'scheduled', documents: docs,
    agendaItems: m.agenda.map((i) => ({ number: i.number, title: i.title, description: i.description ?? null, legislation: (i.legislation ?? []).map((x) => {
      if (!legId[x]) throw new Error(`agenda references ${x}, which is missing from the legislation list`)
      return legId[x]
    }) })),
    workflowStatus: 'published', publishedAt: ex?.publishedAt ?? NOW, verificationStatus: ex?.verificationStatus ?? 'unverified',
    sources: [...new Set([...(ex?.sources ?? []).map(idOf), listSrc.id, ...m.documents.map((k) => docSrc[k].id)])],
  })
  mtgId[m.key] = doc.id
}

// ---- listing actions where the agenda states a reading (outcomes never inferred)
let added = 0
for (const l of data.legislation) {
  const reading = /second reading/i.test(l.stage) ? 'second' : /first reading|introduction/i.test(l.stage) ? 'first' : null
  if (!reading) continue
  const action = reading === 'first' ? 'introduced' : 'second_reading'
  const doc: any = await payload.findByID({ collection: 'legislation', id: legId[l.identifier], depth: 0, overrideAccess: true })
  const actions = (doc.actions ?? []).map((x: any) => ({ ...x, meeting: idOf(x.meeting), vote: idOf(x.vote) }))
  if (actions.some((x: any) => String(x.date).slice(0, 10) === DATE && x.action === action)) continue
  actions.push({ date: DATE, action, meeting: mtgId[l.meeting], evidenceUrl: l.documentUrl ?? data.source.documents.regular.url,
    note: `Listed for ${reading} reading on the December 15, 2026 Council agenda${/postponed/i.test(l.stage) ? ' (postponed from an earlier meeting)' : ''}. Outcome not yet recorded.` })
  await payload.update({ collection: 'legislation', id: doc.id, data: { actions }, ...sys } as any)
  added++
}

console.log(`[dec-15 update] meetings: ${Object.keys(mtgId).length}, legislation: ${Object.keys(legId).length}, listing actions added: ${added}`)
process.exit(0)
