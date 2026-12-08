'use client'
import Link from 'next/link'
import { useActionState, useState } from 'react'
import { concernAction, type FormState } from '@/actions/public'
import { ConcernEmail } from './ConcernEmail'
import { LocationPicker } from './LocationPicker'
import { CONCERN_CATEGORIES, WARDS } from '@/lib/concernCategories'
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

export function ConcernForm({ defaultCategory = 'pothole', s, locale, wardLabels }: { defaultCategory?: string; s: Strings311; locale: string; wardLabels: Record<string, string> }) {
  const [state, action, pending] = useActionState<FormState, FormData>(concernAction, { status: 'idle' })
  const [photoNote, setPhotoNote] = useState('')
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
  const v = (f: string) => (state.status === 'error' ? state.values?.[f] : undefined)
  const err = (f: string) => (state.status === 'error' ? state.errors?.find((e) => e.field === f)?.message : undefined)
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
  const f = (name: string, label: string, hint?: string, type = 'text', required = false) => (
    <div className="field">
      <label htmlFor={name}>{label}{!required && ` ${s.optional}`}{hint && <span className="hint">{hint}</span>}</label>
      {type === 'textarea' ? <textarea id={name} name={name} defaultValue={v(name)} required={required} aria-invalid={!!err(name)} aria-describedby={err(name) ? `${name}-err` : undefined} />
        : <input id={name} name={name} type={type} defaultValue={v(name)} required={required} aria-invalid={!!err(name)} aria-describedby={err(name) ? `${name}-err` : undefined} autoComplete={type === 'email' ? 'email' : type === 'tel' ? 'tel' : undefined} />}
      {err(name) && <p id={`${name}-err`} className="field-error">{err(name)}</p>}
    </div>
  )
  return (
    <form action={action} noValidate key={state.status === 'error' ? JSON.stringify(state.values) : 'new'}>
      {state.status === 'error' && <div className="alert alert--warning" role="alert"><div><strong>{state.message}</strong>{state.errors && <ul>{state.errors.map((e) => <li key={e.field}><a href={`#${e.field}`}>{e.message}</a></li>)}</ul>}</div></div>}
      <fieldset className="field" style={{ border: 0, padding: 0 }}>
        <legend className="label">{s.whatProblem}</legend>
        {CONCERN_CATEGORIES.map(({ value: val }) => <label key={val} style={{ fontWeight: 400, display: 'flex', gap: 8, alignItems: 'center', minHeight: 44 }}><input type="radio" name="category" value={val} required defaultChecked={(v('category') ?? defaultCategory) === val} /> {cat311(s, val)}</label>)}
      </fieldset>
      <LocationPicker s={s} defaultValue={v('locationText')} error={err('locationText')}
        defaultPin={v('pinLng') && v('pinLat') ? { lng: Number(v('pinLng')), lat: Number(v('pinLat')) } : null} />
      <div className="field">
        <label htmlFor="ward">{s.whichWard} {s.optional}<span className="hint">{s.wardHint}</span></label>
        <select id="ward" name="ward" defaultValue={v('ward') ?? 'unsure'}>
          <option value="unsure">{s.notSure}</option>
          {WARDS.map((w) => <option key={w} value={w}>{wardLabels[w] ?? w}</option>)}
        </select>
      </div>
      {f('description', s.describe, s.describeHint, 'textarea', true)}
      <div className="field">
        <label htmlFor="photos">{s.photos} {s.optional}<span className="hint">{s.photosHint}</span></label>
        <input id="photos" name="photos" type="file" accept="image/jpeg,image/png,image/webp,image/heic,image/heif" multiple onChange={onPhotos}
          aria-invalid={!!err('photos')} aria-describedby={err('photos') ? 'photos-err' : 'photos-note'} />
        <p id="photos-note" className="meta" aria-live="polite">{photoNote}</p>
        {err('photos') && <p id="photos-err" className="field-error">{err('photos')}</p>}
      </div>
      {f('contactName', s.yourName)}
      {f('contactEmail', s.email, s.emailHint, 'email')}
      {f('contactPhone', s.phone, s.phoneHint, 'tel')}
      <fieldset className="field" style={{ border: 0, padding: 0 }}>
        <legend className="label">{s.updates} {s.optional}</legend>
        {(['notifyEmail', 'notifySms'] as const).map((n) => (
          <div key={n}>
            <label style={{ fontWeight: 400, display: 'flex', gap: 8, alignItems: 'center', minHeight: 44 }}>
              <input id={n} type="checkbox" name={n} defaultChecked={v(n) === 'on'} aria-invalid={!!err(n)} aria-describedby={err(n) ? `${n}-err` : n === 'notifySms' ? 'sms-terms' : undefined} /> {s[n]}
            </label>
            {n === 'notifySms' && <p id="sms-terms" className="meta">{s.smsTerms}</p>}
            {err(n) && <p id={`${n}-err`} className="field-error">{err(n)}</p>}
          </div>
        ))}
      </fieldset>
      <input type="hidden" name="language" value={locale} />
      <div aria-hidden="true" style={{ position: 'absolute', left: -10000 }}><label htmlFor="website">Leave empty</label><input id="website" name="website" tabIndex={-1} autoComplete="off" /></div>
      <button className="btn" type="submit" disabled={pending}>{pending ? s.sending : s.submit}</button>
    </form>
  )
}
