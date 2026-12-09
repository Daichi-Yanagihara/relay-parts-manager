'use client'
import { useEffect, useRef, useState } from 'react'
import Link from 'next/link'
import { useRouter } from 'next/navigation'
import { Layers3, Plus, Save, Trash2, X } from 'lucide-react'
import { compositionItems } from '@/lib/catalog'
import type { PartChoice } from '@/lib/data'
import { message, request } from './request'
import { RecordLink, Table } from './ui'

import { ReuseSource, type ReuseChoice } from './reuse-source'

type Draft = { part: PartChoice; quantity: string }
export function UnitComposition({ id, initial, sources }: { id: number; initial: { part: PartChoice; quantity: number }[]; sources: ReuseChoice[] }) {
  const router = useRouter()
  const [draft, setDraft] = useState<Draft[]>(initial.map(item => ({ part: item.part, quantity: String(item.quantity) })))
  const [keyword, setKeyword] = useState('')
  const [matches, setMatches] = useState<PartChoice[]>([])
  const [searchPage, setSearchPage] = useState(1)
  const [total, setTotal] = useState(0)
  const [open, setOpen] = useState(false)
  const [searching, setSearching] = useState(false)
  const [searchError, setSearchError] = useState('')
  const [error, setError] = useState('')
  const [busy, setBusy] = useState(false)
  const dialog = useRef<HTMLDialogElement>(null)

  useEffect(() => {
    if (!open) return
    const controller = new AbortController()
    const timer = setTimeout(async () => {
      setSearching(true)
      setSearchError('')
      const query = new URLSearchParams({ part_name: keyword, limit: '10', page: String(searchPage) })
      try {
        const response = await fetch(`/api/parts?${query}`, { signal: controller.signal })
        if (!response.ok) throw new Error()
        const { data } = await response.json() as { data: { rows: PartChoice[]; total: number } }
        if (!controller.signal.aborted) { setMatches(data.rows); setTotal(data.total) }
      } catch {
        if (!controller.signal.aborted) { setMatches([]); setSearchError('用品の検索に失敗しました。') }
      } finally {
        if (!controller.signal.aborted) setSearching(false)
      }
    }, 180)
    return () => { clearTimeout(timer); controller.abort() }
  }, [open, keyword, searchPage])

  async function save() {
    const items = compositionItems.safeParse(draft.map(item => ({ part_id: item.part.id, quantity: item.quantity })))
    if (!items.success) { setError('すべての使用数量に1以上の整数を入力してください。'); return }
    setBusy(true)
    setError('')
    try {
      await request(`/api/units/${id}/parts`, 'PATCH', {
        items: items.data, expected: initial.map(item => ({ part_id: item.part.id, quantity: item.quantity })),
      })
      router.push(`/units/${id}?saved=1`)
      router.refresh()
    } catch (cause) { setError(message(cause)); setBusy(false) }
  }

  return <section className="composition-editor">
    <div className="section-title"><h2><Layers3 />構成用品一覧</h2><button className="compose" disabled={busy} onClick={() => {
      setOpen(true); dialog.current?.showModal()
    }}><Plus size={17} />構成品を追加</button></div>
    <ReuseSource label="構成用品を流用するユニット" sources={sources.filter(item => item.id !== id)} disabled={busy} apply={async source => {
      const rows = await request<typeof initial>(`/api/units/${source}/parts`, 'GET')
      if (!rows.length) return '流用元に構成用品がありません。'
      setDraft(current => [...current, ...rows.filter(row => !current.some(item => item.part.id === row.part.id))
        .map(row => ({ part: row.part, quantity: String(row.quantity) }))])
      return '未追加の用品を反映しました。数量・構成を編集して保存できます。'
    }} />
    <Table headers={['No.','用品コード','用品名','型番','数量','操作']}
      rows={draft.map(({ part, quantity }, index) => [
        index + 1, part.part_code, <RecordLink entity="parts" id={part.id}>{part.part_name}</RecordLink>, part.part_number || '—',
        <input type="number" min={1} max={2147483647} value={quantity} disabled={busy} aria-label={`${part.part_name}の使用数量`} onChange={event => setDraft(rows => rows.map(row => row.part.id === part.id ? { ...row, quantity: event.target.value } : row))} />,
        <button className="danger" disabled={busy} onClick={() => setDraft(rows => rows.filter(row => row.part.id !== part.id))}><Trash2 size={18} />削除</button>,
      ])}
      empty="構成用品がありません。" />
    {error && <p role="alert" className="error">{error}</p>}
    <div className="actions form-actions"><Link className="button" href={`/units/${id}`}><X size={20} />キャンセル</Link><button className="primary" disabled={busy} onClick={save}><Save size={20} />{busy ? '保存中…' : '保存'}</button></div>
    <dialog ref={dialog} onClose={() => setOpen(false)} aria-labelledby="picker-title">
      <div className="section-title"><h2 id="picker-title">構成品を追加</h2><button onClick={() => dialog.current?.close()}>閉じる</button></div>
      <label>用品名<input autoFocus value={keyword} maxLength={120} onChange={event => { setKeyword(event.target.value); setSearchPage(1) }} /></label>
      {searching && <p role="status">検索中…</p>}
      {searchError && <p role="alert" className="error">{searchError}</p>}
      {!searching && !searchError && <Table headers={['コード','用品名','操作']} rows={matches.map(part => [
        part.part_code, part.part_name, <button disabled={draft.some(row => row.part.id === part.id)} onClick={() => {
          setDraft(rows => [...rows, { part, quantity: '1' }]); dialog.current?.close()
        }}>{draft.some(row => row.part.id === part.id) ? '追加済み' : '選択'}</button>,
      ])} empty="検索結果がありません。" />}
      <div className="actions">
        {searchPage > 1 && <button onClick={() => setSearchPage(searchPage - 1)}>前へ</button>}
        {searchPage * 10 < total && <button onClick={() => setSearchPage(searchPage + 1)}>次へ</button>}
      </div>
    </dialog>
  </section>
}
