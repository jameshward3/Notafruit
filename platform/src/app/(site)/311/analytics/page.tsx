/** Staff-only 311 analytics. Never cached, never indexed. */
import Link from 'next/link'
import { headers } from 'next/headers'
import type { ReactNode } from 'react'
import { PageBand } from '@/components/ui'
import { RequestBadge } from '@/components/Requests311'
import { l311 } from '@/lib/strings311'
import { analytics, type Row } from '@/lib/analytics311'
import { categoryLabel, isWard, wardName } from '@/lib/concernCategories'
import { one, pick, type SP } from '@/lib/params'
import { getClient, staffUser } from '@/lib/payload'

export const dynamic = 'force-dynamic'
export const metadata = { title: '311 analytics', robots: { index: false, follow: false } }

const PERIODS = [['30', 'Last 30 days'], ['90', 'Last 90 days'], ['365', 'Last 12 months'], ['0', 'All time']] as const
const days = (v: number | null) => (v == null ? '—' : v < 1 ? '<1' : v.toFixed(1))

function Bars({ rows, label }: { rows: { label: ReactNode; value: number; note?: ReactNode }[]; label: string }) {
  const max = Math.max(1, ...rows.map((r) => r.value))
  if (!rows.length) return <p>No requests in this period.</p>
  return (
    <ul className="hbars" aria-label={label}>{rows.map((r, i) => (
      <li key={i}><div className="hbars__head"><span>{r.label}</span><strong className="tabular">{r.value}</strong></div>
        <div className="hbars__track" aria-hidden="true"><div className="hbars__fill" style={{ width: `${Math.max(0.5, (r.value / max) * 100)}%` }} /></div>
        {r.note && <div className="meta">{r.note}</div>}</li>
    ))}</ul>
  )
}
const breakdown = (rows: Row[], name: (k: string | null) => string) =>
  rows.map((r) => ({ label: name(r.key), value: r.total, note: <>{r.open} open · median {days(r.medianDays)} days to close</> }))

export default async function Analytics({ searchParams }: { searchParams: SP }) {
  if (!(await staffUser(await headers()))) {
    return <div className="container section prose"><h1>Sign in to see 311 analytics</h1><p>Analytics are for signed-in City staff. <Link href="/admin/login?redirect=%2F311%2Fanalytics">Staff sign-in</Link></p></div>
  }
  const period = pick(one((await searchParams).days), PERIODS.map((p) => p[0])) ?? '90'
  const a = await analytics(await getClient(), Number(period))
  const t = a.totals
  const monthMax = Math.max(1, ...a.byMonth.map((m) => Math.max(m.filed, m.closed)))
  return (<>
    <PageBand eyebrow="Orange 311 · Staff" title="311 analytics" crumbs={[{ href: '/311', label: 'Orange 311' }, { label: 'Analytics' }]} />
    <div className="container section">
      <form method="get" className="filters" aria-label="Period">
        <div className="field"><label htmlFor="days">Requests filed in</label>
          <select id="days" name="days" defaultValue={period}>{PERIODS.map(([v, l]) => <option key={v} value={v}>{l}</option>)}</select></div>
        <button className="btn" type="submit">Update</button>
        <Link href="/admin/collections/service-requests">Manage requests in the CMS</Link>
      </form>

      <div className="grid grid-3 section-tight" style={{ gridTemplateColumns: 'repeat(auto-fit, minmax(min(180px, 100%), 1fr))' }}>
        <div className="stat"><span className="stat__label">Requests</span><span className="stat__value">{t.total}</span></div>
        <div className="stat"><span className="stat__label">Open</span><span className="stat__value">{t.open}</span></div>
        <div className="stat"><span className="stat__label">Closed</span><span className="stat__value">{t.closed}</span></div>
        <div className="stat"><span className="stat__label">Median days to close</span><span className="stat__value">{days(t.medianDays)}</span></div>
        <div className="stat"><span className="stat__label">Closed within 7 days</span><span className="stat__value">{t.closed ? `${Math.round((t.within7 / t.closed) * 100)}%` : '—'}</span></div>
      </div>

      <section className="section-tight" aria-labelledby="trend-h">
        <h2 id="trend-h">Filed and closed by month</h2>
        <div className="table-wrap"><table>
          <thead><tr><th scope="col">Month</th><th scope="col" className="num">Filed</th><th scope="col" className="num">Closed</th><th scope="col">Trend</th></tr></thead>
          <tbody>{a.byMonth.map((m) => (
            <tr key={m.month}><th scope="row">{new Date(`${m.month}-15T12:00:00Z`).toLocaleDateString('en-US', { month: 'short', year: 'numeric' })}</th>
              <td className="num">{m.filed}</td><td className="num">{m.closed}</td>
              <td style={{ minWidth: 160 }} aria-hidden="true">
                <div className="hbars__track"><div className="hbars__fill" style={{ width: `${(m.filed / monthMax) * 100}%` }} /></div>
                <div className="hbars__track"><div className="hbars__fill" style={{ width: `${(m.closed / monthMax) * 100}%`, background: 'var(--gold)' }} /></div></td></tr>
          ))}</tbody>
        </table></div>
        <p className="meta">In each trend cell the navy bar is filed and the gold bar is closed. Covers the last 12 months regardless of the period above.</p>
      </section>

      <div className="grid grid-2 section-tight">
        <section aria-labelledby="cat-h"><h2 id="cat-h">By problem</h2><Bars label="Requests by problem" rows={breakdown(a.byCategory, (k) => categoryLabel(k ?? ''))} /></section>
        <section aria-labelledby="ward-h"><h2 id="ward-h">By ward</h2><Bars label="Requests by ward" rows={breakdown(a.byWard, (k) => (isWard(k) ? wardName(k) : 'Ward unknown'))} /></section>
        <section aria-labelledby="dept-h"><h2 id="dept-h">By department</h2><Bars label="Requests by department" rows={breakdown(a.byDepartment, (k) => k ?? 'No department (sent to the Clerk)')} /></section>
      </div>

      <section className="section-tight" aria-labelledby="old-h">
        <h2 id="old-h">Oldest open requests</h2>
        {a.oldestOpen.length === 0 ? <p>No open requests.</p> : (
          <div className="table-wrap"><table>
            <thead><tr><th scope="col">Reference</th><th scope="col">Problem</th><th scope="col">Ward</th><th scope="col">Department</th><th scope="col">Status</th><th scope="col" className="num">Days open</th></tr></thead>
            <tbody>{a.oldestOpen.map((r) => (
              <tr key={r.id}><td><Link href={`/admin/collections/service-requests/${r.id}`}>{r.reference}</Link></td><td>{categoryLabel(r.category)}</td>
                <td>{isWard(r.ward) ? wardName(r.ward) : '—'}</td><td>{r.department ?? '—'}</td><td><RequestBadge status={r.status} L={l311('en')} /></td><td className="num">{r.daysOpen}</td></tr>
            ))}</tbody>
          </table></div>
        )}
      </section>
    </div>
  </>)
}
