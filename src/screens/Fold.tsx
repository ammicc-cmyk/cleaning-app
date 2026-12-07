import type { ReactNode } from 'react'
import qrcode from 'qrcode-generator'

/** Свёртка раздела: заголовок со стрелкой, содержимое открывается по нажатию. */
export function Fold({ id, title, hint, open, onToggle, children }: {
  id?: string; title: string; hint?: ReactNode; open?: boolean; onToggle?: (open: boolean) => void; children: ReactNode
}) {
  return (
    <details id={id} className="fold" open={open} onToggle={onToggle && (e => onToggle(e.currentTarget.open))}>
      <summary><span>{title}</span>{hint !== undefined && <small>{hint}</small>}</summary>
      <div className="fold-body">{children}</div>
    </details>
  )
}

/** QR-код ссылки. Рисуется прямо на странице, без сторонних сервисов. */
export function QrCode({ text }: { text: string }) {
  const qr = qrcode(0, 'M')
  qr.addData(text)
  qr.make()
  const n = qr.getModuleCount()
  let d = ''
  for (let r = 0; r < n; r++) for (let c = 0; c < n; c++) if (qr.isDark(r, c)) d += `M${c + 4} ${r + 4}h1v1h-1z`
  return (
    <svg className="qr" viewBox={`0 0 ${n + 8} ${n + 8}`} role="img" aria-label="QR-код со ссылкой" shapeRendering="crispEdges">
      <rect width={n + 8} height={n + 8} fill="#fff" />
      <path d={d} fill="#000" />
    </svg>
  )
}
