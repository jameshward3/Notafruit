'use client'
/** Look up a 311 request by reference number (full details) or phone number (limited view). */
import { useActionState } from 'react'
import { lookupRequest, type LookupState } from '@/actions/lookup311'
import { categoryLabel, statusLabel } from '@/lib/concernCategories'
import { RequestHistory, whereLabel } from './Requests311'

const date = (d: string) => new Intl.DateTimeFormat('en-US', { timeZone: 'America/New_York', month: 'short', day: 'numeric', year: 'numeric' }).format(new Date(d))

export function RequestLookup() {
  const [state, action, pending] = useActionState<LookupState, FormData>(lookupRequest, { status: 'idle' })
  return (
    <div>
      <form action={action} className="field" aria-label="Check a request">
        <label htmlFor="lookup-query">Reference number or phone number<span className="hint">A reference number shows the full request. A phone number lists requests filed with it, without details.</span></label>
        <div style={{ display: 'flex', gap: 8, flexWrap: 'wrap' }}>
          <input id="lookup-query" name="query" type="text" required defaultValue={state.status === 'error' ? state.query : undefined} placeholder="OR-20261208-ABC234 or (973) 555-0100" style={{ flex: '1 1 240px' }} autoComplete="off" />
          <button className="btn" type="submit" disabled={pending}>{pending ? 'Looking up…' : 'Check status'}</button>
        </div>
      </form>
      <div aria-live="polite">
        {state.status === 'error' && <div className="alert alert--warning" role="status"><div>{state.message}</div></div>}
        {state.status === 'reference' && (
          <section className="panel" aria-label={`Request ${state.request.reference}`}>
            <h3 style={{ marginTop: 0 }}>{state.request.reference}: {categoryLabel(state.request.category)}</h3>
            <dl className="facts facts--stacked">
              <dt>Status</dt><dd>{statusLabel(state.request.status)}</dd>
              <dt>Location</dt><dd>{state.request.locationText}</dd>
              <dt>Area shown publicly</dt><dd>{whereLabel(state.request)}</dd>
              <dt>Department</dt><dd>{state.request.department ?? 'Not assigned'}</dd>
              <dt>Filed</dt><dd>{date(state.request.createdAt)}</dd>
              {state.request.closedAt && <><dt>Closed</dt><dd>{date(state.request.closedAt)}</dd></>}
              <dt>Description</dt><dd style={{ whiteSpace: 'pre-wrap' }}>{state.request.description}</dd>
            </dl>
            <h4>History</h4>
            <RequestHistory history={state.request.history} />
          </section>
        )}
        {state.status === 'phone' && (
          <section className="panel" aria-label="Requests filed with this phone number">
            <h3 style={{ marginTop: 0 }}>Requests filed with this phone number</h3>
            <ul className="staff-list">{state.requests.map((r) => (
              <li key={r.maskedReference + r.createdAt}><strong>{categoryLabel(r.category)}</strong> · {statusLabel(r.status)}
                <div className="meta"><code>{r.maskedReference}</code> · filed {date(r.createdAt)}</div></li>
            ))}</ul>
            <p className="meta">For full details and history, enter the complete reference number from your confirmation.</p>
          </section>
        )}
      </div>
    </div>
  )
}
