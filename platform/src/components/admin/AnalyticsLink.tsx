/** Admin sidebar link to the staff 311 analytics dashboard. */
import Link from 'next/link'

export function AnalyticsLink() {
  return <Link href="/311/analytics" className="nav__link" style={{ display: 'block', padding: '8px 0' }}>311 analytics</Link>
}
