import Link from 'next/link'
import { CivicMap } from '@/components/CivicMap'
import { RequestBadge, categoryLabel, whereLabel } from '@/components/Requests311'
import { PageBand } from '@/components/ui'
import { CONCERN_CATEGORIES, WARDS, wardName } from '@/lib/concernCategories'
import { municipalGeoJSON } from '@/lib/gis'
import { one, pick, qs, type SP } from '@/lib/params'
import { getClient } from '@/lib/payload'
import { publicRequests, requestsGeoJSON } from '@/lib/requests311'
import { fmtShortDate } from '@/lib/time'

export const dynamic = 'force-dynamic'
export const metadata = { title: '311 requests' }

const CATS = CONCERN_CATEGORIES.map((c) => c.value)
export default async function Requests({ searchParams }: { searchParams: SP }) {
  const sp = await searchParams
  const f = { ward: pick(one(sp.ward), WARDS), category: pick(one(sp.category), CATS), state: pick(one(sp.state), ['open', 'closed'] as const) }
  const page = Math.max(1, Number(one(sp.page)) || 1)
  const payload = await getClient()
  const [res, boundary] = await Promise.all([publicRequests(payload, { ...f, page }), municipalGeoJSON(payload)])
  const base = { ward: f.ward, category: f.category, state: f.state }
  return (<>
    <PageBand eyebrow="Orange 311" title="Requests across Orange" crumbs={[{ href: '/311', label: 'Orange 311' }, { label: 'Requests' }]}>
      <p>Every non-emergency request filed through Orange 311. Locations are shown to the block; names, contact details, descriptions and photos are never published.</p>
    </PageBand>
    <div className="container section">
      <form className="filters" method="get" aria-label="Filter requests">
        <div className="field"><label htmlFor="f-category">Problem</label>
          <select id="f-category" name="category" defaultValue={f.category ?? ''}><option value="">All problems</option>{CONCERN_CATEGORIES.map((c) => <option key={c.value} value={c.value}>{c.label}</option>)}</select></div>
        <div className="field"><label htmlFor="f-ward">Ward</label>
          <select id="f-ward" name="ward" defaultValue={f.ward ?? ''}><option value="">All wards</option>{WARDS.map((w) => <option key={w} value={w}>{wardName(w)}</option>)}</select></div>
        <div className="field"><label htmlFor="f-state">Status</label>
          <select id="f-state" name="state" defaultValue={f.state ?? ''}><option value="">Open and closed</option><option value="open">Open</option><option value="closed">Closed</option></select></div>
        <button className="btn" type="submit">Apply</button>
      </form>
      <p className="meta" role="status">{res.total} request{res.total === 1 ? '' : 's'}{res.pages > 1 ? `, page ${res.page} of ${res.pages}` : ''}. Map: filled dots are open, white dots are closed.</p>
      <CivicMap label="311 requests" places={requestsGeoJSON(res.rows) as any} placesLinkBase="/311/requests" boundary={boundary} />
      <div className="table-wrap" style={{ marginTop: 24 }}><table>
        <caption>Requests, newest first</caption>
        <thead><tr><th scope="col">Problem</th><th scope="col">Where</th><th scope="col">Status</th><th scope="col">Filed</th><th scope="col">Closed</th></tr></thead>
        <tbody>{res.rows.length === 0 ? <tr><td colSpan={5}>No requests match these filters.</td></tr> : res.rows.map((r) => (
          <tr key={r.id}><td><Link href={`/311/requests/${r.id}`}>{categoryLabel(r.category)}</Link></td><td>{whereLabel(r)}</td><td><RequestBadge status={r.status} /></td><td>{fmtShortDate(r.createdAt)}</td><td>{r.closedAt ? fmtShortDate(r.closedAt) : '—'}</td></tr>
        ))}</tbody>
      </table></div>
      {res.pages > 1 && <nav aria-label="Pages" style={{ display: 'flex', gap: 16, marginTop: 16 }}>
        {res.page > 1 && <Link href={`/311/requests${qs(base, { page: String(res.page - 1) })}`}>Previous page</Link>}
        {res.page < res.pages && <Link href={`/311/requests${qs(base, { page: String(res.page + 1) })}`}>Next page</Link>}
      </nav>}
    </div>
  </>)
}
