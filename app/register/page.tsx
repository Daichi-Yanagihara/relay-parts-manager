import { redirect } from 'next/navigation'
import { sessionUser } from '@/lib/session'
import { RegisterForm } from '@/components/register-form'

export default async function RegisterPage() {
  const user = await sessionUser()
  if (user && !user.guest) redirect('/dashboard')
  return <RegisterForm />
}
