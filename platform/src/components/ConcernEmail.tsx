'use client'
/**
 * The resident sends their report from their own email: open it pre-addressed in their mail app
 * (or Gmail / Outlook.com), or copy each part. What they do is logged on the request for staff review.
 */
import { useState } from 'react'
import { residentEmailAction } from '@/actions/public'
import type { ResidentEmail } from '@/lib/concerns'
import { fmt } from '@/lib/strings'
import type { Strings311 } from '@/lib/strings311'

// Many mail apps (notably Outlook on Windows) drop mailto: links longer than about 2,000 characters.
const MAILTO_MAX = 1900
const crlf = (t: string) => t.replace(/\r?\n/g, '\r\n')

export function ConcernEmail({ email, photoUrls, reference, token, s }: { email: ResidentEmail; photoUrls: string[]; reference: string; token: string; s: Strings311 }) {
  const [copied, setCopied] = useState('')
  const [sent, setSent] = useState<'no' | 'saving' | 'yes'>('no')
  const log = (event: Parameters<typeof residentEmailAction>[2]) => { void residentEmailAction(reference, token, event) }

  const q = (p: Record<string, string>) => Object.entries(p).filter(([, v]) => v).map(([k, v]) => `${k}=${encodeURIComponent(v)}`).join('&')
  const mailto = `mailto:${email.to.map(encodeURIComponent).join(',')}?${q({ cc: email.cc.join(','), subject: email.subject, body: crlf(email.body) })}`
  const gmail = `https://mail.google.com/mail/?view=cm&fs=1&${q({ to: email.to.join(','), cc: email.cc.join(','), su: email.subject, body: email.body })}`
  const outlook = `https://outlook.office.com/mail/deeplink/compose?${q({ to: email.to.join(','), cc: email.cc.join(','), subject: email.subject, body: email.body })}`

  const copy = async (key: string, text: string) => {
    try { await navigator.clipboard.writeText(text); setCopied(key); log('copied') } catch { /* the field stays selectable by hand */ }
  }
  const field = (key: string, label: string, value: string, multiline = false) => (
    <div className="field">
      <label htmlFor={`em-${key}`}>{label}</label>
      <div style={{ display: 'flex', gap: 8, alignItems: 'flex-start' }}>
        {multiline
          ? <textarea id={`em-${key}`} readOnly value={value} rows={12} style={{ flex: 1 }} onFocus={(e) => e.currentTarget.select()} />
          : <input id={`em-${key}`} type="text" readOnly value={value} style={{ flex: 1 }} onFocus={(e) => e.currentTarget.select()} />}
        <button type="button" className="btn btn--secondary" onClick={() => copy(key, value)} aria-label={`${s.copy}: ${label}`}>{copied === key ? s.copied : s.copy}</button>
      </div>
    </div>
  )

  return (
    <section className="panel" aria-labelledby="send-h">
      <h2 id="send-h" style={{ marginTop: 0 }}>{s.sendTitle}</h2>
      <p className="meta">{s.sendNote}</p>

      <h3>{s.step1}</h3>
      {mailto.length <= MAILTO_MAX
        ? <p><a className="btn" href={mailto} onClick={() => log('mail_app')}>{s.openMailApp}</a></p>
        : <p>{s.tooLongForLink}</p>}
      <p style={{ display: 'flex', gap: 16, flexWrap: 'wrap' }}>
        <a href={gmail} target="_blank" rel="noopener noreferrer" onClick={() => log('gmail')}>{s.openGmail}</a>
        <a href={outlook} target="_blank" rel="noopener noreferrer" onClick={() => log('outlook')}>{s.openOutlook}</a>
      </p>

      <h3>{s.step2}</h3>
      {field('to', s.to, email.to.join(', '))}
      {email.cc.length > 0 && field('cc', s.cc, email.cc.join(', '))}
      {field('subject', s.subject, email.subject)}
      {field('body', s.message, email.body, true)}
      {photoUrls.length > 0 && (<>
        <p>{s.photosLinked}</p>
        <ul style={{ display: 'flex', gap: 12, flexWrap: 'wrap', listStyle: 'none', padding: 0 }}>
          {photoUrls.map((u, i) => (
            <li key={u}><a href={u} download={`${reference}-photo-${i + 1}.jpg`}>
              <img src={u} alt={fmt(s.downloadPhoto, { n: i + 1 })} width={120} style={{ display: 'block', height: 'auto', borderRadius: 4 }} />
              {fmt(s.downloadPhoto, { n: i + 1 })}</a></li>
          ))}
        </ul>
      </>)}

      <h3>{s.step3}</h3>
      {sent === 'yes' ? <p role="status">{s.markedSent}</p>
        : <button type="button" className="btn" disabled={sent === 'saving'} onClick={async () => {
            setSent('saving')
            setSent((await residentEmailAction(reference, token, 'sent').catch(() => ({ ok: false }))).ok ? 'yes' : 'no')
          }}>{s.markSent}</button>}
    </section>
  )
}
