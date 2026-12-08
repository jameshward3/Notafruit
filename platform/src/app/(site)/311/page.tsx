import Link from 'next/link'
import { ArrowRight, Car, CircleHelp, Construction, Dog, Footprints, HardHat, House, Lightbulb, Rat, Sofa, Trash2, TreeDeciduous, Volume2, type LucideIcon } from 'lucide-react'
import { Notice, PageBand } from '@/components/ui'
import { RequestBadge, categoryLabel, whereLabel } from '@/components/Requests311'
import { RequestLookup } from '@/components/RequestLookup'
import { addDays, SERVICE_LABELS, serviceStatus, type Service } from '@/lib/cityServices'
import { CONCERN_CATEGORIES } from '@/lib/concernCategories'
import { getClient } from '@/lib/payload'
import { publicRequests, publicStats } from '@/lib/requests311'
import { civilDate, fmtDate, fmtShortDate } from '@/lib/time'

export const dynamic = 'force-dynamic'
export const metadata = { title: 'Orange 311', description: 'Report non-emergency problems, check a request, and see today\'s trash, parking and school status.' }

const ICONS: Record<string, LucideIcon> = {
  pothole: Construction, streetlight: Lightbulb, trash: Trash2, dumping: Sofa, sidewalk: Footprints, tree: TreeDeciduous,
  property: House, construction: HardHat, health: Rat, animal: Dog, vehicle: Car, noise: Volume2, other: CircleHelp,
}
const SERVICES: Service[] = ['trash', 'sweeping', 'schools']

export default async function Portal311() {
  const payload = await getClient()
  const [settings, stats, recent] = await Promise.all([
    payload.findGlobal({ slug: 'city-services', depth: 0 }) as Promise<any>,
    publicStats(payload),
    publicRequests(payload, { page: 1 }),
  ])
  const today = civilDate(new Date())
  const tomorrow = addDays(today, 1)
  const noon = (d: string) => `${d}T17:00:00Z`

  return (<>
    <PageBand eyebrow="City of Orange Township" title="Orange 311"><p>Report a non-emergency problem, check on a request, and see today&apos;s City services.</p></PageBand>
    <div className="container section">
      <Notice tone="warning" title="Emergencies: call 911">Use 311 for non-emergency problems only.</Notice>

      <section aria-labelledby="today-h" className="section-tight">
        <h2 id="today-h">Today in Orange <span className="meta" style={{ fontWeight: 400 }}>{fmtDate(noon(today))}</span></h2>
        {settings?.published ? (
          <ul className="status-board">
            {SERVICES.map((svc) => {
              const now = serviceStatus(settings, svc, today), next = serviceStatus(settings, svc, tomorrow)
              return (
                <li key={svc} className={`status-card status-card--${now.tone}`}>
                  <h3>{SERVICE_LABELS[svc]}</h3>
                  <p className="status-card__value">{now.label}</p>
                  <p className="meta">{now.reason}{now.message ? `: ${now.message}` : ''}</p>
                  <p className="meta">Tomorrow: <strong>{next.label}</strong>{next.reason !== now.reason ? ` (${next.reason})` : ''}</p>
                </li>
              )
            })}
          </ul>
        ) : (
          <Notice title="Service status is not published yet">Trash, alternate-side parking and school status will appear here once City staff confirm the schedules. Until then, check orangenj.gov or call City Hall.</Notice>
        )}
      </section>

      <div className="layout-side section-tight">
        <section aria-labelledby="report-h">
          <h2 id="report-h">Report a problem</h2>
          <ul className="cat-tiles">
            {CONCERN_CATEGORIES.map((c) => {
              const Icon = ICONS[c.value] ?? CircleHelp
              return <li key={c.value}><Link href={`/report-a-concern?category=${c.value}`}><Icon size={26} aria-hidden="true" /><span>{c.label}</span></Link></li>
            })}
          </ul>
        </section>
        <aside className="panel" id="lookup" aria-labelledby="lookup-h">
          <h2 id="lookup-h" style={{ fontSize: 'var(--fs-h3)' }}>Check a request</h2>
          <RequestLookup />
        </aside>
      </div>

      <section aria-labelledby="activity-h" className="section-tight">
        <h2 id="activity-h">Requests across Orange</h2>
        <div className="grid grid-3" style={{ gridTemplateColumns: 'repeat(auto-fit, minmax(min(200px, 100%), 1fr))' }}>
          <div className="stat"><span className="stat__label">Filed, last 30 days</span><span className="stat__value">{stats.last30}</span></div>
          <div className="stat"><span className="stat__label">Open now</span><span className="stat__value">{stats.open}</span></div>
          <div className="stat"><span className="stat__label">Closed, last 30 days</span><span className="stat__value">{stats.closed30}</span></div>
          <div className="stat"><span className="stat__label">Typical days to close</span><span className="stat__value">{stats.medianDays == null ? '—' : stats.medianDays < 1 ? '<1' : Math.round(stats.medianDays)}</span><span className="meta">Median, last 90 days</span></div>
        </div>
        <h3>Latest requests</h3>
        {recent.rows.length === 0 ? <p>No requests yet.</p> : (
          <ul className="staff-list">{recent.rows.slice(0, 6).map((r) => (
            <li key={r.id}><Link href={`/311/requests/${r.id}`}><strong>{categoryLabel(r.category)}</strong></Link> <RequestBadge status={r.status} />
              <div className="meta">{whereLabel(r)} · {fmtShortDate(r.createdAt)}</div></li>
          ))}</ul>
        )}
        <p><Link className="cta-link" href="/311/requests">See all requests on the map <ArrowRight size={18} aria-hidden="true" /></Link></p>
      </section>

      {settings?.published && (
        <section aria-labelledby="sched-h" className="section-tight grid grid-2">
          <div>
            <h2 id="sched-h">Trash &amp; recycling schedule</h2>
            {settings.trashSchedule?.length ? (
              <div className="table-wrap"><table>
                <thead><tr><th scope="col">Area</th><th scope="col">Garbage</th><th scope="col">Recycling</th><th scope="col">Notes</th></tr></thead>
                <tbody>{settings.trashSchedule.map((t: any) => <tr key={t.id}><th scope="row">{t.area}</th><td>{t.garbage ?? '—'}</td><td>{t.recycling ?? '—'}</td><td>{t.notes ?? ''}</td></tr>)}</tbody>
              </table></div>
            ) : <p>The collection schedule has not been entered yet.</p>}
            {settings.trashInfo && <p style={{ whiteSpace: 'pre-line' }}>{settings.trashInfo}</p>}
          </div>
          <div>
            <h2>Alternate-side parking</h2>
            <p>{settings.sweepingInfo || 'Follow the posted street-sweeping signs on your block.'}</p>
            <h2>Schools</h2>
            <p>{settings.schoolsInfo || 'Closings and delays are announced by the school district.'}</p>
            {!!settings.holidays?.length && (<>
              <h3>Upcoming holiday changes</h3>
              <ul>{(settings.holidays as any[]).filter((h) => civilDate(h.date) >= today).slice(0, 5).map((h) => (
                <li key={h.id}><strong>{fmtShortDate(noon(civilDate(h.date)))}, {h.name}:</strong> trash {serviceStatus(settings, 'trash', civilDate(h.date)).label.toLowerCase()}, parking rules {serviceStatus(settings, 'sweeping', civilDate(h.date)).label.toLowerCase()}, schools {serviceStatus(settings, 'schools', civilDate(h.date)).label.toLowerCase()}.</li>
              ))}</ul>
            </>)}
          </div>
        </section>
      )}
    </div>
  </>)
}
