'use client'
import { useRef, useState, type FormEvent } from 'react'
import { useRouter } from 'next/navigation'
import { Download, FileText, FolderOpen, Trash2 } from 'lucide-react'
import { dateLabel } from '@/lib/catalog'
import type { AttachmentEntity, CatalogAttachment } from '@/lib/data'
import { attachmentAccept, attachmentExtension, attachmentLimit } from '@/lib/attachment-types'
import { message, request } from './request'
import { Table } from './ui'

export function CatalogFiles({ entity, recordId, files, canManage }: { entity: AttachmentEntity; recordId: number; files: CatalogAttachment[]; canManage: boolean }) {
  const router = useRouter()
  const fileInput = useRef<HTMLInputElement>(null)
  const [fileName, setFileName] = useState('')
  const [busy, setBusy] = useState(false)
  const [selected, setSelected] = useState<number | null>(null)
  const [error, setError] = useState('')
  async function save(event: FormEvent<HTMLFormElement>) {
    event.preventDefault()
    const form = event.currentTarget
    const data = new FormData(form)
    const file = data.get('file')
    if (!(file instanceof File) || !attachmentExtension(file.name) || file.size > attachmentLimit) {
      setError('対応形式のファイルを4 MiB以下で選択してください。')
      return
    }
    setBusy(true)
    setError('')
    try {
      await request(`/api/${entity}/${recordId}/files${selected ? '/' + selected : ''}`, selected ? 'PATCH' : 'POST', data)
      form.reset()
      setFileName('')
      setSelected(null)
      router.refresh()
    } catch (cause) { setError(message(cause)) }
    finally { setBusy(false) }
  }
  async function remove(id: number, name: string) {
    if (!window.confirm(`「${name}」を削除しますか？`)) return
    setBusy(true)
    setError('')
    try {
      await request(`/api/${entity}/${recordId}/files/${id}`, 'DELETE')
      if (selected === id) {
        setSelected(null)
        setFileName('')
      }
      router.refresh()
    } catch (cause) { setError(message(cause)) }
    finally { setBusy(false) }
  }
  return <section className="panel">
    <h2><FileText />添付資料</h2>
    {files.length > 0 && <Table headers={['ファイル名','登録日','更新日','操作']} rows={files.map(file => [
      file.file_name, dateLabel(file.created_at), dateLabel(file.updated_at),
      <div className="actions"><a className="button outline" href={`/api/files/${file.id}/catalog-download`}><Download size={16} />ダウンロード</a>
        {canManage && <button type="button" disabled={busy} onClick={() => {
          if (selected !== file.id) setFileName('')
          setSelected(file.id)
        }}>差し替え</button>}
        <button type="button" className="danger" disabled={busy} onClick={() => remove(file.id, file.file_name)}><Trash2 size={16} />削除</button>
      </div>,
    ])} />}
    <form className="bottom" onSubmit={save}>
      <p>{selected ? `${files.find(file => file.id === selected)?.file_name ?? ''}を差し替え` : '添付資料を登録（PDF・Word・Excelなど、4 MiB以下）'}</p>
      <div role="status">
        {fileName && <div className={`mt-2 flex min-w-0 items-start gap-2 rounded-md border px-3 py-2 ${entity === "parts" ? "border-violet-200 bg-violet-50 text-violet-700" : "border-blue-200 bg-blue-50 text-blue-700"}`}>
          <FileText className="mt-0.5 shrink-0" size={20} aria-hidden="true" />
          <div className="min-w-0">
            <p className="text-sm font-medium text-slate-600">選択したファイル</p>
            <p className="wrap-anywhere text-base font-semibold text-slate-900">{fileName}</p>
          </div>
        </div>}
      </div>
      <div className="actions mt-2">
        <input key={selected ?? 'new'} ref={fileInput} style={{ display: 'none' }} type="file" name="file" accept={attachmentAccept} disabled={busy}
          onChange={event => setFileName(event.currentTarget.files?.[0]?.name ?? '')} />
        <button type="button" className="outline" disabled={busy} onClick={() => fileInput.current?.click()}><FolderOpen size={16} />ファイルを選択</button>
        <button className="primary" disabled={busy || !fileName}>{busy ? '処理中…' : selected ? '差し替えを保存' : 'アップロード'}</button>
        {selected && <button type="button" disabled={busy} onClick={() => {
          setSelected(null)
          setFileName('')
          setError('')
        }}>キャンセル</button>}
      </div>
    </form>
    {error && <p role="alert" className="error">{error}</p>}
  </section>
}
