import { describe, expect, it } from 'vitest'
import { CONCERN_CATEGORIES, REQUEST_STATUSES } from '@/lib/concernCategories'
import { SERVICE_STATUSES } from '@/lib/cityServices'
import { DICTS_311 } from '@/lib/strings311'

const vars = (s: string) => [...s.matchAll(/\{(\w+)\}/g)].map((m) => m[1]).sort()

describe('311 strings', () => {
  const en = DICTS_311.en
  for (const [lang, d] of Object.entries(DICTS_311)) {
    it(`${lang}: every string is present, non-empty and keeps the same placeholders as English`, () => {
      for (const k of Object.keys(en) as (keyof typeof en)[]) {
        if (k !== 'whatPublicPre') expect(d[k], `${lang}.${k}`).toBeTruthy()
        expect(vars(d[k] ?? ''), `${lang}.${k}`).toEqual(vars(en[k]))
      }
    })
    it(`${lang}: covers every category, request status and service status`, () => {
      for (const c of CONCERN_CATEGORIES) expect((d as any)[`cat_${c.value}`]).toBeTruthy()
      for (const s of REQUEST_STATUSES) expect((d as any)[`st_${s.value}`]).toBeTruthy()
      for (const s of SERVICE_STATUSES) expect((d as any)[`ss_${s.value}`]).toBeTruthy()
    })
  }
  it('text-message templates stay short enough for about two SMS segments', () => {
    for (const d of Object.values(DICTS_311)) expect(d.n_sms.length).toBeLessThan(200)
  })
})
