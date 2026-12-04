'use client'
import { useActionState, useState } from 'react'
import Link from 'next/link'
import { Cpu, Eye, EyeOff, ArrowRight, LockKeyhole, UserRound } from 'lucide-react'
import { guestLogin, login } from '@/app/actions'

export function LoginForm({ configured, confirmation }: { configured: boolean; confirmation: boolean }) {
  const [error, action, pending] = useActionState(login, '')
  const [visible, setVisible] = useState(false)
  const [guestError, guestAction, guestPending] = useActionState(guestLogin, '')
  return <main className="login">
    <section className="login-main">
      <div className="panel login-card">
        <div className="login-heading"><div className="brand-mark"><Cpu /></div><h1>用品管理システム</h1></div>

        {confirmation && <p className="notice">確認リンクからログインできませんでした。メール確認済みの方は、登録時に発行されたユーザーIDでログインしてください。</p>}
        <form action={action}>
          <label htmlFor="userId">ユーザーID <small>必須</small></label>
          <div className="login-input"><UserRound aria-hidden="true" /><input id="userId" name="userId" autoComplete="username" placeholder="例：tanaka01" required maxLength={100} /></div>
          <label htmlFor="password">パスワード <small>必須</small></label>
          <div className="login-input password"><LockKeyhole aria-hidden="true" /><input placeholder="パスワードを入力" id="password" name="password" type={visible ? 'text' : 'password'} autoComplete="current-password" maxLength={256} required />
            <button type="button" onClick={() => setVisible(!visible)} aria-label={visible ? 'パスワードを隠す' : 'パスワードを表示'}>{visible ? <EyeOff size={18} /> : <Eye size={18} />}</button>
          </div>
          {error && <p role="alert" className="error">{error}</p>}
          {!configured && <p className="notice">利用を開始するには Supabase の接続設定が必要です。</p>}
          <button className="primary" disabled={pending}>{pending ? '認証中…' : 'ログイン'}<ArrowRight size={17} /></button>
        </form>
        <p className="auth-switch">アカウントをお持ちでない方は<Link href="/register">新規登録</Link></p>
        <form action={guestAction} className="guest-form">
          <button type="submit" className="outline" disabled={guestPending}><UserRound size={17} />{guestPending ? '接続中…' : 'ゲストログイン'}</button>
          {guestError && <p role="alert" className="error">{guestError}</p>}
        </form>
      </div>
    </section>
  </main>
}
