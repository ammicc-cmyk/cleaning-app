import { useState } from 'react'
import { CloudError, deleteAccount, login, logout, register, requestReset } from '../storage/cloud'
import type { AppState } from '../storage/store'

export type SyncStatus = 'idle' | 'saving' | 'saved' | 'offline' | 'signed-out'
const STATUS: Record<SyncStatus, string> = {
  idle: '', saving: 'Сохраняем…', saved: 'Прогресс сохранён в аккаунте.',
  offline: 'Сохранится, когда появится связь.',
  'signed-out': 'Вход больше не действует. Войдите снова — прогресс на устройстве на месте.',
}

const errorText = (e: unknown) => {
  if (!(e instanceof CloudError)) return 'Что-то пошло не так. Попробуйте ещё раз.'
  if (e.status === 0) return 'Нет связи с сервером. Попробуйте чуть позже.'
  if (e.status === 429) return 'Слишком много попыток. Подождите 15 минут или задайте новый пароль.'
  if (e.code === 'login') return 'Почта или пароль не подошли. Если вы ещё не подтвердили почту, найдите письмо от нас.'
  if (e.code === 'email') return 'Проверьте адрес почты.'
  return 'Сервер сейчас не отвечает. Попробуйте чуть позже.'
}

interface Props { state: AppState; status: SyncStatus; onSession: (s: string | null) => void }

export function Account({ state, status, onSession }: Props) {
  const [mode, setMode] = useState<'login' | 'register' | 'reset'>('login')
  const [email, setEmail] = useState('')
  const [password, setPassword] = useState('')
  const [consent, setConsent] = useState(false)
  const [msg, setMsg] = useState('')
  const [busy, setBusy] = useState(false)
  const [confirmDelete, setConfirmDelete] = useState(false)

  const run = async (f: () => Promise<void>) => {
    setBusy(true); setMsg('')
    try { await f() } catch (e) { setMsg(errorText(e)) }
    setBusy(false)
  }
  const sent = 'Если адрес верный, письмо придёт в течение пары минут. Проверьте и папку «Спам». Ссылка в письме действует час.'

  if (state.session) {
    const s = state.session
    return (
      <>
        <h2>Аккаунт</h2>
        <p className="muted" role="status">{STATUS[status] || 'Прогресс сохраняется в аккаунте и восстановится на другом устройстве после входа.'}</p>
        <button disabled={busy} onClick={() => run(async () => { await logout(s).catch(() => {}); onSession(null) })}>Выйти на этом устройстве</button>
        {!confirmDelete
          ? <button className="link" onClick={() => setConfirmDelete(true)}>Удалить аккаунт</button>
          : <section className="card stack">
            <p>Аккаунт и сохранённый в нём прогресс будут удалены с сервера сразу, без возможности восстановить. Прогресс на этом устройстве останется.</p>
            <button disabled={busy} onClick={() => run(async () => { await deleteAccount(s); onSession(null); setMsg('Аккаунт удалён.') })}>Да, удалить аккаунт</button>
            <button onClick={() => setConfirmDelete(false)}>Не удалять</button>
          </section>}
        <p role="status">{msg}</p>
      </>
    )
  }

  return (
    <>
      <h2>Аккаунт</h2>
      <p className="muted">Не обязателен. Нужен, чтобы прогресс сохранялся на сервере и возвращался на другом телефоне, и для Pro.</p>
      <div className="segments" role="group" aria-label="Аккаунт">
        <button aria-pressed={mode === 'login'} onClick={() => { setMode('login'); setMsg('') }}>Вход</button>
        <button aria-pressed={mode === 'register'} onClick={() => { setMode('register'); setMsg('') }}>Регистрация</button>
        <button aria-pressed={mode === 'reset'} onClick={() => { setMode('reset'); setMsg('') }}>Пароль</button>
      </div>
      <label className="field">Почта
        <input type="email" autoComplete="email" inputMode="email" value={email} onChange={e => setEmail(e.target.value)} />
      </label>
      {mode === 'login' && <>
        <label className="field">Пароль
          <input type="password" autoComplete="current-password" value={password} onChange={e => setPassword(e.target.value)} />
        </label>
        <button className="primary" disabled={busy || !email || !password} onClick={() => run(async () => {
          onSession(await login(email.trim(), password)); setPassword('')
        })}>Войти</button>
      </>}
      {mode === 'register' && <>
        <label className="check">
          <input type="checkbox" checked={consent} onChange={e => setConsent(e.target.checked)} />
          <span>Согласен(на) на обработку персональных данных по <a href="./legal/consent.html" target="_blank" rel="noopener">согласию</a> и <a href="./legal/privacy.html" target="_blank" rel="noopener">политике</a></span>
        </label>
        <button className="primary" disabled={busy || !email || !consent} onClick={() => run(async () => {
          await register(email.trim()); setMsg(sent)
        })}>Получить письмо</button>
        <p className="muted">Пароль вы придумаете по ссылке из письма. Так никто не сможет занять ваш адрес.</p>
      </>}
      {mode === 'reset' && <button className="primary" disabled={busy || !email} onClick={() => run(async () => {
        await requestReset(email.trim()); setMsg(sent)
      })}>Прислать ссылку для нового пароля</button>}
      <p role="status">{msg}</p>
    </>
  )
}
