'use client'
import { sizes } from '@/lib/catalog'

export function PageSize({ value }: { value: number }) {
  return <select name="limit" defaultValue={value} onChange={event => event.currentTarget.form?.requestSubmit()}>
    {sizes.map(size => <option key={size} value={size}>{size}件</option>)}
  </select>
}
