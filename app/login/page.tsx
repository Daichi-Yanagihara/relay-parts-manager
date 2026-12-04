import { redirect } from 'next/navigation'
import { sessionUser, configured } from '@/lib/session'
import { LoginForm } from '@/components/login-form'

export default async function LoginPage({ searchParams }: { searchParams: Promise<{ confirmation?: string }> }) {
  const user = await sessionUser()
  if (user && !user.guest) redirect('/dashboard')
  return <LoginForm configured={configured()} confirmation={(await searchParams).confirmation === 'check'} />
}
