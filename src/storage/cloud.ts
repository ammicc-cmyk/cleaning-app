/** Адрес сервера не секрет. Пока не задан, аккаунт в интерфейсе скрыт. */
const API = (import.meta.env.VITE_API_URL as string | undefined)?.replace(/\/$/, '')
export const cloudEnabled = !!API

export class CloudError extends Error { constructor(readonly status: number, readonly code = '') { super(`cloud ${status} ${code}`) } }

async function call<T>(method: string, path: string, session?: string | null, body?: unknown): Promise<T> {
  let r: Response
  try {
    r = await fetch(API + path, {
      method, body: body === undefined ? undefined : JSON.stringify(body), signal: AbortSignal.timeout(15_000),
      headers: { ...(session && { Authorization: `Bearer ${session}` }), ...(body !== undefined && { 'Content-Type': 'application/json' }) },
    })
  } catch { throw new CloudError(0, 'network') }
  const json = await r.json().catch(() => ({})) as T & { error?: string }
  if (!r.ok) throw new CloudError(r.status, json.error ?? '')
  return json
}

type Token = { token: string }
export const register = (email: string) => call<object>('POST', '/v1/register', null, { email, consent: true })
export const verify = async (token: string, password: string) => (await call<Token>('POST', '/v1/verify', null, { token, password })).token
export const login = async (email: string, password: string) => (await call<Token>('POST', '/v1/login', null, { email, password })).token
export const logout = (session: string) => call<object>('POST', '/v1/logout', session)
export const requestReset = (email: string) => call<object>('POST', '/v1/reset', null, { email })
export const confirmReset = async (token: string, password: string) => (await call<Token>('POST', '/v1/reset/confirm', null, { token, password })).token
export const me = (session: string) => call<{ proUntil: number }>('GET', '/v1/me', session)
export const payCreate = (session: string, plan: string) => call<{ url: string }>('POST', '/v1/pay/create', session, { plan })
export const getPro = (session: string) => call<{ proUntil: number; content: unknown }>('GET', '/v1/pro', session)
export const getProgress = (session: string) => call<{ data: unknown }>('GET', '/v1/progress', session)
export const putProgress = (session: string, data: unknown) => call<object>('PUT', '/v1/progress', session, { data })
export const deleteAccount = (session: string) => call<object>('DELETE', '/v1/account', session)

export const isSessionToken = (x: unknown): x is string => typeof x === 'string' && /^[A-Za-z0-9_-]{40,64}$/.test(x)
/** Одноразовая ссылка из письма: #verify=... или #reset=... */
export function readMailLink(hash: string): { kind: 'verify' | 'reset'; token: string } | null {
  const m = /^#(verify|reset)=([A-Za-z0-9_-]{40,64})$/.exec(hash)
  return m ? { kind: m[1] as 'verify' | 'reset', token: m[2]! } : null
}
