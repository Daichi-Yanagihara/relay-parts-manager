'use client'
import { useState } from 'react'
import { useRouter } from 'next/navigation'
import { Trash2 } from 'lucide-react'
import { message, request } from './request'

export function DeleteRecord({ entity, id, label }: { entity: string; id: number; label: string }) {
  const router = useRouter()
  const [error, setError] = useState('')
  const [busy, setBusy] = useState(false)
  async function remove() {
    if (busy || !window.confirm(`${label}を削除しますか？`)) return
    setBusy(true)
    setError('')
    try {
      await request(`/api/${entity}/${id}`, 'DELETE')
      router.push(`/${entity}?deleted=1`)
      router.refresh()
    } catch (cause) { setError(message(cause)); setBusy(false) }
  }
  return <>
    <button className="danger" disabled={busy} onClick={remove}><Trash2 size={16} />{busy ? '削除中…' : '削除'}</button>
    {error && <p className="error" role="alert">{error}</p>}
  </>
}
