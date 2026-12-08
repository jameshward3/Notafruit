/** Staff-only 311 analytics. Aggregates only; callers must check for a signed-in staff user. */
import type { Payload } from 'payload'
import { OPEN_STATUSES } from './concernCategories'
import { q } from './db'

const OPEN = `r.status IN (${OPEN_STATUSES.map((s) => `'${s}'`).join(',')})`
const DAYS = `EXTRACT(EPOCH FROM r.closed_at - r.created_at) / 86400`
const AGG = `count(*)::int AS total, count(*) FILTER (WHERE ${OPEN})::int AS open,
  percentile_cont(0.5) WITHIN GROUP (ORDER BY ${DAYS}) FILTER (WHERE r.closed_at IS NOT NULL) AS "medianDays"`
export type Row = { key: string | null; total: number; open: number; medianDays: number | null }

/** `days`: only requests filed in the last N days (0 = all time). */
export async function analytics(payload: Payload, days = 0) {
  const since = days > 0 ? `r.created_at > now() - interval '${Math.floor(days)} days'` : 'TRUE'
  const from = `FROM service_requests r WHERE ${since}`
  const [totals, byCategory, byWard, byDepartment, byMonth, oldestOpen] = await Promise.all([
    q<{ total: number; open: number; medianDays: number | null; within7: number; closed: number }>(payload,
      `SELECT ${AGG}, count(*) FILTER (WHERE r.closed_at IS NOT NULL)::int AS closed,
         count(*) FILTER (WHERE r.closed_at IS NOT NULL AND ${DAYS} <= 7)::int AS within7 ${from}`),
    q<Row>(payload, `SELECT r.category AS key, ${AGG} ${from} GROUP BY 1 ORDER BY total DESC`),
    q<Row>(payload, `SELECT r.ward::text AS key, ${AGG} ${from} GROUP BY 1 ORDER BY total DESC`),
    q<Row>(payload, `SELECT d.name AS key, ${AGG} FROM service_requests r
       LEFT JOIN departments_locales d ON d._parent_id = r.department_id AND d._locale = 'en' WHERE ${since} GROUP BY 1 ORDER BY total DESC`),
    q<{ month: string; filed: number; closed: number }>(payload,
      `WITH m AS (SELECT generate_series(date_trunc('month', now() AT TIME ZONE 'America/New_York') - interval '11 months',
                                         date_trunc('month', now() AT TIME ZONE 'America/New_York'), interval '1 month') AS month)
       SELECT to_char(m.month, 'YYYY-MM') AS month,
         (SELECT count(*)::int FROM service_requests r WHERE date_trunc('month', r.created_at AT TIME ZONE 'America/New_York') = m.month) AS filed,
         (SELECT count(*)::int FROM service_requests r WHERE date_trunc('month', r.closed_at AT TIME ZONE 'America/New_York') = m.month) AS closed
       FROM m ORDER BY m.month`),
    q<{ id: number; reference: string; category: string; ward: string | null; status: string; daysOpen: number; department: string | null }>(payload,
      `SELECT r.id, r.reference, r.category, r.ward::text AS ward, r.status::text AS status,
         floor(EXTRACT(EPOCH FROM now() - r.created_at) / 86400)::int AS "daysOpen", d.name AS department
       FROM service_requests r LEFT JOIN departments_locales d ON d._parent_id = r.department_id AND d._locale = 'en'
       WHERE ${OPEN} ORDER BY r.created_at LIMIT 15`),
  ])
  return { totals: totals[0], byCategory, byWard, byDepartment, byMonth, oldestOpen }
}
