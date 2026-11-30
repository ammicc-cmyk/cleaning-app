import { useState } from 'react'
import { CloudError, confirmReset, verify } from '../storage/cloud'

interface Props { link: { kind: 'verify' | 'reset'; token: string }; onDone: (session: string | null) => void }

/** Экран по ссылке из письма: придумать пароль. Ссылка одноразовая и действует час. */
export function MailLink({ link, onDone }: Props) {
  const [password, setPassword] = useState('')
  const [again, setAgain] = useState('')
  const [msg, setMsg] = useState('')
  const [busy, setBusy] = useState(false)
  const ok = password.length >= 8 && password === again

  const submit = async () => {
    setBusy(true); setMsg('')
    try {
      onDone(await (link.kind === 'verify' ? verify : confirmReset)(link.token, password))
    } catch (e) {
      setMsg(e instanceof CloudError && e.code === 'token'
        ? 'Ссылка уже использована или устарела. Запросите новое письмо в разделе «Профиль».'
        : 'Не получилось. Проверьте связь и попробуйте ещё раз.')
    }
    setBusy(false)
  }

  return (
    <main>
      <h1>{link.kind === 'verify' ? 'Придумайте пароль' : 'Новый пароль'}</h1>
      <p>{link.kind === 'verify' ? 'Последний шаг регистрации: пароль для входа в аккаунт.' : 'Придумайте новый пароль. Старые входы на других устройствах перестанут действовать.'}</p>
      <label className="field">Пароль, не короче 8 символов
        <input type="password" autoComplete="new-password" value={password} onChange={e => setPassword(e.target.value)} />
      </label>
      <label className="field">Ещё раз
        <input type="password" autoComplete="new-password" value={again} onChange={e => setAgain(e.target.value)} />
      </label>
      {again && password !== again && <p className="muted">Пароли пока не совпадают.</p>}
      <button className="primary" disabled={!ok || busy} onClick={submit}>Сохранить пароль</button>
      <button onClick={() => onDone(null)}>Не сейчас</button>
      <p role="status">{msg}</p>
    </main>
  )
}
