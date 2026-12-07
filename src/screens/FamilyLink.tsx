import { useState } from 'react'
import { CloudError, familyJoin, kidClaim } from '../storage/cloud'

interface Props {
  link: { kind: 'join' | 'device'; fid: string; code: string }
  session: string | null
  onKid: (device: string) => void
  onJoined: () => void
  onClose: () => void
}

/** Экран по ссылке от семьи: подключить этот телефон ребёнка или вступить взрослым со своим аккаунтом. */
export function FamilyLink({ link, session, onKid, onJoined, onClose }: Props) {
  const [name, setName] = useState('')
  const [msg, setMsg] = useState('')
  const [busy, setBusy] = useState(false)
  const fail = (e: unknown) => setMsg(e instanceof CloudError && e.code === 'code'
    ? 'Ссылка уже использована или устарела. Попросите новую.'
    : e instanceof CloudError && e.code === 'exists' ? 'Вы уже состоите в семье. Сначала выйдите из неё в «Профиле».'
      : 'Не получилось. Проверьте связь и попробуйте ещё раз.')

  if (link.kind === 'device') return (
    <main>
      <h1>Подключить этот телефон к семье?</h1>
      <p>Это телефон ребёнка или подростка. Приложение станет простым: только его дела на сегодня, которые раздаёт взрослый, и комната Минутки. Почта и пароль не нужны.</p>
      {session && <p className="muted">На этом телефоне уже выполнен вход в аккаунт. Если это телефон взрослого, подключать его так не нужно: взрослого приглашают отдельной ссылкой.</p>}
      <button className="primary" disabled={busy} onClick={async () => {
        setBusy(true)
        try { onKid(await kidClaim(link.fid, link.code)) } catch (e) { fail(e); setBusy(false) }
      }}>Подключить</button>
      <button onClick={onClose}>Не сейчас</button>
      <p role="status">{msg}</p>
    </main>
  )

  return (
    <main>
      <h1>Приглашение в семью</h1>
      {!session ? <>
        <p>Чтобы вступить, войдите или зарегистрируйтесь в разделе «Профиль» → «Аккаунт», а потом откройте эту ссылку ещё раз.</p>
        <button className="primary" onClick={onClose}>Хорошо</button>
      </> : <>
        <p>Вы будете видеть общий план на день и свои дела. Pro будет работать, пока он оплачен у того, кто вас пригласил.</p>
        <label className="field">Как вас называть в семье
          <input type="text" maxLength={20} value={name} onChange={e => setName(e.target.value)} placeholder="Например, Папа" />
        </label>
        <button className="primary" disabled={busy} onClick={async () => {
          setBusy(true)
          try { await familyJoin(session, link.fid, link.code, name.trim() || 'Взрослый'); onJoined() } catch (e) { fail(e); setBusy(false) }
        }}>Вступить в семью</button>
        <button onClick={onClose}>Не сейчас</button>
      </>}
      <p role="status">{msg}</p>
    </main>
  )
}
