/** Адрес сервера не секрет. Пока не задан, аккаунт в интерфейсе скрыт. */
const API = (import.meta.env.VITE_API_URL as string | undefined)?.replace(/\/$/, '')
export const cloudEnabled = !!API

export class CloudError extends Error { constructor(readonly status: number, readonly code = '') { super(`cloud ${status} ${code}`) } }

async function call<T>(method: string, path: string, session?: string | null, body?: unknown, timeout = 15_000): Promise<T> {
  let r: Response
  try {
    r = await fetch(API + path, {
      method, body: body === undefined ? undefined : JSON.stringify(body), signal: AbortSignal.timeout(timeout),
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
export interface PhotoTask { text: string; min: number; zone?: 'kitchen' | 'hall' | 'living' | 'bedroom' | 'desk' | 'bath' }
export const photoTidy = (session: string, image: string) => call<{ tasks: PhotoTask[]; note: string; whole?: number; left: number; pro: boolean }>('POST', '/v1/photo', session, { image }, 40_000)
export const getPro = (session: string) => call<{ proUntil: number; content: unknown }>('GET', '/v1/pro', session)
export const getProgress = (session: string) => call<{ data: unknown }>('GET', '/v1/progress', session)
export const putProgress = (session: string, data: unknown) => call<object>('PUT', '/v1/progress', session, { data })
export const deleteAccount = (session: string) => call<object>('DELETE', '/v1/account', session)

// Семья
export interface FamilyView {
  fid: string | null; isOwner?: boolean; me?: string; proUntil?: number
  members?: { mid: string; name: string; kind: 'adult' | 'teen' | 'child'; account: boolean; devices: number }[]
  plan?: { date: string; by: Record<string, string[]> } | null; done?: { date: string; by: Record<string, string[]> } | null
  minutes?: Record<string, number>
}
export const familyGet = (s: string) => call<FamilyView>('GET', '/v1/family', s)
export const familyCreate = (s: string, name: string) => call<FamilyView>('POST', '/v1/family', s, { name })
export const familyDelete = (s: string) => call<object>('DELETE', '/v1/family', s)
export const familyAdd = (s: string, name: string, kind: string) => call<FamilyView>('POST', '/v1/family/member', s, { name, kind })
export const familyRemove = (s: string, mid: string) => call<FamilyView>('DELETE', '/v1/family/member', s, { mid })
export const familyInvite = (s: string) => call<{ code: string }>('POST', '/v1/family/invite', s)
export const familyJoin = (s: string, fid: string, code: string, name: string) => call<FamilyView>('POST', '/v1/family/join', s, { fid, code, name })
export const familyDeviceCode = (s: string, mid: string) => call<{ code: string; fid: string }>('POST', '/v1/family/device', s, { mid })
export const familyDropDevices = (s: string, mid: string) => call<FamilyView>('DELETE', '/v1/family/device', s, { mid })
export const familyPlan = (s: string, date: string, by: Record<string, string[]>) => call<FamilyView>('PUT', '/v1/family/plan', s, { date, by })
export const familyDone = (s: string, date: string, tasks: string[], sec: number) => call<object>('POST', '/v1/family/done', s, { date, tasks, sec })
export const familyLeave = (s: string) => call<object>('POST', '/v1/family/leave', s)
// Телефон участника без аккаунта: вместо входа — ключ устройства, выданный по одноразовой ссылке взрослого.
export interface KidView { name: string; kind: string; pro: boolean; plan: { date: string; tasks: string[] } | null; done: string[]; doneDate: string | null; minutes: number; familyMinutes: number }
export const kidClaim = async (fid: string, code: string) => (await call<{ device: string }>('POST', '/v1/kid/claim', null, { fid, code })).device
export const kidGet = (device: string) => call<KidView>('GET', '/v1/kid', device)
export const kidDone = (device: string, date: string, tasks: string[], sec: number) => call<object>('POST', '/v1/kid/done', device, { date, tasks, sec })
export const todayStr = () => new Date().toLocaleDateString('sv')
/** Ссылки семьи: #join=<семья>.<код> — взрослому, #device=<семья>.<код> — телефону ребёнка. */
export function readFamilyLink(hash: string): { kind: 'join' | 'device'; fid: string; code: string } | null {
  const m = /^#(join|device)=([A-Za-z0-9_-]{40,64})\.([A-Za-z0-9_-]{40,64})$/.exec(hash)
  return m ? { kind: m[1] as 'join' | 'device', fid: m[2]!, code: m[3]! } : null
}
export const familyLink = (kind: 'join' | 'device', fid: string, code: string) => `${location.origin}${location.pathname}#${kind}=${fid}.${code}`

export const isSessionToken = (x: unknown): x is string => typeof x === 'string' && /^[A-Za-z0-9_-]{40,64}$/.test(x)
/** Одноразовая ссылка из письма: #verify=... или #reset=... */
export function readMailLink(hash: string): { kind: 'verify' | 'reset'; token: string } | null {
  const m = /^#(verify|reset)=([A-Za-z0-9_-]{40,64})$/.exec(hash)
  return m ? { kind: m[1] as 'verify' | 'reset', token: m[2]! } : null
}
