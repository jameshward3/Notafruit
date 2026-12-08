'use client'
/** Thumbnails of a resident's concern photos in the admin (served to signed-in staff only). */
import { useFormFields } from '@payloadcms/ui'
import { useEffect, useState } from 'react'

export function ConcernPhotos() {
  const reference = useFormFields(([fields]) => fields.reference?.value) as string | undefined
  const [ids, setIds] = useState<number[] | null>(null)
  useEffect(() => {
    if (!reference) return
    fetch(`/311/photos?ref=${encodeURIComponent(reference)}`, { credentials: 'same-origin' })
      .then((r) => (r.ok ? r.json() : { ids: [] })).then((j) => setIds(j.ids ?? [])).catch(() => setIds([]))
  }, [reference])
  if (!reference) return null
  return (
    <div style={{ marginBottom: 24 }}>
      <div className="field-label">Photos</div>
      {ids === null ? <p>Loading…</p> : ids.length === 0 ? <p>No photos submitted.</p> : (
        <div style={{ display: 'flex', gap: 12, flexWrap: 'wrap' }}>
          {ids.map((id, i) => <a key={id} href={`/311/photos/${id}`} target="_blank" rel="noreferrer"><img src={`/311/photos/${id}`} alt={`Resident photo ${i + 1}`} style={{ height: 140, borderRadius: 4, border: '1px solid #ccc' }} /></a>)}
        </div>
      )}
    </div>
  )
}
