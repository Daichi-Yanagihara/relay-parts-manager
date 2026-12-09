'use client'
import { useState } from 'react'
import { Copy } from 'lucide-react'
import { message } from './request'

export type ReuseChoice = { id: number; label: string }

export function ReuseSource({ label, sources, apply, description, disabled = false }: {
  label: string
  description?: string
  sources: ReuseChoice[]
  apply: (id: number) => Promise<string>
  disabled?: boolean
}) {
  const [source, setSource] = useState('')
  const [pending, setPending] = useState(false)
  const [notice, setNotice] = useState({ text: '', error: false })
  async function reuse() {
    setPending(true)
    setNotice({ text: '', error: false })
    try { setNotice({ text: await apply(Number(source)), error: false }) }
    catch (error) { setNotice({ text: message(error), error: true }) }
    finally { setPending(false) }
  }
  if (!sources.length) return null
  return <div className="panel-inset">
    {description && <p className="muted">{description}</p>}
    <div className="actions" style={{ alignItems: 'end' }}>
      <label>{label}<select value={source} disabled={pending || disabled} onChange={event => setSource(event.target.value)}>
        <option value="">流用元を選択</option>
        {sources.map(item => <option key={item.id} value={item.id}>{item.label}</option>)}
      </select></label>
      <button type="button" className="outline" disabled={!source || pending || disabled} onClick={reuse}><Copy size={15} />{pending ? '読み込み中…' : '流用する'}</button>
    </div>
    {notice.text && <p role={notice.error ? 'alert' : 'status'} className={notice.error ? 'error' : 'notice'}>{notice.text}</p>}
  </div>
}
