/**
 * ONE-TIME UPDATE: December 1, 2026 City Council meetings (Special, Conference,
 * Regular) and the 31 ordinances/resolutions on their agendas.
 *
 * Source: the three official agenda PDFs linked from
 * https://orangetwpnjcc.org/meetings/2026-meetings-2/ (archived unmodified in
 * data/records/2026-12-01/ with SHA256SUMS). Captions were transcribed from the
 * PDF text layer and reviewed; data/records/2026-12-01/meeting.json.
 *
 * Follows scripts/crawl/import-council.ts conventions: same meeting slugs
 * (council-2026-12-01-<session>), "listed for first/second reading" actions only
 * where the agenda states a reading, outcomes NOT inferred, verificationStatus
 * 'unverified' until the Clerk reviews, no subscriber notifications.
 *
 * Idempotent (upserts; adds each listing action once). Runs before `next build`
 * on Vercel (see package.json "build"), where DATABASE_URL is available; it can
 * also be run by hand: `tsx scripts/one-time/council-2026-12-01.ts`.
 * Remove it from the build once the update is live.
 */
import 'dotenv/config'
import { readFileSync } from 'node:fs'
import { join } from 'node:path'
import { getPayload, type CollectionSlug } from 'payload'
import config from '../../src/payload.config'

if (process.env.SKIP_ONE_TIME_UPDATES === '1') { console.log('[dec-1 update] skipped (SKIP_ONE_TIME_UPDATES=1)'); process.exit(0) }
if (!process.env.DATABASE_URL) { console.log('[dec-1 update] skipped: DATABASE_URL not set in this build'); process.exit(0) }

const DIR = join(process.cwd(), 'data', 'records', '2026-12-01')
type Leg = { identifier: string; type: 'ordinance' | 'resolution' | 'bond_ordinance'; title: string; meeting: string; stage: string; sponsors: string[]; evidenceUrl: string; documentOnWebsite: boolean; discrepancies: string[] }
type Mtg = { key: 'special' | 'conference' | 'regular'; title: string; meetingType: string; startsAt: string; location: string; participation: string; discrepancies: string[]; agenda: { number: string; title: string; description?: string; legislation?: string[] }[] }
const data = JSON.parse(readFileSync(join(DIR, 'meeting.json'), 'utf8')) as { source: { meetingsPage: string; retrievedAt: string; agendas: Record<string, { url: string; file: string }> }; meetings: Mtg[]; legislation: Leg[] }
const sums = Object.fromEntries(readFileSync(join(DIR, 'SHA256SUMS'), 'utf8').trim().split('\n').map((l) => { const [h, f] = l.trim().split(/\s+/); return [f, h] }))

const payload = await getPayload({ config })
const sys = { overrideAccess: true, context: { system: true, skipNotify: true } } as const
const NOW = new Date().toISOString()
const RETRIEVED = `${data.source.retrievedAt}T12:00:00.000Z`
const DATE = '2026-12-01'
const slugify = (s: string) => s.toLowerCase().normalize('NFKD').replace(/[^a-z0-9]+/g, '-').replace(/^-+|-+$/g, '').slice(0, 80).replace(/-+$/g, '')
const idOf = (v: any) => (v && typeof v === 'object' ? v.id : v)

async function find(collection: CollectionSlug, key: string, value: unknown) {
  return (await payload.find({ collection, where: { [key]: { equals: value } }, limit: 1, depth: 0, overrideAccess: true })).docs[0] as any
}
async function upsert(collection: CollectionSlug, key: string, data: Record<string, any>) {
  const found = await find(collection, key, data[key])
  if (found) return payload.update({ collection, id: found.id, data, ...sys } as any) as any
  return payload.create({ collection, data, ...sys } as any) as any
}

// ---- sources
const pageSrc = await upsert('source-records', 'url', {
  title: '2026 Meetings — City Council meetings archive (orangetwpnjcc.org)', url: data.source.meetingsPage,
  owner: 'City of Orange Township City Council', ownerType: 'official', retrievedAt: RETRIEVED, status: 'captured',
  notes: 'Imported from the official Council website. Not yet reviewed by the City Clerk.',
})
const agendaSrc: Record<string, any> = {}
for (const [key, a] of Object.entries(data.source.agendas)) {
  agendaSrc[key] = await upsert('source-records', 'url', {
    title: `Official agenda — ${key} meeting, December 1, 2026`, url: a.url, owner: 'Office of the Municipal Clerk, City of Orange Township',
    ownerType: 'official', retrievedAt: RETRIEVED, status: 'captured', checksumSha256: sums[a.file],
    notes: `Archived copy: platform/data/records/2026-12-01/${a.file}. Captions transcribed from the PDF text layer; not yet reviewed by the City Clerk.`,
  })
}

