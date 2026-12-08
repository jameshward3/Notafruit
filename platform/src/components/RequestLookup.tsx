'use client'
/** Look up a 311 request by reference number (full details) or phone number (limited view). */
import { useActionState } from 'react'
import { lookupRequest, type LookupState } from '@/actions/lookup311'
import { fmt } from '@/lib/strings'
import { cat311, st311, type L311 } from '@/lib/strings311'
import { fmtShortDate } from '@/lib/time'
import { RequestHistory, whereLabel } from './Requests311'

export function RequestLookup({ L, initialQuery }: { L: L311; initialQuery?: string }) {
  const { s } = L
  const date = (d: string) => fmtShortDate(d, L.lang)
  const [state, action, pending] = useActionState<LookupState, FormData>(lookupRequest, { status: 'idle' })
  return (
    <div>
      <form action={action} className="field" aria-label={s.checkRequest}>
        <label htmlFor="lookup-query">{s.lookupLabel}<span className="hint">{s.lookupHint}</span></label>
        <div style={{ display: 'flex', gap: 8, flexWrap: 'wrap' }}>
          <input id="lookup-query" name="query" type="text" required defaultValue={state.status === 'error' ? state.query : initialQuery} placeholder={s.lookupPlaceholder} style={{ flex: '1 1 240px' }} autoComplete="off" />
          <button className="btn" type="submit" disabled={pending}>{pending ? s.lookingUp : s.checkStatus}</button>
        </div>
      </form>
      <div aria-live="polite">
        {state.status === 'error' && <div className="alert alert--warning" role="status"><div>{state.message}</div></div>}
        {state.status === 'reference' && (
          <section className="panel" aria-label={state.request.reference}>
            <h3 style={{ marginTop: 0 }}>{state.request.reference}: {cat311(s, state.request.category)}</h3>
            <dl className="facts facts--stacked">
              <dt>{s.status}</dt><dd>{st311(s, state.request.status)}</dd>
              <dt>{s.location}</dt><dd>{state.request.locationText}</dd>
              <dt>{s.areaPublic}</dt><dd>{whereLabel(state.request, L)}</dd>
              <dt>{s.department}</dt><dd>{state.request.department ?? s.notAssigned}</dd>
              <dt>{s.filed}</dt><dd>{date(state.request.createdAt)}</dd>
              {state.request.closedAt && <><dt>{s.closed}</dt><dd>{date(state.request.closedAt)}</dd></>}
              <dt>{s.description}</dt><dd style={{ whiteSpace: 'pre-wrap' }}>{state.request.description}</dd>
            </dl>
            <h4>{s.history}</h4>
            <RequestHistory history={state.request.history} L={L} />
          </section>
        )}
        {state.status === 'phone' && (
          <section className="panel" aria-label={s.phoneResults}>
            <h3 style={{ marginTop: 0 }}>{s.phoneResults}</h3>
            <ul className="staff-list">{state.requests.map((r) => (
              <li key={r.maskedReference + r.createdAt}><strong>{cat311(s, r.category)}</strong> · {st311(s, r.status)}
                <div className="meta"><code>{r.maskedReference}</code> · {fmt(s.filedOn, { date: date(r.createdAt) })}</div></li>
            ))}</ul>
            <p className="meta">{s.phoneFoot}</p>
          </section>
        )}
      </div>
    </div>
  )
}
