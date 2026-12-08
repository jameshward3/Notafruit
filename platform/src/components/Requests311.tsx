/** Shared 311 display pieces (server-safe). */
import { categoryLabel, isWard, OPEN_STATUSES, statusLabel, wardName } from '@/lib/concernCategories'
import type { HistoryEntry } from '@/lib/requests311'
import { fmtShortDate, fmtTime } from '@/lib/time'

export function RequestBadge({ status }: { status: string }) {
  const open = OPEN_STATUSES.includes(status as any)
  return <span className={`badge badge--${open ? 'info' : 'success'}`}>{statusLabel(status)}</span>
}

export const whereLabel = (r: { publicLocation?: string | null; ward?: string | null }) =>
  r.publicLocation ? `${r.publicLocation}${isWard(r.ward) ? ` (${wardName(r.ward)})` : ''}` : isWard(r.ward) ? wardName(r.ward) : 'Location not shown'

export function RequestHistory({ history }: { history: HistoryEntry[] }) {
  if (!history.length) return null
  return (
    <ol className="timeline">
      {history.map((h, i) => (
        <li key={i}><span className={`dot${OPEN_STATUSES.includes(h.status as any) ? '' : ' dot--done'}`} aria-hidden="true" /><strong>{statusLabel(h.status)}</strong> <span className="meta">{fmtShortDate(h.at)}, {fmtTime(h.at)}</span>{h.note && <p>{h.note}</p>}</li>
      ))}
    </ol>
  )
}

export { categoryLabel }
