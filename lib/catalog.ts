import { z } from 'zod'

const integerInput = z.union([z.number(), z.string().regex(/^\d+$/, '整数を入力してください。')]).transform(Number)
export const idSchema = integerInput.pipe(z.number().int().positive().max(Number.MAX_SAFE_INTEGER))
export const quantitySchema = integerInput.pipe(z.number().int('整数を入力してください。').min(1, '数量は1以上です。').max(2147483647))
const required = (length: number) => z.string().trim().min(1, '入力してください。').max(length, `${length}文字以内で入力してください。`)
const code = required(40).regex(/^[A-Za-z0-9][A-Za-z0-9_-]*$/, '半角英数字・ハイフン・アンダースコアを使用してください。')
const optional = (length: number) => z.string().trim().max(length, `${length}文字以内で入力してください。`).nullable().optional()
const price = z.number().min(0, '単価は0以上です。').max(9999999999.99).refine(value => /^\d+(\.\d{1,2})?$/.test(String(value)), '単価は小数第2位までです。').nullable().optional()
const days = z.number().int('整数を入力してください。').min(0, 'LTは0以上です。').max(2147483647).nullable().optional()

export const schemas = {
  models: z.object({ model_code: code, model_name: required(120), purpose: optional(200), notes: optional(4000) }),
  units: z.object({ unit_code: code, unit_name: required(120), model_number: required(100), unit_type: required(60), summary: optional(2000), specifications: optional(4000) }),
  parts: z.object({ part_code: code, part_name: required(120), part_number: optional(100), category: required(80), subcategory: optional(80), manufacturer: optional(120), unit_price: price, unit: optional(20), lead_time_days: days, specifications: optional(4000), notes: optional(4000) }),
}

export const entitySchema = z.enum(['models', 'units', 'parts'])
export type Entity = z.infer<typeof entitySchema>
export type Field = { key: string; label: string; type?: 'textarea' | 'number'; required?: boolean; max?: number; options?: string[] }
export type Row = { id: number; [key: string]: string | number | null | undefined }

export const unitTypes = ['演算', '入出力', '通信', '電源', '表示', 'その他']
export const catalog: Record<Entity, { label: string; code: string; name: string; filters: string[]; columns: string[]; date: string; fields: Field[] }> = {
  models: {
    label: '機種', code: 'model_code', name: 'model_name', filters: ['model_code','model_name','purpose'],
    columns: ['model_code','model_name','purpose'], date: 'created_at',
    fields: [
      { key: 'model_code', label: '機種コード', required: true, max: 40 },
      { key: 'model_name', label: '機種名', required: true, max: 120 },
      { key: 'purpose', label: '用途', max: 200 },
      { key: 'notes', label: '備考', type: 'textarea', max: 4000 },
    ],
  },
  units: {
    label: 'ユニット', code: 'unit_code', name: 'unit_name', filters: ['unit_name','model_number','unit_type'],
    columns: ['unit_code','unit_name','model_number','unit_type','summary'], date: 'updated_at',
    fields: [
      { key: 'unit_code', label: 'ユニットコード', required: true, max: 40 },
      { key: 'unit_name', label: 'ユニット名', required: true, max: 120 },
      { key: 'model_number', label: '型式', required: true, max: 100 },
      { key: 'unit_type', label: '種別', required: true, options: unitTypes, max: 60 },
      { key: 'summary', label: '概要', type: 'textarea', max: 2000 },
      { key: 'specifications', label: '仕様', type: 'textarea', max: 4000 },
    ],
  },
  parts: {
    label: '用品', code: 'part_code', name: 'part_name', filters: ['part_code','part_name','part_number','category','manufacturer'],
    columns: ['id','part_code','part_name','part_number','category','manufacturer','lead_time_days'], date: 'updated_at',
    fields: [
      { key: 'part_code', label: '用品コード', required: true, max: 40 },
      { key: 'part_name', label: '用品名', required: true, max: 120 },
      { key: 'part_number', label: '型番', max: 100 },
      { key: 'category', label: '分類', required: true, max: 80 },
      { key: 'subcategory', label: 'カテゴリー', max: 80 },
      { key: 'manufacturer', label: 'メーカー', max: 120 },
      { key: 'unit_price', label: '単価（円）', type: 'number' },
      { key: 'unit', label: '単位', max: 20 },
      { key: 'lead_time_days', label: 'LT（日数）', type: 'number' },
      { key: 'specifications', label: '仕様', type: 'textarea', max: 4000 },
      { key: 'notes', label: '備考', type: 'textarea', max: 4000 },
    ],
  },
}

export const membershipSchema = z.object({ original_model: idSchema.nullable(), selected_model: idSchema.nullable() })
export const compositionItem = z.object({ part_id: idSchema, quantity: quantitySchema })
export const compositionItems = z.array(compositionItem).max(1000).refine(
  items => new Set(items.map(item => item.part_id)).size === items.length, '同じ用品が重複しています。'
)

export const sizes = [5, 10, 25, 50]
export const listSchema = z.object({
  page: z.coerce.number().int().min(1).max(1000000).default(1),
  limit: z.coerce.number().refine(n => sizes.includes(n)).default(10),
  from: z.union([z.iso.date(), z.literal('')]).optional(),
  to: z.union([z.iso.date(), z.literal('')]).optional(),
  model_id: z.union([z.literal(''), idSchema]).optional(),
}).refine(values => !values.from || !values.to || values.from <= values.to, '日付範囲を確認してください。')

export function labelFor(entity: Entity, key: string) {
  return catalog[entity].fields.find(field => field.key === key)?.label ?? key
}

export function dateLabel(value: unknown) {
  if (typeof value !== 'string' || !value) return '—'
  return new Intl.DateTimeFormat('ja-JP', { timeZone: 'Asia/Tokyo', dateStyle: 'medium' }).format(new Date(value))
}
