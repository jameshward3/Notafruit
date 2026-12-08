import Link from 'next/link'
import { CivicMap } from '@/components/CivicMap'
import { RequestBadge, categoryLabel, whereLabel } from '@/components/Requests311'
import { PageBand } from '@/components/ui'
import { CONCERN_CATEGORIES, WARDS } from '@/lib/concernCategories'
import { getLocale } from '@/lib/i18n'
import { fmt } from '@/lib/strings'
import { l311 } from '@/lib/strings311'
import { municipalGeoJSON } from '@/lib/gis'
import { one, pick, qs, type SP } from '@/lib/params'
import { getClient } from '@/lib/payload'
import { publicRequests, requestsGeoJSON } from '@/lib/requests311'
import { fmtShortDate } from '@/lib/time'

export const dynamic = 'force-dynamic'
export async function generateMetadata() { return { title: `311 · ${l311(await getLocale()).s.requestsCrumb}` } }

const CATS = CONCERN_CATEGORIES.map((c) => c.value)
export default async function Requests({ searchParams }: { searchParams: SP }) {
  const sp = await searchParams
  const f = { ward: pick(one(sp.ward), WARDS), category: pick(one(sp.category), CATS), state: pick(one(sp.state), ['open', 'closed'] as const) }
  const page = Math.max(1, Number(one(sp.page)) || 1)
  const payload = await getClient()
  const [res, boundary] = await Promise.all([publicRequests(payload, { ...f, page }), municipalGeoJSON(payload)])
  const base = { ward: f.ward, category: f.category, state: f.state }
  const L = l311(await getLocale()), { s } = L
  return (<>
    <PageBand eyebrow="Orange 311" title={s.requestsTitle} crumbs={[{ href: '/311', label: 'Orange 311' }, { label: s.requestsCrumb }]}>
      <p>{s.requestsIntro}</p>
    </PageBand>
    <div className="container section">
      <form className="filters" method="get" aria-label={s.filterLabel}>
        <div className="field"><label htmlFor="f-category">{s.problem}</label>
          <select id="f-category" name="category" defaultValue={f.category ?? ''}><option value="">{s.allProblems}</option>{CONCERN_CATEGORIES.map((c) => <option key={c.value} value={c.value}>{categoryLabel(c.value, L)}</option>)}</select></div>
        <div className="field"><label htmlFor="f-ward">{s.ward}</label>
          <select id="f-ward" name="ward" defaultValue={f.ward ?? ''}><option value="">{s.allWards}</option>{WARDS.map((w) => <option key={w} value={w}>{L.wards[w]}</option>)}</select></div>
        <div className="field"><label htmlFor="f-state">{s.status}</label>
          <select id="f-state" name="state" defaultValue={f.state ?? ''}><option value="">{s.openAndClosed}</option><option value="open">{s.open}</option><option value="closed">{s.closed}</option></select></div>
        <button className="btn" type="submit">{s.apply}</button>
      </form>
      <p className="meta" role="status">{fmt(s.countLine, { n: res.total })}{res.pages > 1 ? `, ${fmt(s.pageLine, { p: res.page, n: res.pages })}` : ''}. {s.mapLegend}</p>
      <CivicMap label={s.requestsTitle} places={requestsGeoJSON(res.rows) as any} placesLinkBase="/311/requests" boundary={boundary} />
      <div className="table-wrap" style={{ marginTop: 24 }}><table>
        <caption>{s.newestFirst}</caption>
        <thead><tr><th scope="col">{s.problem}</th><th scope="col">{s.where}</th><th scope="col">{s.status}</th><th scope="col">{s.filed}</th><th scope="col">{s.closed}</th></tr></thead>
        <tbody>{res.rows.length === 0 ? <tr><td colSpan={5}>{s.noMatch}</td></tr> : res.rows.map((r) => (
          <tr key={r.id}><td><Link href={`/311/requests/${r.id}`}>{categoryLabel(r.category, L)}</Link></td><td>{whereLabel(r, L)}</td><td><RequestBadge status={r.status} L={L} /></td><td>{fmtShortDate(r.createdAt, L.lang)}</td><td>{r.closedAt ? fmtShortDate(r.closedAt, L.lang) : '—'}</td></tr>
        ))}</tbody>
      </table></div>
      {res.pages > 1 && <nav aria-label={s.pagesLabel} style={{ display: 'flex', gap: 16, marginTop: 16 }}>
        {res.page > 1 && <Link href={`/311/requests${qs(base, { page: String(res.page - 1) })}`}>{s.prevPage}</Link>}
        {res.page < res.pages && <Link href={`/311/requests${qs(base, { page: String(res.page + 1) })}`}>{s.nextPage}</Link>}
      </nav>}
    </div>
  </>)
}
