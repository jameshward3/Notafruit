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

import { CLOSER, QUESTION_LABELS, QUESTIONS, TRIAGE } from '@/lib/concernQuestions'
describe('311 follow-up questions', () => {
  for (const [lang, labels] of Object.entries(QUESTION_LABELS)) {
    it(`${lang}: every question and option has a label`, () => {
      for (const [cat, qs] of Object.entries(QUESTIONS)) for (const q of qs) {
        expect(labels[`${cat}.${q.key}`], `${lang} ${cat}.${q.key}`).toBeTruthy()
        for (const o of q.options ?? []) expect(labels[`${cat}.${q.key}.${o}`], `${lang} ${cat}.${q.key}.${o}`).toBeTruthy()
      }
    })
  }
  it('triage covers every problem type, and every "closer" hint names a real answer', () => {
    expect(new Set(TRIAGE.flatMap((t) => t.options))).toEqual(new Set(Object.keys(QUESTIONS)))
    for (const k of Object.keys(CLOSER)) {
      const [cat, key, opt] = k.split('.')
      expect((QUESTIONS as any)[cat].find((q: any) => q.key === key)?.options).toContain(opt)
    }
  })
})
