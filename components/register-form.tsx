'use client'
import Link from 'next/link'
import { useActionState, useState } from 'react'
import { ArrowRight, Cpu, Eye, EyeOff, LockKeyhole, Mail, UserRound } from 'lucide-react'
import { register } from '@/app/actions'

export function RegisterForm() {
  const [state, action, pending] = useActionState(register, { message: '', sent: false, userId: undefined })
  const [visible, setVisible] = useState(false)
  const [submittedPassword, setSubmittedPassword] = useState('')
  return <main className="login"><section className="login-main"><div className="panel login-card">
    <div className="login-heading"><Cpu aria-hidden="true" /><h1>新規登録</h1></div>
    {state.sent ? <div className="success" role="status">
      <p>{state.message}</p>
      {state.userId && <dl className="issued-id">
        <dt>ログイン用ユーザーID</dt><dd><code>{state.userId}</code></dd>
        <dt>パスワード</dt><dd><code>{submittedPassword}</code></dd>
      </dl>}
    </div> : <form action={action} onSubmit={event => {
      const value = new FormData(event.currentTarget).get('password')
      setSubmittedPassword(typeof value === 'string' ? value : '')
    }}>
      <label htmlFor="displayName">名前 <small>必須</small></label>
      <div className="login-input"><UserRound aria-hidden="true" /><input id="displayName" name="displayName" autoComplete="name" required maxLength={80} /></div>
      <label htmlFor="email">メールアドレス <small>必須</small></label>
      <div className="login-input"><Mail aria-hidden="true" /><input id="email" name="email" type="email" autoComplete="email" required maxLength={254} /></div>
      <label htmlFor="new-password">パスワード <small>必須</small></label>
      <div className="login-input password"><LockKeyhole aria-hidden="true" />
        <input id="new-password" name="password" placeholder="8文字以上" type={visible ? 'text' : 'password'} autoComplete="new-password" required minLength={8} maxLength={72} />
        <button type="button" onClick={() => setVisible(!visible)} aria-label={visible ? 'パスワードを隠す' : 'パスワードを表示'}>{visible ? <EyeOff size={18} /> : <Eye size={18} />}</button>
      </div>
      {state.message && <p role="alert" className="error">{state.message}</p>}
      <button className="primary" disabled={pending}>{pending ? '登録中…' : '登録'}<ArrowRight size={17} /></button>
    </form>}
    <p className="auth-switch">すでにアカウントをお持ちの方は<Link href="/login">ログイン</Link></p>
  </div></section></main>
}
