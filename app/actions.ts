'use server'
import { createClient } from '@supabase/supabase-js'
import { redirect } from 'next/navigation'
import { z } from 'zod'
import { authOrigin } from '@/lib/auth-origin'
import { configured, database } from '@/lib/session'

const emailAddress = z.email().max(254)
const credentials = z.object({
  userId: z.string().trim().min(1).max(100).refine(value => !value.includes('@')),
  password: z.string().min(1).max(256),
})
const registration = z.object({
  displayName: z.string().trim().min(1).max(80),
  email: z.string().trim().pipe(emailAddress),
  password: z.string().min(8).max(72).refine(value => new TextEncoder().encode(value).length <= 72),
})

function adminClient() {
  const secret = process.env.SUPABASE_SECRET_KEY
  if (!secret) return null
  return createClient(process.env.NEXT_PUBLIC_SUPABASE_URL!, secret, {
    auth: { persistSession: false, autoRefreshToken: false },
  })
}

async function resolveEmail(userId: string) {
  const admin = adminClient()
  if (!admin) return null
  const { data } = await admin.from('profiles').select('id').eq('user_id', userId).maybeSingle()
  if (!data) return null
  const { data: auth } = await admin.auth.admin.getUserById(data.id)
  return auth?.user?.email ?? null
}

export async function login(_: string, form: FormData) {
  const parsed = credentials.safeParse({ userId: form.get('userId'), password: form.get('password') })
  if (!parsed.success) return 'ユーザーIDとパスワードを確認してください。'
  if (!configured()) return 'Supabaseの接続設定を確認してください。'
  const failure = 'ログインできませんでした。入力内容とメール認証の状態を確認してください。'
  try {
    const email = await resolveEmail(parsed.data.userId)
    if (!email) return failure
    const db = await database()
    const { error } = await db.auth.signInWithPassword({ email, password: parsed.data.password })
    if (error) return failure
  } catch {
    return failure
  }
  redirect('/dashboard')
}

export async function guestLogin() {
  if (!configured()) return 'Supabaseの接続設定を確認してください。'
  try {
    const db = await database()
    const { error } = await db.auth.signInAnonymously()
    if (error) return '現在ゲストログインをご利用いただけません。'
  } catch {
    return '現在ゲストログインをご利用いただけません。'
  }
  redirect('/dashboard')
}

type RegistrationState = { message: string; sent: boolean; userId?: string }
export async function register(_: RegistrationState, form: FormData): Promise<RegistrationState> {
  const parsed = registration.safeParse({ displayName: form.get('displayName'), email: form.get('email'), password: form.get('password') })
  if (!parsed.success) return { sent: false, message: '名前、メールアドレス、パスワードを確認してください。パスワードは8文字以上、72バイト以内です。' }
  const failure = { sent: false, message: '登録できませんでした。時間をおいて再度お試しください。' }
  if (!configured()) return failure
  const admin = adminClient()
  if (!admin) return failure
  try {
    const settings = await fetch(new URL('/auth/v1/settings', process.env.NEXT_PUBLIC_SUPABASE_URL!), {
      headers: { apikey: process.env.NEXT_PUBLIC_SUPABASE_PUBLISHABLE_KEY! },
      cache: 'no-store',
    })
    if (!settings.ok || (await settings.json()).mailer_autoconfirm !== false) return failure
    const db = await database()
    const { data, error } = await db.auth.signUp({
      email: parsed.data.email,
      password: parsed.data.password,
      options: {
        emailRedirectTo: new URL('/auth/callback', await authOrigin()).href,
        data: { display_name: parsed.data.displayName },
      },
    })
    if (error) return failure
    if (data.session) {
      await db.auth.signOut({ scope: 'local' })
      return failure
    }
    // Supabase can return an obfuscated user with no identities for a duplicate signup.
    const profile = data.user?.identities?.length
      ? await admin.from('profiles').select('user_id').eq('id', data.user.id).maybeSingle()
      : null
    const userId = profile?.data?.user_id
    return { sent: true, userId, message: '登録用の確認メールをご確認ください。メールのリンクは登録に使用したブラウザーで開いてください。' }
  } catch {
    return failure
  }
}

export async function logout() {
  if (configured()) {
    const db = await database()
    await db.auth.signOut({ scope: 'local' })
  }
  redirect('/login')
}
