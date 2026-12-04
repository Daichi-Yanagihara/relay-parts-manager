'use client'
import Link from 'next/link'
import { usePathname } from 'next/navigation'
import { ChevronDown, Cpu, House, Layers3, LogOut, Menu, Package, UserRound } from 'lucide-react'
import { logout } from '@/app/actions'

const items = [
  ['/dashboard', 'ダッシュボード', House],
  ['/models', '機種', Cpu],
  ['/units', 'ユニット', Layers3],
  ['/parts', '用品', Package],
] as const

export function WorkspaceFrame({ children, userName, userId }: { children: React.ReactNode; userName: string; userId?: string }) {
  const path = usePathname()
  const [, entity, , view] = path.split('/')
  const dashboard = entity === 'dashboard'
  const editor = path.endsWith('/new') || view === 'edit' || view === 'parts'
  const theme = view === 'parts' ? 'composition' : entity === 'units' || entity === 'parts' ? entity : 'models'
  const links = items.map(([href, label, Icon]) => (
    <Link key={href} href={href} aria-current={path === href || path.startsWith(href + '/') ? 'page' : undefined}>
      <Icon />{label}{editor && href !== '/dashboard' ? '一覧' : ''}
    </Link>
  ))
  const signOut = <form action={logout}><button><LogOut />ログアウト</button></form>
  return <div className={`workspace-frame ${theme} ${dashboard ? 'dashboard-frame' : editor ? 'editor-frame' : 'catalog-frame'}`}>
    <header className="topbar">
      <Link className="brand" href="/dashboard"><Cpu /><strong>{editor ? '設計支援システム' : '用品管理システム'}</strong></Link>
      {!dashboard && !editor && <nav className="top-nav" aria-label="業務メニュー">{links}</nav>}
      {!dashboard && <details className="mobile-nav" key={path}><summary aria-label="メニュー"><Menu /></summary><nav aria-label="業務メニュー">{links}</nav></details>}
      <details className="user-menu"><summary><UserRound /><span>{userName}</span><ChevronDown /></summary><div className="account-menu">{userId && <p className="issued-id">ユーザーID <code>{userId}</code></p>}{signOut}</div></details>
    </header>
    <div className="shell">
      {editor && <aside className="sidebar"><nav aria-label="業務メニュー">{links}</nav>{signOut}</aside>}
      <main className="workspace">{children}</main>
    </div>
  </div>
}
