/** Shared 311 display pieces (server-safe). */
import { isWard, OPEN_STATUSES } from '@/lib/concernCategories'
import type { HistoryEntry } from '@/lib/requests311'
import { cat311, st311, type L311 } from '@/lib/strings311'
import { fmtShortDate, fmtTime } from '@/lib/time'

export function RequestBadge({ status, L }: { status: string; L: L311 }) {
  const open = OPEN_STATUSES.includes(status as any)
  return <span className={`badge badge--${open ? 'info' : 'success'}`}>{st311(L.s, status)}</span>
}

export const whereLabel = (r: { publicLocation?: string | null; ward?: string | null }, L: L311) =>
  r.publicLocation ? `${r.publicLocation}${isWard(r.ward) ? ` (${L.wards[r.ward]})` : ''}` : isWard(r.ward) ? L.wards[r.ward] : L.s.locationNotShown

export const categoryLabel = (c: string, L: L311) => cat311(L.s, c)

export function RequestHistory({ history, L }: { history: HistoryEntry[]; L: L311 }) {
  if (!history.length) return null
  return (
    <ol className="timeline">
      {history.map((h, i) => (
        <li key={i}><span className={`dot${OPEN_STATUSES.includes(h.status as any) ? '' : ' dot--done'}`} aria-hidden="true" /><strong>{st311(L.s, h.status)}</strong> <span className="meta">{fmtShortDate(h.at, L.lang)}, {fmtTime(h.at, L.lang)}</span>{h.note && <p>{h.note}</p>}</li>
      ))}
    </ol>
  )
}
