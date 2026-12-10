import { NextResponse } from 'next/server'
import { z } from 'zod'
import { database, sessionUser } from './session'
import { HttpError } from './data'

export function input<T>(schema: z.ZodType<T>, value: unknown): T {
  const parsed = schema.safeParse(value)
  if (parsed.success) return parsed.data
  const fields = Object.fromEntries(parsed.error.issues.map(issue => [String(issue.path[0] ?? '_'), issue.message]))
  throw new HttpError(422, '入力内容を確認してください。', fields)
}

export async function body(request: Request): Promise<unknown> {
  try { return await request.json() }
  catch { throw new HttpError(422, '入力データの形式が正しくありません。') }
}

export function response(data: unknown, status = 200) {
  return NextResponse.json({ data }, { status, headers: { 'Cache-Control': 'private, no-store' } })
}

export function sameOrigin(request: Request) {
  const origin = request.headers.get('origin')
  if (!origin) return
  const url = new URL(request.url)
  // Next.js can normalize the request URL's hostname before a Route Handler runs.
  const host = request.headers.get('host') ?? url.host
  const forwardedProtocol = request.headers.get('x-forwarded-proto')
  const protocol = forwardedProtocol === 'https' || forwardedProtocol === 'http' ? forwardedProtocol : url.protocol.slice(0, -1)
  if (origin !== `${protocol}://${host}`) throw new HttpError(403, 'この操作を行う権限がありません。')
}

export function handle(run: (request: Request, path: string[], db: Awaited<ReturnType<typeof database>>, user: string) => Promise<Response>) {
  return async (request: Request, context: { params: Promise<{ route: string[] }> }) => {
    try {
      if (request.method !== 'GET') sameOrigin(request)
      const user = await sessionUser()
      if (!user) throw new HttpError(401, 'ログインしてください。')
      const path = (await context.params).route
      const catalogFileRoute = (path[0] === 'models' || path[0] === 'parts') && path[2] === 'files'
      const guestFileRoute = (catalogFileRoute && !path[3] && ['GET', 'POST'].includes(request.method)) ||
        (catalogFileRoute && path.length === 4 && request.method === 'DELETE') ||
        (path[0] === 'files' && path[2] === 'catalog-download' && request.method === 'GET')
      if (user.guest && (path[0] === 'files' || path[2] === 'files') && !guestFileRoute) {
        throw new HttpError(403, 'この添付資料操作には登録済みアカウントが必要です。')
      }
      return await run(request, path, await database(), user.id)
    } catch (cause) {
      const error = cause instanceof HttpError ? cause : new HttpError(500, '処理に失敗しました。')
      return NextResponse.json({ error: { message: error.message, fields: error.fields } }, {
        status: error.status, headers: { 'Cache-Control': 'private, no-store' },
      })
    }
  }
}
