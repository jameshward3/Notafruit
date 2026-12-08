'use client'
import Link from 'next/link'
import { useActionState, useEffect, useRef, useState } from 'react'
import { concernAction, type FormState } from '@/actions/public'
import { ConcernEmail } from './ConcernEmail'
import { LocationPicker } from './LocationPicker'
import { CONCERN_CATEGORIES, WARDS, type ConcernCategory } from '@/lib/concernCategories'
import { answerField, CLOSER, codeReferenceFor, QUESTIONS, TRIAGE, type CodeReference } from '@/lib/concernQuestions'
import { fmt } from '@/lib/strings'
import { cat311, type Strings311 } from '@/lib/strings311'

const MAX_PHOTOS = 3

/** Shrinks a photo in the browser (max 1600 px JPEG) so uploads stay small on mobile data. The server re-encodes it anyway. */
async function shrink(file: File): Promise<File> {
  try {
    const bmp = await createImageBitmap(file, { imageOrientation: 'from-image' })
    const scale = Math.min(1, 1600 / Math.max(bmp.width, bmp.height))
    const canvas = document.createElement('canvas')
    canvas.width = Math.round(bmp.width * scale); canvas.height = Math.round(bmp.height * scale)
    canvas.getContext('2d')!.drawImage(bmp, 0, 0, canvas.width, canvas.height)
    const blob = await new Promise<Blob | null>((res) => canvas.toBlob(res, 'image/jpeg', 0.85))
    return blob ? new File([blob], file.name.replace(/\.\w+$/, '') + '.jpg', { type: 'image/jpeg' }) : file
  } catch { return file } // unreadable here: let the server decide
}

