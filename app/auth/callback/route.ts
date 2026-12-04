import { NextResponse } from 'next/server'
import { authOrigin } from '@/lib/auth-origin'
import { configured, database } from '@/lib/session'

export async function GET(request: Request) {
  const origin = await authOrigin()
  const code = new URL(request.url).searchParams.get('code')
  if (code && configured()) {
    const db = await database()
    const { error } = await db.auth.exchangeCodeForSession(code)
    if (!error) return NextResponse.redirect(new URL('/dashboard', origin))
  }
  return NextResponse.redirect(new URL('/login?confirmation=check', origin))
}
