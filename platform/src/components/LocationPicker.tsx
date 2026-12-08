'use client'
/**
 * Where is the problem? Address autofill from ZIP 07050 address points (WAI-ARIA combobox), plus an
 * optional map: picking an address drops a pin there; tapping the map, dragging the pin or using the
 * device's location moves it to the exact spot. The pin goes with the report (hidden pinLng/pinLat).
 * The typed address stays the required, accessible way to say where; the map is an extra.
 */
import { useEffect, useId, useRef, useState } from 'react'
import 'maplibre-gl/dist/maplibre-gl.css'
import { baseStyle } from './CivicMap'
import { fmt } from '@/lib/strings'
import type { Strings311 } from '@/lib/strings311'

type Suggestion = { id: number; label: string; lng: number; lat: number }
type Pin = { lng: number; lat: number }
// Same box the server accepts: the City of Orange Township and its edges.
const inOrange = (p: Pin) => p.lng >= -74.28 && p.lng <= -74.19 && p.lat >= 40.74 && p.lat <= 40.8

export function LocationPicker({ s, defaultValue = '', defaultPin, error, visible = true }: { s: Strings311; defaultValue?: string; defaultPin?: Pin | null; error?: string; visible?: boolean }) {
  const listId = useId()
  const [value, setValue] = useState(defaultValue)
  const valueRef = useRef(value) // read by the map's handlers, which are created once
  useEffect(() => { valueRef.current = value }, [value])
  const [items, setItems] = useState<Suggestion[]>([])
  const [open, setOpen] = useState(false)
  const [active, setActive] = useState(-1)
  const [pin, setPin] = useState<Pin | null>(defaultPin ?? null)
  const [note, setNote] = useState('')
  const autoText = useRef(false) // the text was filled in from the pin, so a new pin may replace it
  const picked = useRef('')
  const abort = useRef<AbortController | null>(null)
  const mapEl = useRef<HTMLDivElement>(null)
  const map = useRef<any>(null)
  const marker = useRef<any>(null)

  // Suggestions as you type.
  useEffect(() => {
    const q = value.trim()
    if (q.length < 2 || picked.current === value || autoText.current) return
    const t = setTimeout(async () => {
      abort.current?.abort()
      const ac = new AbortController()
      abort.current = ac
      try {
        const json = await (await fetch(`/address/suggest?q=${encodeURIComponent(q)}`, { signal: ac.signal })).json()
        setItems(json.suggestions ?? []); setOpen((json.suggestions ?? []).length > 0); setActive(-1)
      } catch { /* aborted or offline: typing still works */ }
    }, 120)
    return () => clearTimeout(t)
  }, [value])

  // Move the pin; optionally fill the text with the nearest address.
  const placePin = async (p: Pin, fillText: boolean) => {
    if (!inOrange(p)) { setNote(s.outsideOrange); return }
    setPin(p); setNote(s.pinSet)
    if (!fillText || (valueRef.current.trim() && !autoText.current)) return
    try {
      const { address } = await (await fetch(`/address/nearest?lng=${p.lng}&lat=${p.lat}`)).json()
      if (address) { autoText.current = true; setValue(fmt(s.pinNear, { address: address.label.replace(/, Orange, NJ \d+$/, '') })) }
    } catch { /* leave the text as is */ }
  }

  // The map (loaded only in the browser).
  useEffect(() => {
    let cancelled = false
    ;(async () => {
      const maplibregl = await import('maplibre-gl')
      if (cancelled || !mapEl.current) return
      maplibregl.setWorkerUrl('/vendor/maplibre/maplibre-gl-worker.mjs')
      const m = new maplibregl.Map({ container: mapEl.current, style: baseStyle(), center: [-74.233, 40.770], zoom: 13.2, attributionControl: { compact: true },
        cooperativeGestures: true }) // page scrolling is not captured; a tap still drops the pin
      m.addControl(new maplibregl.NavigationControl({ showCompass: false }), 'top-left')
      const mk = new maplibregl.Marker({ draggable: true, color: '#0B2545' })
      mk.on('dragend', () => { const { lng, lat } = mk.getLngLat(); void placePin({ lng, lat }, true) })
      m.on('click', (e: any) => void placePin({ lng: e.lngLat.lng, lat: e.lngLat.lat }, true))
      map.current = m; marker.current = mk
    })()
    return () => { cancelled = true; map.current?.remove(); map.current = null }
    // eslint-disable-next-line react-hooks/exhaustive-deps -- create the map once
  }, [])

  // A map created while its step was hidden has no size: fit it when the step is shown.
  useEffect(() => { if (visible) map.current?.resize() }, [visible])

  // Keep the marker on the pin.
  useEffect(() => {
    const m = map.current, mk = marker.current
    if (!m || !mk) return
    if (pin) {
      mk.setLngLat([pin.lng, pin.lat]).addTo(m)
      if (m.getZoom() < 16 || !m.getBounds().contains([pin.lng, pin.lat])) m.flyTo({ center: [pin.lng, pin.lat], zoom: 17.5, duration: 600 })
    } else mk.remove()
  }, [pin])

  const choose = (x: Suggestion) => {
    picked.current = x.label; autoText.current = false
    setValue(x.label); setOpen(false); setItems([])
    void placePin({ lng: x.lng, lat: x.lat }, false)
  }
  const onKey = (e: React.KeyboardEvent<HTMLInputElement>) => {
    if (e.key === 'ArrowDown' && items.length) { e.preventDefault(); setOpen(true); setActive((a) => (a + 1) % items.length) }
    else if (e.key === 'ArrowUp' && items.length) { e.preventDefault(); setOpen(true); setActive((a) => (a <= 0 ? items.length - 1 : a - 1)) }
    else if (e.key === 'Enter' && open && active >= 0) { e.preventDefault(); choose(items[active]) }
    else if (e.key === 'Escape') { setOpen(false); setActive(-1) }
  }
  const locate = () => {
    if (!navigator.geolocation) { setNote(s.geoFailed); return }
    setNote(s.locating)
    navigator.geolocation.getCurrentPosition(
      (pos) => void placePin({ lng: pos.coords.longitude, lat: pos.coords.latitude }, true),
      () => setNote(s.geoFailed), { enableHighAccuracy: true, timeout: 15000 })
  }

  return (
    <div className="field">
      <label htmlFor="locationText">{s.whereIs}<span className="hint">{s.whereHint}</span></label>
      <div className="ac" onBlur={(e) => { if (!e.currentTarget.contains(e.relatedTarget as Node)) setOpen(false) }}>
        <input id="locationText" name="locationText" type="text" required autoComplete="off" placeholder="e.g. 29 North Day Street"
          role="combobox" aria-autocomplete="list" aria-expanded={open} aria-controls={listId}
          aria-activedescendant={open && active >= 0 ? `${listId}-${active}` : undefined}
          aria-invalid={!!error} aria-describedby={error ? 'locationText-err' : 'pin-note'}
          value={value} onKeyDown={onKey} onFocus={() => items.length && setOpen(true)}
          onChange={(e) => { setValue(e.target.value); autoText.current = false; picked.current = ''; if (e.target.value.trim().length < 2) { setItems([]); setOpen(false) } }} />
        <ul id={listId} role="listbox" className="ac__list" hidden={!open} aria-label={s.suggestionsLabel}>
          {items.map((x, i) => (
            <li key={x.id} id={`${listId}-${i}`} role="option" aria-selected={i === active} className={i === active ? 'is-active' : undefined}
              onMouseDown={(e) => { e.preventDefault(); choose(x) }} onMouseEnter={() => setActive(i)}>
              <span className="ac__label">{x.label}</span>
            </li>
          ))}
        </ul>
      </div>
      {error && <p id="locationText-err" className="field-error">{error}</p>}
      <p className="meta" style={{ marginTop: 8 }}>{s.pinHint}</p>
      <div ref={mapEl} role="region" aria-label={s.mapLabel} style={{ height: 300, borderRadius: 4, border: '1px solid var(--color-border, #CBD2D9)' }} />
      <div style={{ display: 'flex', gap: 12, flexWrap: 'wrap', alignItems: 'center', marginTop: 8 }}>
        <button type="button" className="btn btn--secondary" onClick={locate}>{s.useMyLocation}</button>
        {pin && <button type="button" className="btn btn--secondary" onClick={() => { setPin(null); setNote('') }}>{s.clearPin}</button>}
      </div>
      <p id="pin-note" className="meta" aria-live="polite">{note}</p>
      <input type="hidden" name="pinLng" value={pin ? pin.lng.toFixed(6) : ''} />
      <input type="hidden" name="pinLat" value={pin ? pin.lat.toFixed(6) : ''} />
    </div>
  )
}
