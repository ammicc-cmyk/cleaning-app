import { useEffect, useState } from 'react'
import { plural, summary } from '../domain/progress'
import { HOMES } from '../content/home'
import { decodeBackup, encodeBackup, type Backup } from '../domain/backup'
import { reminderIcs } from '../domain/reminder'
import { Account, type SyncStatus } from './Account'
import { cloudEnabled } from '../storage/cloud'
import { downloadText } from '../download'
import { LegalFooter } from './LegalFooter'
import { Fold } from './Fold'
import { MinutkaRoom } from './MinutkaRoom'
import { Family } from './Family'
import { pointsOf, room } from '../domain/points'
import { clearProCache } from './ProContent'
import type { AppState } from '../storage/store'

interface Props { state: AppState; update: (p: Partial<AppState>) => void; onRestore: (b: Backup) => void; sync: SyncStatus; onPro: () => void; onSession: (sec: number) => void; openPart?: 'family' | 'account' | null }

export function Profile({ state, update, onRestore, sync, onPro, onSession, openPart = null }: Props) {
  const [text, setText] = useState('')
  const [msg, setMsg] = useState('')
  const [reminderMsg, setReminderMsg] = useState('')
  // Из Pro кнопки «Открыть семью» и «Войти, чтобы оплатить» приводят сюда: нужный раздел сразу открыт.
  const [familyOpen, setFamilyOpen] = useState(openPart === 'family')
  const [accountOpen, setAccountOpen] = useState(openPart === 'account')
  useEffect(() => {
    if (!openPart) return
    const t = setTimeout(() => document.getElementById(`part-${openPart}`)?.scrollIntoView({ block: 'start', behavior: 'smooth' }), 150)
    return () => clearTimeout(t)
  }, [openPart])
  const s = summary(state.sessions, Date.now())
  const code = encodeBackup(state)
  const unsaved = Math.max(0, state.sessions.length - state.backedUp)
  const backedUp = () => update({ backedUp: state.sessions.length })

  const copy = async () => {
    try {
      await navigator.clipboard.writeText(`${location.origin}${location.pathname}#restore=${code}`)
      backedUp()
      setMsg('Ссылка скопирована. Отправьте её себе в сообщения или заметки.')
    } catch { setMsg('Не получилось скопировать. Попробуйте скачать файл.') }
  }
  const download = () => {
    downloadText(`mikrouborka-${new Date().toLocaleDateString('sv')}.txt`, code, 'text/plain')
    backedUp()
    setMsg('Файл с копией передан в загрузки.')
  }
  const restore = (raw: string) => {
    const got = decodeBackup(raw)
    if (!got) { setMsg('Это не похоже на копию прогресса. Проверьте, что она вставлена целиком.'); return }
    onRestore(got)
    setText('')
    setMsg(`Готово. Сессий в копии: ${got.sessions.length}.`)
  }
  const pickFile = async (f?: File) => {
    if (!f) return
    try { restore(await f.text()) } catch { setMsg('Не получилось прочитать файл.') }
  }

  return (
    <main className="with-nav">
      <h1>Профиль</h1>
      {!state.guiltFree && <section className="card">
        <p className="task">{s.minutes} мин за 30 дней</p>
        <p className="muted">{s.days} {plural(s.days, 'день', 'дня', 'дней')} заботы о доме. Всего сессий: {s.total}.</p>
      </section>}

      {(() => {
        const pts = pointsOf(state.sessions)
        const r = room(pts)
        return <section className="card stack">
          <MinutkaRoom have={r.have} />
          <p className="pro-head"><b>Комната Минутки</b>{!state.guiltFree && <small className="muted">{pts} {plural(pts, 'балл', 'балла', 'баллов')}</small>}</p>
          <p className="muted">{r.next
            ? state.guiltFree ? `Скоро здесь появится: ${r.next.name.toLowerCase()}.` : `Ещё ${r.left} ${plural(r.left, 'минута', 'минуты', 'минут')} уборки — и появится ${r.next.name.toLowerCase()}.`
            : 'Комната обставлена полностью. Баллы продолжают копиться.'} Баллы только прибавляются и не сгорают.</p>
        </section>
      })()}

      <div>
        <Fold title="Моя квартира" hint={HOMES.find(h => h.id === state.home)?.name ?? 'не выбрано'}>
          <div className="chips" role="group" aria-label="Моя квартира">
            {HOMES.map(h => <button key={h.id} aria-pressed={h.id === state.home} onClick={() => update({ home: h.id })}>{h.name}</button>)}
          </div>
          <p className="muted">Подберём задачи и названия мест под ваш дом.</p>
        </Fold>

        <Fold title="Режим без вины" hint={state.guiltFree ? 'включён' : 'выключен'}>
          <label className="check">
            <input type="checkbox" checked={state.guiltFree} onChange={e => update({ guiltFree: e.target.checked })} />
            Не показывать счётчики минут, дней и дел
          </label>
          <p className="muted">Пропуски здесь никогда не обнуляют прогресс.</p>
        </Fold>

        <Fold title="Напоминания в календарь">
          <p className="muted">Добавим 14 дней с местом недели. Дела приложение подберёт, когда вы его откроете.</p>
          <label className="field">Время
            <input type="time" required value={state.remindAt} onChange={e => e.target.value && update({ remindAt: e.target.value })} />
          </label>
          <button onClick={() => {
            downloadText('napominanie.ics', reminderIcs(state.remindAt, new Date(), state), 'text/calendar')
            setReminderMsg('Откройте скачанный файл, чтобы добавить дни в календарь. Повторите через две недели.')
          }}>Добавить в календарь</button>
          <p className="muted" role="status">{reminderMsg || 'Раз в день. Любой день можно удалить в самом календаре.'}</p>
        </Fold>

        {cloudEnabled && state.session && <Fold id="part-family" title="Семья" hint={state.proUntil * 1000 > Date.now() ? undefined : 'входит в Pro'} open={familyOpen} onToggle={setFamilyOpen}>
          <Family state={state} onPro={onPro} onSession={onSession} />
        </Fold>}
        {cloudEnabled && !state.session && !state.kid && <Fold title="Семья" hint="входит в Pro">
          <p className="muted">Общий план на день для всех дома: каждый делает свою часть, дети — немного и попроще. Работает в Pro: нужны аккаунт и оплаченный Pro.</p>
          <button onClick={onPro}>Что даёт Pro и сколько стоит</button>
        </Fold>}
        {state.kid && <Fold title="Семья" hint="телефон подключён">
          <p className="muted">Этот телефон подключён к семье: дела от взрослых видны на экране «Сегодня».</p>
          <button className="link" onClick={() => update({ kid: null })}>Отключить этот телефон от семьи</button>
        </Fold>}

        {cloudEnabled && <Fold id="part-account" title="Аккаунт" open={accountOpen} onToggle={setAccountOpen} hint={state.session ? 'вход выполнен' : 'не обязателен'}>
          <Account state={state} status={sync} onSession={session => { if (!session) clearProCache(); update(session ? { session } : { session: null, proUntil: 0 }) }} />
        </Fold>}

        <Fold title="Копия прогресса" hint={unsaved > 0 && !state.guiltFree && !state.session ? `без копии: ${unsaved}` : undefined}>
          {state.sessions.length > 0 && <>
            <p className="muted">{state.session ? 'Запасной способ: копия' : 'Данные пока хранятся только в этом браузере. Копия'} поможет вернуть их после очистки или на другом телефоне.{unsaved > 0 && !state.guiltFree && ` Новых сессий без копии: ${unsaved}.`}</p>
            <button onClick={copy}>Скопировать ссылку</button>
            <button onClick={download}>Скачать файл</button>
          </>}
          <h3>Восстановить прогресс</h3>
          <label className="field">Ссылка или код
            <textarea rows={3} value={text} onChange={e => setText(e.target.value)} />
          </label>
          <button disabled={!text.trim()} onClick={() => restore(text)}>Восстановить из текста</button>
          <label className="field">Или файл
            <input type="file" accept=".txt,text/plain" onChange={e => { void pickFile(e.target.files?.[0]); e.target.value = '' }} />
          </label>
          <p role="status">{msg}</p>
        </Fold>

        <Fold title="Документы и контакты">
          <LegalFooter />
        </Fold>
      </div>
    </main>
  )
}
