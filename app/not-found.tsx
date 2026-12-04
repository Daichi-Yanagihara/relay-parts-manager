import Link from 'next/link'
export default function NotFound() {
  return <main className="workspace"><section className="panel"><h1>ページが見つかりません</h1><Link className="button bottom" href="/dashboard">ダッシュボードへ</Link></section></main>
}
