import Link from 'next/link'
import { ArrowRight, Car, CircleHelp, Construction, Dog, Footprints, HardHat, House, Lightbulb, Rat, Sofa, Trash2, TreeDeciduous, Volume2, type LucideIcon } from 'lucide-react'
import { Notice, PageBand } from '@/components/ui'
import { RequestBadge, categoryLabel, whereLabel } from '@/components/Requests311'
import { RequestLookup } from '@/components/RequestLookup'
import { addDays, serviceStatus, type DayStatus, type Service } from '@/lib/cityServices'
import { CONCERN_CATEGORIES } from '@/lib/concernCategories'
import { getLocale } from '@/lib/i18n'
import { getClient } from '@/lib/payload'
import { fmt } from '@/lib/strings'
import { l311, rs311, ss311, t311 } from '@/lib/strings311'
import { publicRequests, publicStats } from '@/lib/requests311'
import { civilDate, fmtDate, fmtShortDate } from '@/lib/time'

export const dynamic = 'force-dynamic'
export async function generateMetadata() { return { title: 'Orange 311', description: t311(await getLocale()).intro } }

const ICONS: Record<string, LucideIcon> = {
  pothole: Construction, streetlight: Lightbulb, trash: Trash2, dumping: Sofa, sidewalk: Footprints, tree: TreeDeciduous,
  property: House, construction: HardHat, health: Rat, animal: Dog, vehicle: Car, noise: Volume2, other: CircleHelp,
}
const SERVICES: Service[] = ['trash', 'sweeping', 'schools']

export default async function Portal311({ searchParams }: { searchParams: Promise<{ ref?: string }> }) {
  const { ref } = await searchParams
  const L = l311(await getLocale()), { s } = L
  const label = (d: DayStatus) => ss311(s, d.status)
  const reason = (d: DayStatus) => (d.reasonKey ? rs311(s, d.reasonKey) : d.reason)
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
    <PageBand eyebrow={s.eyebrow} title="Orange 311"><p>{s.intro}</p></PageBand>
    <div className="container section">
      <Notice tone="warning" title={s.emergencyTitle}>{s.emergencyBody}</Notice>

      <section aria-labelledby="today-h" className="section-tight">
        <h2 id="today-h">{s.today} <span className="meta" style={{ fontWeight: 400 }}>{fmtDate(noon(today), {}, L.lang)}</span></h2>
        {settings?.published ? (
          <ul className="status-board">
            {SERVICES.map((svc) => {
              const now = serviceStatus(settings, svc, today), next = serviceStatus(settings, svc, tomorrow)
              return (
                <li key={svc} className={`status-card status-card--${now.tone}`}>
                  <h3>{(s as any)[`svc_${svc}`]}</h3>
                  <p className="status-card__value">{label(now)}</p>
                  <p className="meta">{reason(now)}{now.message ? `: ${now.message}` : ''}</p>
                  <p className="meta">{s.tomorrow}: <strong>{label(next)}</strong>{next.reason !== now.reason ? ` (${reason(next)})` : ''}</p>
                </li>
              )
            })}
          </ul>
        ) : (
          <Notice title={s.notPublishedTitle}>{s.notPublishedBody}</Notice>
        )}
      </section>

      <div className="layout-side section-tight">
        <section aria-labelledby="report-h">
          <h2 id="report-h">{s.reportProblem}</h2>
          <ul className="cat-tiles">
            {CONCERN_CATEGORIES.map((c) => {
              const Icon = ICONS[c.value] ?? CircleHelp
              return <li key={c.value}><Link href={`/report-a-concern?category=${c.value}`}><Icon size={26} aria-hidden="true" /><span>{categoryLabel(c.value, L)}</span></Link></li>
            })}
          </ul>
        </section>
        <aside className="panel" id="lookup" aria-labelledby="lookup-h">
          <h2 id="lookup-h" style={{ fontSize: 'var(--fs-h3)' }}>{s.checkRequest}</h2>
          <RequestLookup L={L} initialQuery={ref?.slice(0, 40)} />
        </aside>
      </div>

      <section aria-labelledby="activity-h" className="section-tight">
        <h2 id="activity-h">{s.requestsAcross}</h2>
        <div className="grid grid-3" style={{ gridTemplateColumns: 'repeat(auto-fit, minmax(min(200px, 100%), 1fr))' }}>
          <div className="stat"><span className="stat__label">{s.filed30}</span><span className="stat__value">{stats.last30}</span></div>
          <div className="stat"><span className="stat__label">{s.openNow}</span><span className="stat__value">{stats.open}</span></div>
          <div className="stat"><span className="stat__label">{s.closed30}</span><span className="stat__value">{stats.closed30}</span></div>
          <div className="stat"><span className="stat__label">{s.typicalDays}</span><span className="stat__value">{stats.medianDays == null ? '—' : stats.medianDays < 1 ? '<1' : Math.round(stats.medianDays)}</span><span className="meta">{s.median90}</span></div>
        </div>
        <h3>{s.latest}</h3>
        {recent.rows.length === 0 ? <p>{s.noRequestsYet}</p> : (
          <ul className="staff-list">{recent.rows.slice(0, 6).map((r) => (
            <li key={r.id}><Link href={`/311/requests/${r.id}`}><strong>{categoryLabel(r.category, L)}</strong></Link> <RequestBadge status={r.status} L={L} />
              <div className="meta">{whereLabel(r, L)} · {fmtShortDate(r.createdAt, L.lang)}</div></li>
          ))}</ul>
        )}
        <p><Link className="cta-link" href="/311/requests">{s.seeAllMap} <ArrowRight size={18} aria-hidden="true" /></Link></p>
      </section>

      {settings?.published && (
        <section aria-labelledby="sched-h" className="section-tight grid grid-2">
          <div>
            <h2 id="sched-h">{s.trashSchedule}</h2>
            {settings.trashSchedule?.length ? (
              <div className="table-wrap"><table>
                <thead><tr><th scope="col">{s.area}</th><th scope="col">{s.garbage}</th><th scope="col">{s.recycling}</th><th scope="col">{s.notes}</th></tr></thead>
                <tbody>{settings.trashSchedule.map((t: any) => <tr key={t.id}><th scope="row">{t.area}</th><td>{t.garbage ?? '—'}</td><td>{t.recycling ?? '—'}</td><td>{t.notes ?? ''}</td></tr>)}</tbody>
              </table></div>
            ) : <p>{s.scheduleMissing}</p>}
            {settings.trashInfo && <p style={{ whiteSpace: 'pre-line' }}>{settings.trashInfo}</p>}
          </div>
          <div>
            <h2>{s.altSide}</h2>
            <p>{settings.sweepingInfo || s.sweepingDefault}</p>
            <h2>{s.schools}</h2>
            <p>{settings.schoolsInfo || s.schoolsDefault}</p>
            {!!settings.holidays?.length && (<>
              <h3>{s.upcomingHolidays}</h3>
              <ul>{(settings.holidays as any[]).filter((h) => civilDate(h.date) >= today).slice(0, 5).map((h) => (
                <li key={h.id}><strong>{fmtShortDate(noon(civilDate(h.date)), L.lang)}, {h.name}:</strong> {fmt(s.holidayLine, Object.fromEntries(SERVICES.map((svc) => [svc, label(serviceStatus(settings, svc, civilDate(h.date))).toLowerCase()])))}</li>
              ))}</ul>
            </>)}
          </div>
        </section>
      )}
    </div>
  </>)
}
