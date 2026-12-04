'use client'
import { useState, type FormEvent } from 'react'
import { useRouter } from 'next/navigation'
import { Download, FileText } from 'lucide-react'
import { dateLabel } from '@/lib/catalog'
import type { UnitFile } from '@/lib/data'
import { message, request } from './request'
import { Table } from './ui'

export function UnitFiles({ unitId, files }: { unitId: number; files: Omit<UnitFile, 'file_path'>[] }) {
  const router = useRouter()
  const [busy, setBusy] = useState(false)
  const [selected, setSelected] = useState<number | null>(null)
  const [status, setStatus] = useState({ error: false, text: '' })
  async function save(event: FormEvent<HTMLFormElement>) {
    event.preventDefault()
    const form = event.currentTarget
    const data = new FormData(form)
    const file = data.get('file')
    if (!(file instanceof File) || file.type !== 'application/pdf' || file.size > 4 * 1024 * 1024) {
      setStatus({ error: true, text: '4 MiB以下のPDFファイルを選択してください。' })
      return
    }
    setBusy(true)
    setStatus({ error: false, text: '' })
    try {
      await request(`/api/units/${unitId}/files${selected ? '/' + selected : ''}`, selected ? 'PATCH' : 'POST', data)
      setStatus({ error: false, text: selected ? '資料を差し替えました。' : '資料を登録しました。' })
      form.reset()
      setSelected(null)
      router.refresh()
    } catch (cause) { setStatus({ error: true, text: message(cause) }) }
    finally { setBusy(false) }
  }
  return <section className="panel">
    <h2><FileText />添付資料・マニュアル</h2>
    <Table headers={['ファイル名','登録日','更新日','操作']} rows={files.map(file => [
      file.file_name, dateLabel(file.created_at), dateLabel(file.updated_at),
      <div className="actions"><a className="button outline" href={`/api/files/${file.id}/download`}><Download size={16} />ダウンロード</a>
        <button type="button" disabled={busy} onClick={() => setSelected(file.id)}>差し替え</button></div>,
    ])} empty="添付資料がありません。" />
    <form className="actions bottom" onSubmit={save}>
      <label>{selected ? `${files.find(file => file.id === selected)?.file_name ?? ''}を差し替え` : '添付資料を登録（PDF・4 MiB以下）'}
        <input key={selected ?? 'new'} type="file" name="file" required accept="application/pdf,.pdf" disabled={busy} />
      </label>
      <button className="primary" disabled={busy}>{busy ? '処理中…' : selected ? '差し替えを保存' : 'アップロード'}</button>
      {selected && <button type="button" disabled={busy} onClick={() => { setSelected(null); setStatus({ error: false, text: '' }) }}>キャンセル</button>}
    </form>
    {status.text && <p role={status.error ? 'alert' : 'status'} className={status.error ? 'error' : 'success'}>{status.text}</p>}
  </section>
}
