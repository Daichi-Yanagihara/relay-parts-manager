import type { SupabaseClient } from '@supabase/supabase-js'
import { z } from 'zod'
import { body, handle, input, response } from '@/lib/api'
import { catalog, compositionItem, compositionItems, entitySchema, idSchema, membershipSchema, quantitySchema, schemas } from '@/lib/catalog'
import { catalogFiles, detail, HttpError, list, modelUnits, partUsage, requireRecord, result, unitFiles, unitModels, unitParts } from '@/lib/data'
import { fileDelete, fileDownload, fileSave } from '@/lib/files'
import { profile } from '@/lib/session'

const missing = () => new HttpError(404, '対象のAPIが見つかりません。')

async function modelLink(request: Request, db: SupabaseClient, modelId: number, rawUnitId?: string) {
  if (request.method === 'POST' && rawUnitId === 'reuse') {
    const { source_id } = input(z.object({ source_id: idSchema }), await body(request))
    if (source_id === modelId) throw new HttpError(422, '別の機種を流用元に指定してください。')
    await Promise.all([requireRecord(db, 'models', modelId), requireRecord(db, 'models', source_id)])
    const source = await modelUnits(db, source_id)
    if (!source.length) return response({ added: 0 })
    const inserted = result(await db.from('model_units').upsert(source.map(row => ({
      model_id: modelId, unit_id: row.unit.id, quantity: row.quantity,
    })), { onConflict: 'model_id,unit_id', ignoreDuplicates: true }).select('id'))
    return response({ added: inserted?.length ?? 0 })
  }
  if (request.method === 'POST' && !rawUnitId) {
    const { unit_id, quantity } = input(z.object({ unit_id: idSchema, quantity: quantitySchema }), await body(request))
    await Promise.all([requireRecord(db, 'models', modelId), requireRecord(db, 'units', unit_id)])
    const pair = { model_id: modelId, unit_id }
    if (result(await db.from('model_units').select('id').match(pair).maybeSingle())) {
      throw new HttpError(409, 'このユニットは既に登録されています。')
    }
    return response(result(await db.from('model_units').insert({ ...pair, quantity }).select().single()), 201)
  }
  if (!rawUnitId) throw missing()
  const pair = { model_id: modelId, unit_id: input(idSchema, rawUnitId) }
  if (request.method === 'PATCH') {
    const { quantity } = input(z.object({ quantity: quantitySchema }), await body(request))
    return response(result(await db.from('model_units').update({ quantity }).match(pair).select().single()))
  }
  if (request.method === 'DELETE') {
    result(await db.from('model_units').delete().match(pair).select('id').single())
    return response(null)
  }
  throw missing()
}

async function composition(request: Request, db: SupabaseClient, id: number, rawPartId?: string) {
  const method = request.method
  if (method === 'GET' && !rawPartId) {
    await requireRecord(db, 'units', id)
    return response(await unitParts(db, id))
  }
  let items: z.infer<typeof compositionItems>
  let expected: typeof items | null = null
  let operation: string
  if (method === 'POST' && !rawPartId) {
    const item = input(compositionItem, await body(request))
    await Promise.all([requireRecord(db, 'units', id), requireRecord(db, 'parts', item.part_id)])
    if (result(await db.from('unit_parts').select('id').match({ unit_id: id, part_id: item.part_id }).maybeSingle())) {
      throw new HttpError(409, 'この用品は既に登録されています。')
    }
    items = [item]
    operation = 'insert'
  } else if (method === 'PATCH' && !rawPartId) {
    const values = input(z.object({ items: compositionItems, expected: compositionItems }), await body(request))
    items = values.items
    expected = values.expected.sort((a, b) => a.part_id - b.part_id)
    operation = 'replace'
  } else if (rawPartId && (method === 'PATCH' || method === 'DELETE')) {
    const part_id = input(idSchema, rawPartId)
    const quantity = method === 'PATCH'
      ? input(z.object({ quantity: quantitySchema }), await body(request)).quantity : 1
    items = [{ part_id, quantity }]
    operation = method === 'PATCH' ? 'update' : 'delete'
  } else {
    throw missing()
  }
  result(await db.rpc('save_unit_parts', { target: id, items, expected, operation }))
  return response(await unitParts(db, id), method === 'POST' ? 201 : 200)
}

