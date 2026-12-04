import Link from 'next/link'
import { Cpu, House, Layers3, Package } from 'lucide-react'
import type { ReactNode } from 'react'
import { catalog, type Entity } from '@/lib/catalog'

export function Heading({ entity, title, actions, parent }: { entity: Entity; title: string; actions?: ReactNode; parent?: { href: string; label: string } }) {
  const Icon = title.startsWith('用品構成') ? Package : entity === 'models' ? Cpu : entity === 'units' && title.endsWith('一覧') ? Layers3 : Package
  return <>
    {title !== catalog[entity].label + '一覧' && <nav className="crumb" aria-label="パンくずリスト">
      <Link href="/dashboard" aria-label="ダッシュボード"><House size={16} /></Link>
      {title !== catalog[entity].label + '一覧' && <><Link href={`/${entity}`}>{catalog[entity].label}一覧</Link><span aria-hidden="true">›</span></>}
      {parent && <><Link href={parent.href}>{parent.label}</Link><span aria-hidden="true">›</span></>}
      <span aria-current="page">{title}</span>
    </nav>}
    <div className="page-title"><h1><Icon />{title}</h1>{actions && <div className="actions">{actions}</div>}</div>
  </>
}

export function Table({ headers, rows, empty = 'データがありません。' }: { headers: string[]; rows: ReactNode[][]; empty?: string }) {
  if (!rows.length) return <p className="empty">{empty}</p>
  return <div className="table-wrap" tabIndex={0} role="region" aria-label="データ一覧">
    <table><thead><tr>{headers.map(text => <th key={text} scope="col">{text}</th>)}</tr></thead>
      <tbody>{rows.map((row, i) => <tr key={i}>{row.map((cell, col) => <td key={col}>{cell}</td>)}</tr>)}</tbody>
    </table>
  </div>
}

export function RecordLink({ entity, id, children }: { entity: Entity; id: number; children: ReactNode }) {
  return <Link className="text-link" href={`/${entity}/${id}`}>{children}</Link>
}
