'use client'
import { useState, type FormEvent } from 'react'
import Link from 'next/link'
import { useRouter } from 'next/navigation'
import { ChevronRight, Layers3, Plus } from 'lucide-react'
import { dateLabel, quantitySchema } from '@/lib/catalog'
import { RecordLink, Table } from './ui'
import { message, request } from './request'

type LinkRow = { quantity: number; created_at: string; unit: { id: number; unit_code: string; unit_name: string; unit_type: string } }

export function ModelLinks({ id, links, units }: { id: number; links: LinkRow[]; units: { id: number; label: string }[] }) {
  const router = useRouter()
  const [busy, setBusy] = useState(false)
  const [adding, setAdding] = useState(false)
  const [status, setStatus] = useState({ error: false, text: '' })
  const url = `/api/models/${id}/units`
  const available = units.filter(unit => !links.some(link => link.unit.id === unit.id))
  async function mutate(path: string, method: string, payload: unknown, success: string) {
    if (busy) return
    setBusy(true)
    setStatus({ error: false, text: '' })
    try {
      await request(path, method, payload)
      setStatus({ error: false, text: success })
      if (method === 'POST') setAdding(false)
      router.refresh()
    } catch (cause) { setStatus({ error: true, text: message(cause) }) }
    finally { setBusy(false) }
  }
  function save(event: FormEvent<HTMLFormElement>, unitId?: number) {
    event.preventDefault()
    const data = new FormData(event.currentTarget)
    const quantity = quantitySchema.safeParse(data.get('quantity'))
    if (!quantity.success) {
      setStatus({ error: true, text: '数量は1以上の整数を入力してください。' })
      return
    }
    if (unitId) void mutate(`${url}/${unitId}`, 'PATCH', { quantity: quantity.data }, '数量を更新しました。')
    else void mutate(url, 'POST', { unit_id: Number(data.get('unit_id')), quantity: quantity.data }, 'ユニットを追加しました。')
  }
  return <section className="panel">
    <div className="section-title"><h2><Layers3 />ユニット一覧</h2>
      {available.length > 0 && <button type="button" className="primary" aria-expanded={adding} onClick={() => setAdding(!adding)}><Plus size={15} />ユニットを追加</button>}
    </div>
    {adding && available.length > 0 && <form className="actions panel-inset" onSubmit={save}>
      <label>ユニット<select name="unit_id" required defaultValue=""><option value="">選択してください</option>{available.map(unit => <option key={unit.id} value={unit.id}>{unit.label}</option>)}</select></label>
      <label>使用数量<input name="quantity" type="number" min={1} max={2147483647} defaultValue={1} required /></label>
      <button className="primary" disabled={busy}>追加</button>
    </form>}
    {status.text && <p className={status.error ? 'error' : 'success'} role={status.error ? 'alert' : 'status'}>{status.text}</p>}
    <Table headers={['ユニットコード','ユニット名','種別','数量','操作','登録日']}
      rows={links.map(({ unit, quantity, created_at }) => [
        unit.unit_code, <RecordLink entity="units" id={unit.id}>{unit.unit_name}</RecordLink>, unit.unit_type,
        quantity,
        <div className="relation-actions">
          <Link className="button primary table-detail" href={`/units/${unit.id}/parts`}><Layers3 size={14} />構成用品を編集</Link>
          <a className="button outline table-detail" href={`/units/${unit.id}`}>詳細<ChevronRight size={13} /></a>
          <details><summary className="button table-detail">数量・紐付け</summary><div className="actions">
            <form key={`${unit.id}:${quantity}`} className="actions" onSubmit={event => save(event, unit.id)}>
              <input aria-label={`${unit.unit_name}の使用数量`} name="quantity" type="number" min={1} max={2147483647} defaultValue={quantity} required />
              <button disabled={busy}>更新</button>
            </form>
            <button className="danger" disabled={busy} onClick={() => {
              if (window.confirm(`${unit.unit_name}の紐付けを解除しますか？`)) void mutate(`${url}/${unit.id}`, 'DELETE', undefined, '紐付けを解除しました。')
            }}>解除</button></div></details>
        </div>,
        dateLabel(created_at),
      ])} empty="登録されたユニットがありません。" />
  </section>
}