// ---- legislation (merge with any existing record)
const fmtDay = (d: string) => new Date(`${d}T12:00:00Z`).toLocaleDateString('en-US', { month: 'long', day: 'numeric', year: 'numeric', timeZone: 'UTC' })
const reading = (stage: string) => (/second reading/i.test(stage) ? 'second' : /first reading|introduction/i.test(stage) ? 'first' : undefined)
const legId: Record<string, number> = {}
for (const l of data.legislation) {
  const ex = await find('legislation', 'identifier', l.identifier)
  const docs = [...(ex?.documents ?? []).map((d: any) => ({ label: d.label, kind: d.kind, session: d.session, url: d.url, checksumSha256: d.checksumSha256, retrievedAt: d.retrievedAt, text: d.text }))]
  if (l.documentOnWebsite && !docs.some((d) => d.url === l.evidenceUrl)) docs.push({ label: `${l.identifier} (PDF)`, kind: 'legislation', url: l.evidenceUrl })
  const listedNote = `Listed on the December 1, 2026 City Council agenda: ${l.stage}.`
  const summary = [ex?.summary && !ex.summary.includes('December 1, 2026') ? ex.summary : null, listedNote,
    l.discrepancies.length ? `Discrepancy in the official record (pending Clerk review): ${l.discrepancies.join(' ')}` : null].filter(Boolean).join('\n\n')
  const doc = await upsert('legislation', 'identifier', {
    identifier: l.identifier, slug: ex?.slug ?? slugify(l.identifier), type: l.type, title: l.title.slice(0, 250), summary,
    sponsors: l.sponsors.length ? l.sponsors.map((name) => ({ name, verified: true })) : (ex?.sponsors ?? []),
    documents: docs, workflowStatus: 'published', publishedAt: ex?.publishedAt ?? NOW, verificationStatus: ex?.verificationStatus ?? 'unverified',
    sources: [...new Set([...(ex?.sources ?? []).map(idOf), pageSrc.id, agendaSrc[l.meeting].id])],
  })
  legId[l.identifier] = doc.id
}

// ---- meetings (same slugs as the archive importer)
const SESSION_TITLE: Record<string, string> = { special: 'City Council • Special meeting', conference: 'City Council • Conference meeting', regular: 'City Council • Regular meeting' }
const mtgId: Record<string, number> = {}
for (const m of data.meetings) {
  const slug = `council-${DATE}-${m.key}`
  const ex = await find('meetings', 'slug', slug)
  const a = data.source.agendas[m.key]
  const docs = [...(ex?.documents ?? []).filter((d: any) => d.url !== a.url).map((d: any) => ({ label: d.label, kind: d.kind, session: d.session, url: d.url, checksumSha256: d.checksumSha256, retrievedAt: d.retrievedAt, text: d.text })),
    { label: `Agenda — ${m.key[0].toUpperCase()}${m.key.slice(1)} meeting`, kind: 'agenda', session: m.key, url: a.url, checksumSha256: sums[a.file], retrievedAt: RETRIEVED }]
  const participation = [m.participation, m.discrepancies.length ? `Note: ${m.discrepancies.join(' ')}` : null].filter(Boolean).join('\n\n')
  const doc = await upsert('meetings', 'slug', {
    title: ex?.title?.startsWith(SESSION_TITLE[m.key]) ? ex.title : SESSION_TITLE[m.key], slug, body: 'city_council',
    meetingType: m.meetingType, startsAt: m.startsAt, timeConfirmed: true, location: m.location, participation,
    meetingStatus: ex?.meetingStatus === 'held' ? 'held' : 'scheduled', documents: docs,
    agendaItems: m.agenda.map((i) => ({ number: i.number, title: i.title, description: i.description ?? null, legislation: (i.legislation ?? []).map((x) => {
      if (!legId[x]) throw new Error(`agenda references ${x}, which is missing from the legislation list`)
      return legId[x]
    }) })),
    workflowStatus: 'published', publishedAt: ex?.publishedAt ?? NOW, verificationStatus: ex?.verificationStatus ?? 'unverified',
    sources: [...new Set([...(ex?.sources ?? []).map(idOf), pageSrc.id, agendaSrc[m.key].id])],
  })
  mtgId[m.key] = doc.id
}

// ---- listing actions (only where the agenda states a reading; outcomes are never inferred)
let added = 0
for (const l of data.legislation) {
  const r = reading(l.stage)
  if (!r) continue
  const action = r === 'first' ? 'introduced' : 'second_reading'
  const doc: any = await payload.findByID({ collection: 'legislation', id: legId[l.identifier], depth: 0, overrideAccess: true })
  const actions = (doc.actions ?? []).map((x: any) => ({ ...x, meeting: idOf(x.meeting), vote: idOf(x.vote) }))
  if (actions.some((x: any) => String(x.date).slice(0, 10) === DATE && x.action === action)) continue
  actions.push({ date: DATE, action, meeting: mtgId[l.meeting === 'special' ? 'special' : 'regular'],
    note: `Listed for ${r} reading on the December 1, 2026 Council agenda. Outcome not yet recorded.`, evidenceUrl: l.evidenceUrl })
  await payload.update({ collection: 'legislation', id: doc.id, data: { actions }, ...sys } as any)
  added++
}

console.log(`[dec-1 update] meetings: ${Object.keys(mtgId).length}, legislation: ${Object.keys(legId).length}, listing actions added: ${added} (${fmtDay(DATE)})`)
process.exit(0)
