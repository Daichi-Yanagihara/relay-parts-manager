import { redirect } from 'next/navigation'
import { profile, sessionUser } from '@/lib/session'
import { WorkspaceFrame } from '@/components/workspace-nav'

export default async function Workspace({ children }: { children: React.ReactNode }) {
  const session = await sessionUser()
  if (!session) redirect('/login')
  const user = session.guest ? null : await profile(session.id)
  const name = session.guest ? 'ゲスト（閲覧専用）' : user?.display_name || session.displayName || user?.user_id || 'ログインユーザー'
  return <WorkspaceFrame userName={name} userId={user?.user_id}>{children}</WorkspaceFrame>
}
