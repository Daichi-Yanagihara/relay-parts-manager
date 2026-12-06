import type { Metadata } from 'next'
import './globals.css'

export const metadata: Metadata = { title: '電力保護リレー装置 構成管理システム' }
export default function Layout({ children }: { children: React.ReactNode }) {
  return <html lang="ja"><body>{children}</body></html>
}
