import type { SupabaseClient } from '@supabase/supabase-js'
import { NextResponse } from 'next/server'
import { response } from './api'
import { HttpError, requireRecord, result, attachmentParent, type AttachmentEntity } from './data'

import { attachmentExtension, attachmentLimit as maxSize, attachmentTypes } from './attachment-types'

const legacyBucket = 'unit-documents'
const catalogBucket = 'catalog-documents'

export async function fileDownload(db: SupabaseClient, id: number, catalog = false) {
  const row = result(await db.from(catalog ? 'catalog_files' : 'unit_files').select('file_path,file_name').eq('id', id).single())
  if (!row) throw new HttpError(404, '添付資料が見つかりません。')
  const { data, error } = await db.storage.from(catalog ? catalogBucket : legacyBucket).createSignedUrl(row.file_path, 60, { download: row.file_name })
  if (error || !data) throw new HttpError(500, 'ダウンロードを開始できませんでした。')
  return NextResponse.redirect(data.signedUrl, { status: 303, headers: { 'Cache-Control': 'private, no-store', 'Referrer-Policy': 'no-referrer' } })
}

export async function fileSave(request: Request, db: SupabaseClient, entity: AttachmentEntity | 'units', recordId: number, fileId: number | null, uploaderId: string) {
  const length = Number(request.headers.get('content-length'))
  if (length > maxSize + 65536) throw new HttpError(422, 'ファイルは4 MiB以下にしてください。')
  await requireRecord(db, entity, recordId)
  const legacy = entity === 'units'
  const table = legacy ? 'unit_files' : 'catalog_files'
  const parent = { [entity === 'units' ? 'unit_id' : attachmentParent(entity)]: recordId }
  let form: FormData
  try { form = await request.formData() }
  catch { throw new HttpError(422, 'ファイルを選択してください。') }
  const target = form.get('file')
  const extension = target instanceof File ? attachmentExtension(target.name) : null
  if (!(target instanceof File) || !extension || target.size < 1 || target.size > maxSize ||
      target.name.length > 200 || /[\u0000-\u001f\u007f\\/]/.test(target.name) ||
      (legacy && extension !== 'pdf') || !await matchesFormat(target, extension)) {
    throw new HttpError(422, '対応形式のファイルを4 MiB以下で選択してください。')
  }
  const contentType = attachmentTypes[extension]
  const previous = fileId
    ? result(await db.from(table).select('id,file_path').match({ id: fileId, ...parent }).single())
    : null
  const bucket = db.storage.from(legacy ? legacyBucket : catalogBucket)
  const prefix = legacy ? entity : `${uploaderId}/${entity}`
  const directory = previous?.file_path.slice(0, previous.file_path.lastIndexOf('/') + 1) || `${prefix}/${recordId}/`
  const file_path = `${directory}${crypto.randomUUID()}.${extension}`
  const { error } = await bucket.upload(file_path, target, { contentType, upsert: false })
  if (error) throw new HttpError(500, 'ファイルをアップロードできませんでした。')
  const values = { file_name: target.name, file_type: contentType, file_path }
  let saved
  try {
    saved = previous
      ? result(await db.from(table).update(values)
        .match({ id: previous.id, ...parent, file_path: previous.file_path }).select().maybeSingle())
      : result(await db.from(table).insert({ ...values, ...parent, ...(legacy ? {} : { uploader_id: uploaderId }) }).select().single())
    if (!saved) throw new HttpError(409, '添付資料が更新されています。画面を再読み込みしてください。')
  } catch (cause) {
    // The Storage deletion policy independently checks that no metadata references the object.
    const cleanup = await bucket.remove([file_path])
    if (cleanup.error) console.error('Unreferenced upload cleanup failed', file_path)
    throw cause
  }
  if (previous) {
    const cleanup = await bucket.remove([previous.file_path])
    if (cleanup.error) console.error('Superseded upload cleanup failed', previous.file_path)
  }
  return response(saved, previous ? 200 : 201)
}

async function matchesFormat(file: File, extension: keyof typeof attachmentTypes) {
  const bytes = new Uint8Array(await file.slice(0, 8).arrayBuffer())
  const starts = (...signature: number[]) => signature.every((byte, index) => bytes[index] === byte)
  switch (extension) {
    case 'pdf': return starts(0x25, 0x50, 0x44, 0x46, 0x2d)
    case 'docx':
    case 'xlsx':
    case 'pptx': return starts(0x50, 0x4b, 0x03, 0x04)
    case 'doc':
    case 'xls':
    case 'ppt': return starts(0xd0, 0xcf, 0x11, 0xe0, 0xa1, 0xb1, 0x1a, 0xe1)
    case 'png': return starts(0x89, 0x50, 0x4e, 0x47, 0x0d, 0x0a, 0x1a, 0x0a)
    case 'jpg':
    case 'jpeg': return starts(0xff, 0xd8, 0xff)
    case 'csv':
    case 'txt': return !(new Uint8Array(await file.arrayBuffer())).includes(0)
  }
}

export async function fileDelete(db: SupabaseClient, entity: AttachmentEntity, recordId: number, fileId: number) {
  const row = result(await db.from('catalog_files').delete()
    .match({ id: fileId, [attachmentParent(entity)]: recordId }).select('file_path').single())
  if (!row) throw new HttpError(404, '添付資料が見つかりません。')
  const cleanup = await db.storage.from(catalogBucket).remove([row.file_path])
  if (cleanup.error) console.error('Deleted attachment cleanup failed', row.file_path)
  return response(null)
}
