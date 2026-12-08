'use client'
import Link from 'next/link'
import { useActionState, useState } from 'react'
import { concernAction, type FormState } from '@/actions/public'
import { CONCERN_CATEGORIES, WARDS, wardName } from '@/lib/concernCategories'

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

export function ConcernForm({ defaultCategory = 'pothole' }: { defaultCategory?: string }) {
  const [state, action, pending] = useActionState<FormState, FormData>(concernAction, { status: 'idle' })
  const [photoNote, setPhotoNote] = useState('')
  const onPhotos = async (e: React.ChangeEvent<HTMLInputElement>) => {
    const input = e.currentTarget
    const picked = [...(input.files ?? [])]
    if (picked.length > MAX_PHOTOS) { input.value = ''; setPhotoNote(`Choose at most ${MAX_PHOTOS} photos.`); return }
    setPhotoNote('Preparing photos…')
    const dt = new DataTransfer()
    for (const f of await Promise.all(picked.map(shrink))) dt.items.add(f)
    input.files = dt.files
    setPhotoNote(picked.length ? `${picked.length} photo${picked.length > 1 ? 's' : ''} ready.` : '')
  }
  const v = (f: string) => (state.status === 'error' ? state.values?.[f] : undefined)
  const err = (f: string) => (state.status === 'error' ? state.errors?.find((e) => e.field === f)?.message : undefined)
  if (state.status === 'ok') return (
    <div className="alert alert--success" role="status" tabIndex={-1}>
      <div><strong>Request received — reference {state.reference}</strong><p>{state.message}</p>
        {!!state.routedTo?.length && <ul>{state.routedTo.map((r) => <li key={r}>{r}</li>)}</ul>}
        <p>Keep this reference number to <Link href="/311#lookup">check its status</Link>. For anything urgent call City Hall, and for emergencies call 911.</p></div>
    </div>
  )
  const f = (name: string, label: string, hint?: string, type = 'text', required = false) => (
    <div className="field">
      <label htmlFor={name}>{label}{!required && ' (optional)'}{hint && <span className="hint">{hint}</span>}</label>
      {type === 'textarea' ? <textarea id={name} name={name} defaultValue={v(name)} required={required} aria-invalid={!!err(name)} aria-describedby={err(name) ? `${name}-err` : undefined} />
        : <input id={name} name={name} type={type} defaultValue={v(name)} required={required} aria-invalid={!!err(name)} aria-describedby={err(name) ? `${name}-err` : undefined} autoComplete={type === 'email' ? 'email' : type === 'tel' ? 'tel' : undefined} />}
      {err(name) && <p id={`${name}-err`} className="field-error">{err(name)}</p>}
    </div>
  )
  return (
    <form action={action} noValidate key={state.status === 'error' ? JSON.stringify(state.values) : 'new'}>
      {state.status === 'error' && <div className="alert alert--warning" role="alert"><div><strong>{state.message}</strong>{state.errors && <ul>{state.errors.map((e) => <li key={e.field}><a href={`#${e.field}`}>{e.message}</a></li>)}</ul>}</div></div>}
      <fieldset className="field" style={{ border: 0, padding: 0 }}>
        <legend className="label">What is the problem?</legend>
        {CONCERN_CATEGORIES.map(({ value: val, label: l }) => <label key={val} style={{ fontWeight: 400, display: 'flex', gap: 8, alignItems: 'center', minHeight: 44 }}><input type="radio" name="category" value={val} required defaultChecked={(v('category') ?? defaultCategory) === val} /> {l}</label>)}
      </fieldset>
      {f('locationText', 'Where is it?', 'Street address or nearest intersection.', 'text', true)}
      <div className="field">
        <label htmlFor="ward">Which ward is it in? (optional)<span className="hint">We look this up from the address when we can. Your ward council member and the at-large council members are copied.</span></label>
        <select id="ward" name="ward" defaultValue={v('ward') ?? 'unsure'}>
          <option value="unsure">Not sure</option>
          {WARDS.map((w) => <option key={w} value={w}>{wardName(w)}</option>)}
        </select>
      </div>
      {f('description', 'Describe the problem', 'At least 10 characters.', 'textarea', true)}
      <div className="field">
        <label htmlFor="photos">Photos (optional)<span className="hint">Up to {MAX_PHOTOS} photos. Location data is removed. Photos go to staff only and are never published.</span></label>
        <input id="photos" name="photos" type="file" accept="image/jpeg,image/png,image/webp,image/heic,image/heif" multiple onChange={onPhotos}
          aria-invalid={!!err('photos')} aria-describedby={err('photos') ? 'photos-err' : 'photos-note'} />
        <p id="photos-note" className="meta" aria-live="polite">{photoNote}</p>
        {err('photos') && <p id="photos-err" className="field-error">{err('photos')}</p>}
      </div>
      {f('contactName', 'Your name')}
      {f('contactEmail', 'Email', 'Shared with the department and council members so they can follow up.', 'email')}
      {f('contactPhone', 'Phone', 'Lets you look up your requests by phone number. Shared with staff, never published.', 'tel')}
      <div aria-hidden="true" style={{ position: 'absolute', left: -10000 }}><label htmlFor="website">Leave empty</label><input id="website" name="website" tabIndex={-1} autoComplete="off" /></div>
      <button className="btn" type="submit" disabled={pending}>{pending ? 'Sending…' : 'Submit request'}</button>
    </form>
  )
}
