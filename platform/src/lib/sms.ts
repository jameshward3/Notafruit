/**
 * Text-message transport adapter (mirrors lib/mail.ts).
 *  - SMS_TRANSPORT=twilio: sends through Twilio (TWILIO_ACCOUNT_SID, TWILIO_AUTH_TOKEN, TWILIO_FROM).
 *    Twilio handles STOP/START replies itself on standard numbers.
 *  - SMS_TRANSPORT=capture (default): written to MAIL_CAPTURE_DIR/sms.jsonl and NOT delivered.
 */
import { appendFile, mkdir } from 'node:fs/promises'
import path from 'node:path'
import type { SendResult } from './mail'

/** US numbers only: 10 digits (or 11 starting with 1) → E.164, else null. */
export function e164(phone: string | null | undefined): string | null {
  const d = (phone ?? '').replace(/\D/g, '')
  if (d.length === 10) return `+1${d}`
  if (d.length === 11 && d.startsWith('1')) return `+${d}`
  return null
}

export async function sendSms(m: { to: string; text: string }): Promise<Omit<SendResult, 'provider'> & { provider: 'twilio' | 'capture' }> {
  const to = e164(m.to)
  if (!to) throw new Error('Not a US phone number')
  if ((process.env.SMS_TRANSPORT ?? 'capture') === 'twilio') {
    const sid = process.env.TWILIO_ACCOUNT_SID, token = process.env.TWILIO_AUTH_TOKEN, from = process.env.TWILIO_FROM
    if (!sid || !token || !from) throw new Error('SMS_TRANSPORT=twilio but TWILIO_ACCOUNT_SID, TWILIO_AUTH_TOKEN or TWILIO_FROM is not set')
    const res = await fetch(`https://api.twilio.com/2010-04-01/Accounts/${sid}/Messages.json`, {
      method: 'POST',
      headers: { Authorization: `Basic ${Buffer.from(`${sid}:${token}`).toString('base64')}`, 'Content-Type': 'application/x-www-form-urlencoded' },
      body: new URLSearchParams({ To: to, From: from, Body: m.text }),
    })
    const body = (await res.json().catch(() => ({}))) as { sid?: string; message?: string }
    if (!res.ok || !body.sid) throw new Error(`Twilio rejected message: ${res.status} ${body.message ?? ''}`.trim())
    return { messageId: body.sid, provider: 'twilio' }
  }
  const dir = process.env.MAIL_CAPTURE_DIR ?? 'private-uploads/mail-capture'
  await mkdir(dir, { recursive: true })
  const id = `capture:sms-${Date.now()}-${Math.random().toString(36).slice(2, 8)}`
  await appendFile(path.join(dir, 'sms.jsonl'), JSON.stringify({ at: new Date().toISOString(), to, text: m.text, id }) + '\n')
  return { messageId: id, provider: 'capture' }
}