export function ConcernForm({ defaultCategory = 'pothole', s, locale, wardLabels, qLabels, codeRefs }: {
  defaultCategory?: string; s: Strings311; locale: string; wardLabels: Record<string, string>; qLabels: Record<string, string>; codeRefs: CodeReference[]
}) {
  const [state, action, pending] = useActionState<FormState, FormData>(concernAction, { status: 'idle' })
  const [photoNote, setPhotoNote] = useState('')
  const v = (f: string) => (state.status === 'error' ? state.values?.[f] : undefined)
  const [category, setCategory] = useState<ConcernCategory>((v('category') ?? defaultCategory) as ConcernCategory)
  const [step, setStep] = useState(0)
  const [clientErrors, setClientErrors] = useState<Record<string, string>>({})
  const [closer, setCloser] = useState<{ field: string; alt: ConcernCategory } | null>(null)
  const [dismissed, setDismissed] = useState<string[]>([])
  const [triage, setTriage] = useState<{ open: boolean; area?: string; pick?: ConcernCategory }>({ open: false })
  const [review, setReview] = useState<Record<string, string>>({})
  const form = useRef<HTMLFormElement>(null)
  const heading = useRef<HTMLHeadingElement>(null)
  const shown = useRef(0)

  const STEPS = [s.stepProblem, s.stepDetails, s.stepLocation, s.stepContact, s.stepReview]
  const STEP_OF: [RegExp, number][] = [[/^category$/, 0], [/^(d_|description|photos)/, 1], [/^(locationText|ward|pin)/, 2], [/^(contact|notify)/, 3]]
  const stepOf = (field: string) => STEP_OF.find(([re]) => re.test(field))?.[1] ?? 4

  // A server-side error sends the resident back to the step with the first problem.
  const [answered, setAnswered] = useState(state)
  if (state !== answered) {
    setAnswered(state)
    if (state.status === 'error' && state.errors?.length) setStep(stepOf(state.errors[0].field))
  }
  // Move focus to the new step's heading (not on first render).
  useEffect(() => { if (shown.current !== step) heading.current?.focus(); shown.current = step }, [step])

  const onPhotos = async (e: React.ChangeEvent<HTMLInputElement>) => {
    const input = e.currentTarget
    const picked = [...(input.files ?? [])]
    if (picked.length > MAX_PHOTOS) { input.value = ''; setPhotoNote(s.photosTooMany); return }
    setPhotoNote(s.photosPreparing)
    const dt = new DataTransfer()
    for (const f of await Promise.all(picked.map(shrink))) dt.items.add(f)
    input.files = dt.files
    setPhotoNote(picked.length ? fmt(s.photosReady, { n: picked.length }) : '')
  }
  const err = (f: string) => clientErrors[f] ?? (state.status === 'error' ? state.errors?.find((e) => e.field === f)?.message : undefined)

  if (state.status === 'ok') return (
    <div>
      <div className="alert alert--success" role="status" tabIndex={-1}>
        <div><strong>{fmt(s.receivedRef, { ref: state.reference ?? '' })}</strong><p>{state.message}</p>
          {!!state.routedTo?.length && <ul>{state.routedTo.map((r) => <li key={r}>{r}</li>)}</ul>}
          {state.updates && <p>{s.updatesOn}</p>}
          <p>{s.keepRefPre}<Link href={`/311?ref=${state.reference}#lookup`}>{s.keepRefLink}</Link>{s.keepRefPost}</p></div>
      </div>
      {state.email && state.email.to.length > 0 && state.reference && state.token &&
        <ConcernEmail email={state.email} photoUrls={state.photoUrls ?? []} reference={state.reference} token={state.token} s={s} />}
    </div>
  )

  const values = () => Object.fromEntries([...new FormData(form.current!).entries()].filter(([, x]) => typeof x === 'string')) as Record<string, string>
  /** Checks the current step in the browser (the server checks everything again). */
  const check = (n: number) => {
    const d = values(), e: Record<string, string> = {}
    if (n === 1) {
      const first = QUESTIONS[category][0]
      if (first && !d[answerField(first.key)]) e[answerField(first.key)] = s.err_answer
      if ((d.description ?? '').trim().length < 10) e.description = s.err_description
    }
    if (n === 2 && (d.locationText ?? '').trim().length < 3) e.locationText = s.err_locationText
    if (n === 3) {
      if (d.contactEmail && !/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(d.contactEmail)) e.contactEmail = s.err_contactEmail
      if (d.notifyEmail && !d.contactEmail) e.notifyEmail = s.err_notifyEmail
      if (d.notifySms && (d.contactPhone ?? '').replace(/\D/g, '').slice(-10).length !== 10) e.notifySms = s.err_notifySms
    }
    setClientErrors(e)
    if (Object.keys(e).length) { form.current?.querySelector<HTMLElement>(`[name="${Object.keys(e)[0]}"]`)?.focus(); return false }
    return true
  }
  const go = (n: number) => { if (n === 4) setReview(values()); setStep(n); setCloser(null) }
  const next = () => { if (check(step)) go(step + 1) }
  const choose = (c: ConcernCategory) => { setCategory(c); setDismissed([]); setCloser(null) }
  const ql = (k: string) => qLabels[k] ?? k

  const f = (name: string, label: string, hint?: string, type = 'text', required = false) => (
    <div className="field">
      <label htmlFor={name}>{label}{!required && ` ${s.optional}`}{hint && <span className="hint">{hint}</span>}</label>
      {type === 'textarea' ? <textarea id={name} name={name} defaultValue={v(name)} required={required} aria-invalid={!!err(name)} aria-describedby={err(name) ? `${name}-err` : undefined} />
        : <input id={name} name={name} type={type} defaultValue={v(name)} required={required} aria-invalid={!!err(name)} aria-describedby={err(name) ? `${name}-err` : undefined} autoComplete={type === 'email' ? 'email' : type === 'tel' ? 'tel' : undefined} />}
      {err(name) && <p id={`${name}-err`} className="field-error">{err(name)}</p>}
    </div>
  )
  const radio = { fontWeight: 400, display: 'flex', gap: 8, alignItems: 'center', minHeight: 44 } as const
  const code = step === 4 ? codeReferenceFor(codeRefs, category, review) : null
  const done = step, left = STEPS.length - step - 1

  return (
    <form ref={form} action={action} noValidate key={state.status === 'error' ? JSON.stringify(state.values) : 'new'}
      onSubmit={(e) => { if (step < 4) { e.preventDefault(); next() } }}>
      <nav aria-label={s.progressLabel} className="form-progress">
        <p className="meta" style={{ margin: 0 }}><strong>{fmt(s.progressStep, { n: step + 1, total: STEPS.length, name: STEPS[step] })}</strong>{' · '}{left ? fmt(s.progressLeft, { done, left }) : s.progressLast}</p>
        <div className="form-progress__bar" aria-hidden="true"><span style={{ width: `${(step / (STEPS.length - 1)) * 100}%` }} /></div>
        <ol className="form-progress__steps">
          {STEPS.map((name, i) => (
            <li key={name} className={i < step ? 'is-done' : i === step ? 'is-current' : undefined} aria-current={i === step ? 'step' : undefined}>
              {i < step ? <button type="button" onClick={() => go(i)}><span aria-hidden="true">✓</span> {name}<span className="sr-only"> ({s.stepDone})</span></button>
                : <span><span aria-hidden="true">{i + 1}</span> {name}</span>}
            </li>
          ))}
        </ol>
      </nav>

      {state.status === 'error' && <div className="alert alert--warning" role="alert"><div><strong>{state.message}</strong>{state.errors && <ul>{state.errors.map((e) => <li key={e.field}><a href={`#${e.field}`} onClick={() => go(stepOf(e.field))}>{e.message}</a></li>)}</ul>}</div></div>}
      <h2 ref={heading} tabIndex={-1} style={{ fontSize: 'var(--fs-h3)' }}>{STEPS[step]}</h2>

      {/* Step 1: problem type, with "help me choose" */}
      <div hidden={step !== 0}>
        <div className="panel" style={{ marginBottom: 16 }}>
          {!triage.open ? <button type="button" className="btn btn--secondary" onClick={() => setTriage({ open: true })}>{s.triageOpen}</button> : (
            <div>
              {!triage.area && (<fieldset style={{ border: 0, padding: 0 }}><legend className="label">{s.triageQ}</legend>
                <div style={{ display: 'flex', flexWrap: 'wrap', gap: 8 }}>{TRIAGE.map((t) => (
                  <button key={t.key} type="button" className="btn btn--secondary" onClick={() => setTriage({ open: true, area: t.key, pick: t.options.length === 1 ? t.options[0] : undefined })}>{(s as any)[`t_${t.key}`]}</button>
                ))}</div></fieldset>)}
              {triage.area && !triage.pick && (<fieldset style={{ border: 0, padding: 0 }}><legend className="label">{s.closerQ}</legend>
                <div style={{ display: 'flex', flexWrap: 'wrap', gap: 8 }}>{TRIAGE.find((t) => t.key === triage.area)!.options.map((c) => (
                  <button key={c} type="button" className="btn btn--secondary" onClick={() => setTriage({ ...triage, pick: c })}>{cat311(s, c)}</button>
                ))}</div></fieldset>)}
              {triage.pick && (<div role="status"><p><strong>{fmt(s.soundsLike, { cat: cat311(s, triage.pick) })}</strong></p>
                <div style={{ display: 'flex', flexWrap: 'wrap', gap: 8 }}>
                  <button type="button" className="btn" onClick={() => { choose(triage.pick!); setTriage({ open: false }); go(1) }}>{s.yesContinue}</button>
                  <button type="button" className="btn btn--secondary" onClick={() => setTriage({ open: true })}>{s.startOver}</button>
                </div></div>)}
              <p style={{ marginBottom: 0 }}><button type="button" className="link-button" onClick={() => setTriage({ open: false })}>{s.triageClose}</button></p>
            </div>
          )}
        </div>
        <fieldset className="field" style={{ border: 0, padding: 0 }}>
          <legend className="label">{s.whatProblem}</legend>
          {CONCERN_CATEGORIES.map(({ value: val }) => <label key={val} style={radio}><input type="radio" name="category" value={val} checked={category === val} onChange={() => choose(val)} /> {cat311(s, val)}</label>)}
        </fieldset>
      </div>

      {/* Step 2: questions for this problem type, description, photos */}
      <div hidden={step !== 1}>
        <p className="meta">{cat311(s, category)}{QUESTIONS[category].length ? ` — ${s.detailsHint}` : ''}</p>
        <div key={category}>
          {QUESTIONS[category].map((q, i) => {
            const name = answerField(q.key), label = ql(`${category}.${q.key}`)
            return (
              <div key={q.key}>
                {q.options ? (
                  <fieldset className="field" style={{ border: 0, padding: 0 }} aria-describedby={err(name) ? `${name}-err` : undefined}>
                    <legend className="label">{label}{i > 0 && ` ${s.optional}`}</legend>
                    {q.options.map((o, oi) => (
                      <label key={o} style={radio}><input type="radio" name={name} value={o} id={oi === 0 ? name : undefined} defaultChecked={v(name) === o}
                        onChange={() => { const alt = CLOSER[`${category}.${q.key}.${o}`]; setCloser(alt && !dismissed.includes(`${category}.${q.key}.${o}`) ? { field: `${category}.${q.key}.${o}`, alt } : null) }} />
                        {ql(`${category}.${q.key}.${o}`)}</label>
                    ))}
                    {err(name) && <p id={`${name}-err`} className="field-error">{err(name)}</p>}
                  </fieldset>
                ) : f(name, label)}
                {closer && closer.field.startsWith(`${category}.${q.key}.`) && (
                  <div className="alert alert--info" role="status"><div>
                    <p><strong>{s.closerQ}</strong></p>
                    <div style={{ display: 'flex', flexWrap: 'wrap', gap: 8 }}>
                      <button type="button" className="btn btn--secondary" onClick={() => { setDismissed([...dismissed, closer.field]); setCloser(null) }}>{fmt(s.keepCat, { cat: cat311(s, category) })}</button>
                      <button type="button" className="btn" onClick={() => choose(closer.alt)}>{fmt(s.switchCat, { cat: cat311(s, closer.alt) })}</button>
                    </div>
                  </div></div>
                )}
              </div>
            )
          })}
        </div>
        {f('description', s.describe, s.describeHint, 'textarea', true)}
        <div className="field">
          <label htmlFor="photos">{s.photos} {s.optional}<span className="hint">{s.photosHint}</span></label>
          <input id="photos" name="photos" type="file" accept="image/jpeg,image/png,image/webp,image/heic,image/heif" multiple onChange={onPhotos}
            aria-invalid={!!err('photos')} aria-describedby={err('photos') ? 'photos-err' : 'photos-note'} />
          <p id="photos-note" className="meta" aria-live="polite">{photoNote}</p>
          {err('photos') && <p id="photos-err" className="field-error">{err('photos')}</p>}
        </div>
      </div>

      {/* Step 3: where */}
      <div hidden={step !== 2}>
        <LocationPicker s={s} visible={step === 2} defaultValue={v('locationText')} error={err('locationText')}
          defaultPin={v('pinLng') && v('pinLat') ? { lng: Number(v('pinLng')), lat: Number(v('pinLat')) } : null} />
        <div className="field">
          <label htmlFor="ward">{s.whichWard} {s.optional}<span className="hint">{s.wardHint}</span></label>
          <select id="ward" name="ward" defaultValue={v('ward') ?? 'unsure'}>
            <option value="unsure">{s.notSure}</option>
            {WARDS.map((w) => <option key={w} value={w}>{wardLabels[w] ?? w}</option>)}
          </select>
        </div>
      </div>

      {/* Step 4: contact and updates */}
      <div hidden={step !== 3}>
        {f('contactName', s.yourName)}
        {f('contactEmail', s.email, s.emailHint, 'email')}
        {f('contactPhone', s.phone, s.phoneHint, 'tel')}
        <fieldset className="field" style={{ border: 0, padding: 0 }}>
          <legend className="label">{s.updates} {s.optional}</legend>
          {(['notifyEmail', 'notifySms'] as const).map((n) => (
            <div key={n}>
              <label style={radio}>
                <input id={n} type="checkbox" name={n} defaultChecked={v(n) === 'on'} aria-invalid={!!err(n)} aria-describedby={err(n) ? `${n}-err` : n === 'notifySms' ? 'sms-terms' : undefined} /> {s[n]}
              </label>
              {n === 'notifySms' && <p id="sms-terms" className="meta">{s.smsTerms}</p>}
              {err(n) && <p id={`${n}-err`} className="field-error">{err(n)}</p>}
            </div>
          ))}
        </fieldset>
      </div>

      {/* Step 5: review */}
      {step === 4 && (
        <div>
          <p>{s.reviewTitle}</p>
          <dl className="facts facts--stacked">
            <dt>{s.stepProblem} <button type="button" className="link-button" onClick={() => go(0)}>{s.edit}</button></dt>
            <dd>{cat311(s, category)}</dd>
            <dt>{s.stepDetails} <button type="button" className="link-button" onClick={() => go(1)}>{s.edit}</button></dt>
            <dd>
              {QUESTIONS[category].filter((q) => review[answerField(q.key)]).map((q) => {
                const a = review[answerField(q.key)]
                return <div key={q.key}>{ql(`${category}.${q.key}`)} <strong>{q.options ? ql(`${category}.${q.key}.${a}`) : a}</strong></div>
              })}
              <p style={{ whiteSpace: 'pre-wrap', marginBottom: 0 }}>{review.description}</p>
            </dd>
            <dt>{s.stepLocation} <button type="button" className="link-button" onClick={() => go(2)}>{s.edit}</button></dt>
            <dd>{review.locationText}{review.pinLng ? ' 📍' : ''}{review.ward && review.ward !== 'unsure' ? ` · ${wardLabels[review.ward]}` : ''}</dd>
            <dt>{s.stepContact} <button type="button" className="link-button" onClick={() => go(3)}>{s.edit}</button></dt>
            <dd>{[review.contactName, review.contactEmail, review.contactPhone].filter(Boolean).join(' · ') || s.notProvided}</dd>
          </dl>
          {code && (
            <div className="panel">
              <p style={{ margin: 0 }}><strong>{s.codeSuggestion}:</strong> {code.url ? <a href={code.url} target="_blank" rel="noopener noreferrer">{code.citation}</a> : code.citation}</p>
              <p className="meta" style={{ marginBottom: 0 }}>{s.codeNote}</p>
            </div>
          )}
        </div>
      )}

      <input type="hidden" name="language" value={locale} />
      <div aria-hidden="true" style={{ position: 'absolute', left: -10000 }}><label htmlFor="website">Leave empty</label><input id="website" name="website" tabIndex={-1} autoComplete="off" /></div>
      <div style={{ display: 'flex', gap: 12, marginTop: 24 }}>
        {step > 0 && <button type="button" className="btn btn--secondary" onClick={() => go(step - 1)}>{s.back}</button>}
        {/* Separate keys: reusing one element would let the click on "Next" also submit once it becomes "Submit". */}
        {step < 4 ? <button key="next" type="button" className="btn" onClick={next}>{s.next}</button>
          : <button key="submit" className="btn" type="submit" disabled={pending}>{pending ? s.sending : s.submit}</button>}
      </div>
    </form>
  )
}
