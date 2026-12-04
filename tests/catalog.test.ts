import assert from 'node:assert/strict'
import test from 'node:test'
import { compositionItems, idSchema, listSchema, quantitySchema, schemas } from '../lib/catalog.ts'

test('マスターの必須項目とコード形式を検証する', () => {
  assert.equal(schemas.models.safeParse({ model_code: 'M-001', model_name: '保護リレー' }).success, true)
  assert.equal(schemas.models.safeParse({ model_code: '不正', model_name: '保護リレー' }).success, false)
  assert.equal(schemas.units.safeParse({ unit_code: 'U-001', unit_name: '演算' }).success, false)
  assert.equal(schemas.parts.safeParse({ part_code: 'P-001', part_name: '基板' }).success, false)
})

test('単価とLTを範囲内の値に制限する', () => {
  const part = { part_code: 'P-001', part_name: '基板', category: '電子部品' }
  assert.equal(schemas.parts.safeParse({ ...part, unit_price: 0, lead_time_days: 0 }).success, true)
  assert.equal(schemas.parts.safeParse({ ...part, unit_price: 1.234 }).success, false)
  assert.equal(schemas.parts.safeParse({ ...part, unit_price: -1 }).success, false)
  assert.equal(schemas.parts.safeParse({ ...part, lead_time_days: 1.2 }).success, false)
})

test('関連付けのID・数量・重複を検証する', () => {
  assert.equal(idSchema.safeParse('1').success, true)
  assert.equal(idSchema.safeParse('0').success, false)
  assert.equal(quantitySchema.safeParse('0').success, false)
  assert.equal(quantitySchema.safeParse('1.5').success, false)
  assert.equal(compositionItems.safeParse([{ part_id: 1, quantity: 2 }, { part_id: 1, quantity: 1 }]).success, false)
  assert.equal(compositionItems.safeParse([]).success, true)
})

test('検索期間とページサイズを検証する', () => {
  assert.equal(listSchema.safeParse({ from: '2026-12-01', to: '2026-12-04', limit: '25' }).success, true)
  assert.equal(listSchema.safeParse({ from: '2026-12-04', to: '2026-12-01' }).success, false)
  assert.equal(listSchema.safeParse({ from: '2026-02-31' }).success, false)
  assert.equal(listSchema.safeParse({ limit: '500' }).success, false)
})
