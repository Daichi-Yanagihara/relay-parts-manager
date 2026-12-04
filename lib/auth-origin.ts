import { headers } from 'next/headers'

export async function authOrigin() {
  if (process.env.APP_URL) return new URL(process.env.APP_URL).origin
  if (process.env.VERCEL_PROJECT_PRODUCTION_URL) return new URL('https://' + process.env.VERCEL_PROJECT_PRODUCTION_URL).origin
  const host = (await headers()).get('host')
  if (host && /^(localhost|127\.0\.0\.1)(:\d+)?$/.test(host)) return 'http://' + host
  throw new Error('APP_URL is required outside local development')
}
