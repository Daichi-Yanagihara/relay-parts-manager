import type { SupabaseClient } from '@supabase/supabase-js'
import { NextResponse } from 'next/server'
import { response } from './api'
import { HttpError, requireRecord, result, type UnitFile } from './data'

const bucketName = 'unit-documents'
const maxSize = 4 * 1024 * 1024

export async function fileDownload(db: SupabaseClient, id: number) {
  const row = result(await db.from('unit_files').select('file_path,file_name').eq('id', id).single())
  if (!row) throw new HttpError(404, '添付資料が見つかりません。')
  const { data, error } = await db.storage.from(bucketName).createSignedUrl(row.file_path, 60, { download: row.file_name })
  if (error || !data) throw new HttpError(500, 'ダウンロードを開始できませんでした。')
  return NextResponse.redirect(data.signedUrl, { status: 303, headers: { 'Cache-Control': 'private, no-store', 'Referrer-Policy': 'no-referrer' } })
}

export async function fileSave(request: Request, db: SupabaseClient, unitId: number, fileId: number | null) {
  const length = Number(request.headers.get('content-length'))
  if (length > maxSize + 65536) throw new HttpError(422, 'ファイルは4 MiB以下にしてください。')
  await requireRecord(db, 'units', unitId)
  let form: FormData
  try { form = await request.formData() }
  catch { throw new HttpError(422, 'ファイルを選択してください。') }
  const target = form.get('file')
  if (!(target instanceof File) || target.size > maxSize || target.size < 5 ||
      target.type !== 'application/pdf' || !/\.pdf$/i.test(target.name) || target.name.length > 200 ||
      /[\u0000-\u001f\u007f\\/]/.test(target.name) ||
      await target.slice(0,5).text() !== '%PDF-') {
    throw new HttpError(422, '4 MiB以下のPDFファイルを選択してください。')
  }
  const previous = fileId
    ? result(await db.from('unit_files').select('*').match({ id: fileId, unit_id: unitId }).single()) as UnitFile
    : null
  const bucket = db.storage.from(bucketName)
  const file_path = `${unitId}/${crypto.randomUUID()}.pdf`
  const { error } = await bucket.upload(file_path, target, { contentType: 'application/pdf', upsert: false })
  if (error) throw new HttpError(500, 'ファイルをアップロードできませんでした。')
  const values = { file_name: target.name, file_type: 'application/pdf', file_path }
  let saved
  try {
    saved = previous
      ? result(await db.from('unit_files').update(values)
        .match({ id: previous.id, unit_id: unitId, file_path: previous.file_path }).select().maybeSingle())
      : result(await db.from('unit_files').insert({ ...values, unit_id: unitId }).select().single())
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
