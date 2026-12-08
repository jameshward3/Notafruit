import Link from 'next/link'
import { notFound } from 'next/navigation'
import { RequestBadge, RequestHistory, categoryLabel, whereLabel } from '@/components/Requests311'
import { PageBand } from '@/components/ui'
import { getClient } from '@/lib/payload'
import { publicRequest } from '@/lib/requests311'
import { fmtDate } from '@/lib/time'

export const dynamic = 'force-dynamic'
export const metadata = { title: '311 request', robots: { index: false } }

export default async function RequestPage({ params }: { params: Promise<{ id: string }> }) {
  const { id } = await params
  const r = /^\d+$/.test(id) ? await publicRequest(await getClient(), Number(id)) : null
  if (!r) notFound()
  return (<>
    <PageBand eyebrow="Orange 311" title={categoryLabel(r.category)} crumbs={[{ href: '/311', label: 'Orange 311' }, { href: '/311/requests', label: 'Requests' }, { label: `Request ${r.id}` }]} />
    <div className="container section layout-side">
      <div>
        <dl className="facts">
          <dt>Status</dt><dd><RequestBadge status={r.status} /></dd>
          <dt>Where</dt><dd>{whereLabel(r)}</dd>
          <dt>Filed</dt><dd>{fmtDate(r.createdAt)}</dd>
          {r.closedAt && <><dt>Closed</dt><dd>{fmtDate(r.closedAt)}</dd></>}
        </dl>
        <h2>History</h2>
        <RequestHistory history={r.history} />
      </div>
      <aside className="panel">
        <p>This public page shows the category, block, ward, status and dates only. The resident&apos;s name, contact details, description and photos are never published.</p>
        <p><Link href="/311#lookup">Filed this request? Check it with your reference number</Link></p>
        <p><Link href={`/report-a-concern?category=${r.category}`}>Report a similar problem</Link></p>
      </aside>
    </div>
  </>)
}
