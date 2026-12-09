import type { SupabaseClient } from '@supabase/supabase-js'
import { catalog, listSchema, type Entity, type Row } from './catalog'

export class HttpError extends Error {
  constructor(public status: number, message: string, public fields?: Record<string, string>) { super(message) }
}

export function result<T>(response: { data: T; error: { code?: string } | null }) {
  if (!response.error) return response.data
  switch (response.error.code) {
    case '23505': throw new HttpError(409, '同じコードまたは組み合わせが既に登録されています。')
    case '23503':
    case '23001': throw new HttpError(409, '関連データが残っているか、選択したデータが存在しません。')
    case '40001': throw new HttpError(409, '他のユーザーが変更しました。画面を再読み込みしてください。')
    case 'PGRST116':
    case 'P0002': throw new HttpError(404, '対象のデータが見つかりません。')
    case '42501': throw new HttpError(403, 'この操作を行う権限がありません。')
    case '23514':
    case '23502':
    case '22003':
    case '22P02': throw new HttpError(422, '入力値を確認してください。')
    default: throw new HttpError(500, 'データの処理に失敗しました。')
  }
}

export const literalContains = (value: string) => `%${value.replace(/[\\%_*]/g, character => '\\' + character)}%`
const japanMidnight = (value: string) => new Date(`${value}T00:00:00+09:00`)

export async function list(db: SupabaseClient, entity: Entity, params: URLSearchParams) {
  const parsed = listSchema.safeParse(Object.fromEntries(params))
  if (!parsed.success) throw new HttpError(422, '検索条件を確認してください。')
  const { page, limit, from, to, model_id } = parsed.data
  const meta = catalog[entity]
  const columns = [...new Set(['id', ...meta.columns, meta.date])].join(',')
  const select = entity === 'units' && model_id ? `${columns},membership:model_units!inner(model_id)` : columns
  let query = db.from(entity).select(select, { count: 'exact' })
  if (entity === 'units' && model_id) query = query.eq('membership.model_id', model_id)
  for (const key of meta.filters) {
    const value = params.get(key)?.trim()
    if (!value) continue
    if (value.length > 120) throw new HttpError(422, '検索語は120文字以内で入力してください。')
    query = key === 'unit_type' ? query.eq(key, value) : query.ilike(key, literalContains(value))
  }
  if (from) query = query.gte(meta.date, japanMidnight(from).toISOString())
  if (to) query = query.lt(meta.date, new Date(japanMidnight(to).getTime() + 86400000).toISOString())
  const response = await query.order('id', { ascending: false }).range((page - 1) * limit, page * limit - 1)
  const rows = result(response) as unknown as Row[]
  return { rows, total: response.count ?? 0, page, limit }
}

export async function detail(db: SupabaseClient, entity: Entity, id: number) {
  return result(await db.from(entity).select('*').eq('id', id).single()) as Row
}

export async function requireRecord(db: SupabaseClient, entity: Entity, id: number) {
  result(await db.from(entity).select('id').eq('id', id).single())
}

export async function choices(db: SupabaseClient, entity: Entity) {
  const meta = catalog[entity]
  const rows: Row[] = []
  for (let offset = 0; ; offset += 250) {
    const page = result(await db.from(entity).select(`id,${meta.code},${meta.name}`).order('id').range(offset, offset + 249)) as unknown as Row[]
    rows.push(...page)
    if (page.length < 250) return rows.map(row => ({ id: row.id, label: `${row[meta.code]}　${row[meta.name]}` }))
  }
}

export async function modelUnits(db: SupabaseClient, id: number) {
  return result(await db.from('model_units').select('quantity,created_at,unit:units!inner(id,unit_code,unit_name,unit_type)').eq('model_id', id).order('unit_id').overrideTypes<Array<{ quantity: number; created_at: string; unit: { id: number; unit_code: string; unit_name: string; unit_type: string } }>, { merge: false }>()) ?? []
}

export async function unitModels(db: SupabaseClient, id: number) {
  return result(await db.from('model_units').select('quantity,model:models!inner(id,model_code,model_name)').eq('unit_id', id).order('model_id').overrideTypes<Array<{ quantity: number; model: { id: number; model_code: string; model_name: string } }>, { merge: false }>()) ?? []
}

export async function unitParts(db: SupabaseClient, id: number) {
  return result(await db.from('unit_parts').select('part_id,quantity,part:parts!inner(id,part_code,part_name,part_number)').eq('unit_id', id).order('part_id').overrideTypes<Array<{ part_id: number; quantity: number; part: PartChoice }>, { merge: false }>()) ?? []
}

export type PartChoice = { id: number; part_code: string; part_name: string; part_number: string | null }

type UsageModel = { id: number; model_code: string; model_name: string }
type Usage = { quantity: number; unit: { id: number; unit_name: string; memberships: { model: UsageModel }[] } }
type UsageRow = { model: UsageModel | null; unitId: number; unitName: string; quantity: number }
export async function partUsage(db: SupabaseClient, id: number) {
  const links = result(await db.from('unit_parts')
    .select('quantity,unit:units!inner(id,unit_name,memberships:model_units(model:models!inner(id,model_code,model_name)))')
    .eq('part_id', id).order('unit_id').order('model_id', { referencedTable: 'unit.memberships' })
    .overrideTypes<Usage[], { merge: false }>()) ?? []
  return links.flatMap<UsageRow>(({ quantity, unit }) => {
    const { id: unitId, unit_name: unitName, memberships } = unit
    return memberships.length
      ? memberships.map(({ model }) => ({ model, unitId, unitName, quantity }))
      : [{ model: null, unitId, unitName, quantity }]
  })
}

export type UnitFile = { id: number; unit_id: number; file_name: string; file_type: string; file_path: string; created_at: string; updated_at: string }
export type CatalogAttachment = Pick<UnitFile, 'id' | 'file_name' | 'file_type' | 'created_at' | 'updated_at'>
export type AttachmentEntity = 'models' | 'parts'

export function attachmentParent(entity: AttachmentEntity) {
  return entity === 'models' ? 'model_id' : 'part_id'
}

export async function catalogFiles(db: SupabaseClient, entity: AttachmentEntity, id: number) {
  return result(await db.from('catalog_files').select('id,file_name,file_type,created_at,updated_at')
    .eq(attachmentParent(entity), id).order('id').overrideTypes<CatalogAttachment[], { merge: false }>()) ?? []
}

export async function unitFiles(db: SupabaseClient, id: number) {
  return result(await db.from('unit_files').select('id,unit_id,file_name,file_type,created_at,updated_at').eq('unit_id', id).order('id')
    .overrideTypes<Omit<UnitFile, 'file_path'>[], { merge: false }>()) ?? []
}
