export class RequestError extends Error {
  constructor(message: string, public fields: Record<string, string> = {}) { super(message) }
}

export async function request<T>(path: string, method: string, payload?: unknown): Promise<T> {
  let response: Response
  try {
    response = await fetch(path, {
      method,
      ...(payload instanceof FormData
        ? { body: payload }
        : payload === undefined ? {} : { headers: { 'Content-Type': 'application/json' }, body: JSON.stringify(payload) }),
    })
  } catch { throw new RequestError('通信に失敗しました。接続状況を確認してください。') }
  const value = await response.json().catch(() => null)
  if (!response.ok || !value) throw new RequestError(value?.error?.message ?? '処理に失敗しました。', value?.error?.fields)
  return value.data as T
}

export function message(cause: unknown) {
  return cause instanceof RequestError ? cause.message : '処理に失敗しました。'
}
