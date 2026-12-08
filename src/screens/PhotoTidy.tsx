import { useRef, useState } from 'react'
import { CloudError, photoTidy, type PhotoTask } from '../storage/cloud'
import type { HomeId } from '../content/home'
import { PlaceTag } from './PlanList'
import type { Plan } from './ProContent'

// Разбор по фото. Фото уменьшается на телефоне (заодно пропадают сведения о месте съёмки),
// уходит на наш сервер и в модель Yandex AI Studio только на время разбора. Нигде не сохраняется.

const MAX_SIDE = 1024
const MAX_CHARS = 280_000

async function shrink(file: File): Promise<string> {
  const bmp = await createImageBitmap(file, { imageOrientation: 'from-image' }).catch(() => createImageBitmap(file))
  let side = MAX_SIDE
  for (;;) {
    const k = Math.min(1, side / Math.max(bmp.width, bmp.height))
    const c = document.createElement('canvas')
    c.width = Math.round(bmp.width * k); c.height = Math.round(bmp.height * k)
    c.getContext('2d')!.drawImage(bmp, 0, 0, c.width, c.height)
    for (const q of [0.8, 0.65, 0.5]) {
      const url = c.toDataURL('image/jpeg', q)
      if (url.length <= MAX_CHARS) { bmp.close(); return url }
    }
    side = Math.round(side * 0.75)
    if (side < 320) { bmp.close(); throw new Error('too big') }
  }
}

const ERR: Record<string, string> = {
  photo_trial: 'Бесплатный разбор уже был. В Pro — до 6 разборов в день.',
  photo_day: 'На сегодня разборы закончились. Завтра можно снова.',
  photo_month: 'В этом месяце разборы закончились. Новые появятся 1-го числа.',
  photo_off: 'Разбор по фото скоро заработает.',
  image: 'Это фото не подошло. Попробуйте другое.',
}

interface Props { session: string | null; home: HomeId | null; onRun: (plan: Plan) => void; onLogin: () => void }

export function PhotoTidy({ session, home, onRun, onLogin }: Props) {
  const input = useRef<HTMLInputElement>(null)
  const [busy, setBusy] = useState(false)
  const [msg, setMsg] = useState('')
  const [res, setRes] = useState<{ tasks: PhotoTask[]; note: string; whole?: number; left: number; pro: boolean } | null>(null)

  const pick = async (file: File | undefined) => {
    if (!file || !session) return
    setBusy(true); setMsg(''); setRes(null)
    try {
      const image = await shrink(file).catch(() => { throw new CloudError(400, 'image') })
      setRes(await photoTidy(session, image))
    } catch (e) {
      setMsg(e instanceof CloudError && ERR[e.code] ? ERR[e.code]! : 'Не получилось разобрать фото. Проверьте связь и попробуйте ещё раз чуть позже.')
    } finally {
      setBusy(false)
      if (input.current) input.current.value = ''
    }
  }

  if (!session) return (
    <section className="card stack">
      <p className="muted">Чтобы попробовать, войдите в аккаунт: так мы считаем бесплатный разбор.</p>
      <button className="primary" onClick={onLogin}>Войти</button>
    </section>
  )

  const total = res?.tasks.reduce((n, t) => n + t.min, 0) ?? 0
  return (
    <section className="card stack">
      <input ref={input} type="file" accept="image/*" hidden onChange={e => void pick(e.target.files?.[0])} />
      {res && res.tasks.length > 0 && <>
        {res.note && <p>{res.note}</p>}
        <ol className="stack photo-tasks">
          {res.tasks.map((t, i) => <li key={i}>
            <span className="tags"><PlaceTag zone={t.zone ?? 'any'} home={home} /></span>
            <span>{t.text}</span> <small className="muted">· {t.min} мин</small>
          </li>)}
        </ol>
        {res.whole && res.whole > total && <small className="muted">На всё это место уйдёт примерно {res.whole} мин. Здесь первые {total} — к остальному можно вернуться в другой раз.</small>}
        <button className="primary" onClick={() => onRun({ id: 'photo', title: 'Разбор по фото', about: res.note, steps: res.tasks.map(t => ({ text: t.text, min: t.min, zone: t.zone ?? 'any' })) })}>
          Начать с таймером · {total} мин
        </button>
      </>}
      {res && res.tasks.length === 0 && <p>{res.note || 'Не получилось разглядеть место. Сфотографируйте угол комнаты целиком, при свете.'}</p>}
      {!res && !busy && <p className="muted">Сфотографируйте угол, стол или полку, где непонятно, с чего начать. Приложение предложит несколько маленьких дел.</p>}
      {busy && <p role="status">Смотрим на фото… Обычно это занимает 10–20 секунд.</p>}
      {msg && <p role="status">{msg}</p>}
      <button className={res?.tasks.length ? '' : 'primary'} disabled={busy} onClick={() => input.current?.click()}>
        {res ? 'Другое фото' : 'Сфотографировать или выбрать фото'}
      </button>
      {res && <small className="muted">{res.pro ? `Осталось разборов сегодня: ${res.left}` : res.left > 0 ? 'Бесплатный разбор не потрачен: попробуйте другое фото.' : 'Это был бесплатный разбор. В Pro — до 6 в день.'}</small>}
      <small className="muted">Фото уменьшается на телефоне, сведения о месте съёмки из него удаляются. Оно уходит на наш сервер в России и в нейросеть Yandex AI Studio только для разбора и нигде не сохраняется.</small>
    </section>
  )
}
