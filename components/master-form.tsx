'use client'
import { useRef, useState, type FormEvent } from 'react'
import { useRouter } from 'next/navigation'
import Link from 'next/link'
import { Info, Layers3, Save } from 'lucide-react'
import { catalog, schemas, type Entity, type Row } from '@/lib/catalog'
import { message, request, RequestError } from './request'

import { ReuseSource, type ReuseChoice as Choice } from './reuse-source'
export function MasterForm({ entity, record, models = [], originalModel, sources }: { entity: Entity; record?: Row; models?: Choice[]; originalModel?: number; sources: Choice[] }) {
  const router = useRouter()
  const formRef = useRef<HTMLFormElement>(null)
  const [prefill, setPrefill] = useState<{ values: Row; version: number }>()
  const [busy, setBusy] = useState(false)
  const [error, setError] = useState('')
  const [fields, setFields] = useState<Record<string,string>>({})
  const meta = catalog[entity]
  const base = `/${entity}`
  const target = record ? `${base}/${record.id}` : base
  async function reuse(source: number) {
    const values = await request<Row>(`/api${base}/${source}`, 'GET')
    const form = formRef.current
    if (!form) return ''
    const code = String(new FormData(form).get(meta.code) ?? '')
    setPrefill(previous => ({ values: { ...values, [meta.code]: code }, version: (previous?.version ?? 0) + 1 }))
    setFields({})
    return '入力欄に反映しました。内容を確認し、必要に応じて変更して保存してください。'
  }
  async function save(event: FormEvent<HTMLFormElement>) {
    event.preventDefault()
    if (busy) return
    const form = new FormData(event.currentTarget)
    const raw = Object.fromEntries(meta.fields.map(field => {
      const value = String(form.get(field.key) ?? '').trim()
      return [field.key, field.type === 'number' ? (value ? Number(value) : null) : (value || (field.required ? '' : null))]
    }))
    const validated = schemas[entity].safeParse(raw)
    setError('')
    setFields({})
    if (!validated.success) {
      setFields(Object.fromEntries(validated.error.issues.map(issue => [String(issue.path[0]), issue.message])))
      return
    }
    const selectedModel = Number(form.get('selected_model')) || null
    const membership = entity === 'units' ? { original_model: originalModel ?? null, selected_model: selectedModel } : undefined
    setBusy(true)
    try {
      const saved = await request<{ id: number }>(`/api${target}`, record ? 'PATCH' : 'POST', { ...validated.data, membership })
      router.push(`${base}/${saved.id}?saved=1`)
      router.refresh()
    } catch (cause) {
      setError(message(cause))
      if (cause instanceof RequestError) setFields(cause.fields)
      setBusy(false)
    }
  }
  const placeholders: Record<string, string> = {
    model_code: '例：M-001', model_name: '例：保護リレーA', purpose: '例：送電系統の保護',
    unit_code: '例：U-001', unit_name: '例：演算ユニット', model_number: '例：U-1001', summary: '例：保護リレー装置の演算処理を行うユニット。',
    part_code: '例：P-001', part_name: '例：制御基板', part_number: '例：A-001', unit_price: '例：10000',
    specifications: '例：電源電圧、処理能力、インタフェースなど', notes: '例：代替品情報、使用上の注意など',
  }
  function fieldRow(key: string) {
      const field = meta.fields.find(item => item.key === key)!
      const textarea = field.type === 'textarea' || key === 'purpose'
      const defaultValue = (prefill?.values ?? record)?.[field.key] ?? ''
      const attrs = { name: field.key, defaultValue, required: field.required, 'aria-invalid': Boolean(fields[field.key]) }
      return <label key={`${field.key}:${prefill?.version ?? 0}`} className={`field-row ${textarea ? 'wide' : ''}`}>
        <span className="field-label">{field.label} {field.required && <small>必須</small>}</span>
        <span className="field-control">
        {textarea ? <textarea {...attrs} placeholder={placeholders[key]} maxLength={field.max} />
          : field.options ? <select {...attrs}><option value="">選択してください</option>
            {typeof defaultValue === 'string' && defaultValue && !field.options.includes(defaultValue) && <option>{defaultValue}</option>}
            {field.options.map(option => <option key={option}>{option}</option>)}</select>
          : <input {...attrs} placeholder={placeholders[key]} maxLength={field.max} type={field.type ?? 'text'} min={field.type === 'number' ? 0 : undefined}
            step={field.key === 'unit_price' ? '0.01' : field.type === 'number' ? '1' : undefined} />}
        {fields[field.key] && <span role="alert" className="field-error">{fields[field.key]}</span>}
        </span>
      </label>
  }
  const fieldOrder = entity === 'parts'
    ? ['part_code','category','part_name','subcategory','part_number','manufacturer','unit_price','unit','lead_time_days','specifications','notes']
    : meta.fields.map(field => field.key)
  return <form ref={formRef} className="panel master-form" onSubmit={save} noValidate>
    <ReuseSource label={`入力内容を流用する${meta.label}`} description="現在入力しているコードや所属機種を使い、その他の入力欄に流用元の内容を反映します。" sources={sources.filter(item => item.id !== record?.id)} apply={reuse} disabled={busy} />
    <section className="form-section"><h2><Info />{meta.label}情報</h2>
      <div className={`form-grid ${entity === 'models' ? 'single-form' : ''}`}>{fieldOrder.map(fieldRow)}</div>
    </section>
    {entity === 'units' && <section className="form-section"><h2><Layers3 />関連機種</h2>
      <label className="field-row"><span className="field-label">所属機種</span><span className="field-control"><select name="selected_model" defaultValue={originalModel ?? ''}>
        <option value="">所属なし</option>{models.map(item => <option key={item.id} value={item.id}>{item.label}</option>)}
      </select></span></label>
    </section>}
    {error && <p role="alert" className="error">{error}</p>}
    <div className="actions form-actions"><Link className="button" href={target}>キャンセル</Link><button className="primary" disabled={busy}><Save size={20} />{busy ? '保存中…' : '保存'}</button></div>
  </form>
}
