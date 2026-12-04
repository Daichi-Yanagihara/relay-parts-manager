import { createServerClient } from '@supabase/ssr'
import { cookies } from 'next/headers'
import { cache } from 'react'

export const configured = () => Boolean(process.env.NEXT_PUBLIC_SUPABASE_URL && process.env.NEXT_PUBLIC_SUPABASE_PUBLISHABLE_KEY)
export const database = cache(async () => {
  const jar = await cookies()
  return createServerClient(process.env.NEXT_PUBLIC_SUPABASE_URL!, process.env.NEXT_PUBLIC_SUPABASE_PUBLISHABLE_KEY!, {
    cookieOptions: { httpOnly: true },
    cookies: {
      getAll: () => jar.getAll(),
      setAll: values => {
        try { for (const { name, value, options } of values) jar.set(name, value, options) }
        catch { /* Server Components receive refreshed cookies from Proxy. */ }
      },
    },
  })
})

export const sessionUser = cache(async () => {
  await cookies()
  if (!configured()) return null
  const db = await database()
  const { data } = await db.auth.getClaims()
  const claims = data?.claims
  if (!claims?.sub) return null
  const displayName = claims.user_metadata?.display_name
  return { id: claims.sub, guest: claims.is_anonymous === true, displayName: typeof displayName === 'string' ? displayName.slice(0, 80) : null }
})

export async function profile(id: string) {
  const db = await database()
  const { data } = await db.from('profiles').select('user_id,display_name').eq('id', id).maybeSingle()
  return data
}