const route = handle(async (request, path, db, user) => {
  const [root, rawId, section, child] = path
  const method = request.method
  if (path.length > 4) throw missing()
  if (root === 'profile' && path.length === 1 && method === 'GET') return response(await profile(user))
  if (root === 'files' && (section === 'download' || section === 'catalog-download') && !child && method === 'GET') {
    return fileDownload(db, input(idSchema, rawId), section === 'catalog-download')
  }
  const parsed = entitySchema.safeParse(root)
  if (!parsed.success) throw missing()
  const entity = parsed.data
  const id = rawId ? input(idSchema, rawId) : null
  if (id && section) {
    if (entity === 'models' && section === 'units') return modelLink(request, db, id, child)
    if (entity === 'units' && section === 'parts') return composition(request, db, id, child)
    if (entity === 'parts' && section === 'usage' && !child && method === 'GET') {
      await requireRecord(db, 'parts', id)
      return response(await partUsage(db, id))
    }
    if (section === 'files') {
      if (!child && method === 'GET') {
        await requireRecord(db, entity, id)
        return response(entity === 'units' ? await unitFiles(db, id) : await catalogFiles(db, entity, id))
      }
      if (child && method === 'DELETE' && entity !== 'units') return fileDelete(db, entity, id, input(idSchema, child))
      if ((!child && method === 'POST') || (child && method === 'PATCH')) {
        return fileSave(request, db, entity, id, child ? input(idSchema, child) : null, user)
      }
    }
    throw missing()
  }
  if (method === 'GET') {
    if (!id) return response(await list(db, entity, new URL(request.url).searchParams))
    const row = await detail(db, entity, id)
    if (entity === 'models') return response({ ...row, units: await modelUnits(db, id) })
    if (entity === 'units') return response({ ...row, models: await unitModels(db, id) })
    return response(row)
  }
  if (id && method === 'DELETE') {
    result(await db.from(entity).delete().eq('id', id).select('id').single())
    return response(null)
  }
  if ((!id && method === 'POST') || (id && method === 'PATCH')) {
    const raw = input(z.record(z.string(), z.unknown()), await body(request))
    const schema: z.ZodType<Record<string, unknown>> = id ? schemas[entity].partial() : schemas[entity]
    const fields = input(schema, raw)
    const code = catalog[entity].code
    if (fields[code]) {
      let existing = db.from(entity).select('id').eq(code, fields[code])
      if (id) existing = existing.neq('id', id)
      if (result(await existing.maybeSingle())) throw new HttpError(409, 'このコードは既に登録されています。', { [code]: '別のコードを入力してください。' })
    }
    if (entity === 'units') {
      const membership = raw.membership === undefined ? null : input(membershipSchema, raw.membership)
      if (!id && membership?.original_model) throw new HttpError(422, '所属機種の指定を確認してください。')
      if (membership?.selected_model) await requireRecord(db, 'models', membership.selected_model)
      const saved = result(await db.rpc('save_unit', {
        target: id, fields, original_model: membership?.original_model ?? null, selected_model: membership?.selected_model ?? null,
      }))
      return response({ id: saved }, id ? 200 : 201)
    }
    if (id) {
      if (!Object.keys(fields).length) throw new HttpError(422, '更新する項目を指定してください。')
      return response(result(await db.from(entity).update(fields).eq('id', id).select().single()))
    }
    return response(result(await db.from(entity).insert(fields).select().single()), 201)
  }
  throw missing()
})

export { route as GET, route as POST, route as PATCH, route as DELETE }
