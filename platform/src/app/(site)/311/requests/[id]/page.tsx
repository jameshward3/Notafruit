import Link from 'next/link'
import { notFound } from 'next/navigation'
import { RequestBadge, RequestHistory, categoryLabel, whereLabel } from '@/components/Requests311'
import { PageBand } from '@/components/ui'
import { getLocale } from '@/lib/i18n'
import { getClient } from '@/lib/payload'
import { fmt } from '@/lib/strings'
import { l311 } from '@/lib/strings311'
import { publicRequest } from '@/lib/requests311'
import { fmtDate } from '@/lib/time'

export const dynamic = 'force-dynamic'
export const metadata = { title: '311 request', robots: { index: false } }

export default async function RequestPage({ params }: { params: Promise<{ id: string }> }) {
  const { id } = await params
  const r = /^\d+$/.test(id) ? await publicRequest(await getClient(), Number(id)) : null
  if (!r) notFound()
  const L = l311(await getLocale()), { s } = L
  return (<>
    <PageBand eyebrow="Orange 311" title={categoryLabel(r.category, L)} crumbs={[{ href: '/311', label: 'Orange 311' }, { href: '/311/requests', label: s.requestsCrumb }, { label: fmt(s.requestN, { n: r.id }) }]} />
    <div className="container section layout-side">
      <div>
        <dl className="facts">
          <dt>{s.status}</dt><dd><RequestBadge status={r.status} L={L} /></dd>
          <dt>{s.where}</dt><dd>{whereLabel(r, L)}</dd>
          <dt>{s.filed}</dt><dd>{fmtDate(r.createdAt, {}, L.lang)}</dd>
          {r.closedAt && <><dt>{s.closed}</dt><dd>{fmtDate(r.closedAt, {}, L.lang)}</dd></>}
        </dl>
        <h2>{s.history}</h2>
        <RequestHistory history={r.history} L={L} />
      </div>
      <aside className="panel">
        <p>{s.publicOnlyNote}</p>
        <p><Link href="/311#lookup">{s.filedThis}</Link></p>
        <p><Link href={`/report-a-concern?category=${r.category}`}>{s.reportSimilar}</Link></p>
      </aside>
    </div>
  </>)
}
