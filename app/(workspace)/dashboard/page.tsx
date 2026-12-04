import Link from 'next/link'
import { Cpu, House, Layers3, Package } from 'lucide-react'

const cards = [
  { path: 'models', label: '機種管理', text: '機種の一覧・登録・編集', icon: Cpu },
  { path: 'units', label: 'ユニット管理', text: 'ユニットの一覧・登録・編集', icon: Layers3 },
  { path: 'parts', label: '用品管理', text: '用品の一覧・検索・登録', icon: Package },
]

export default function Dashboard() {
  return <>
    <div className="page-title"><h1><House />ダッシュボード</h1></div>
    <div className="dashboard-grid">{cards.map(({ path, label, text, icon: Icon }) =>
      <Link className={`dash-card ${path}`} href={`/${path}`} key={path}>
        <Icon className="tile-icon" /><div><h2>{label}</h2><p>{text}</p></div>
      </Link>)}</div>
  </>
}
