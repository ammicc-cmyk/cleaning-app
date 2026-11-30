import type { ItemId } from '../domain/points'
import resting from '../assets/minutka/minutka-rest.svg'

// Комната Минутки: стена, пол и предметы, которые появляются по мере накопления баллов.
// Цвета из палитры приложения; в тёмной теме стена и пол берутся из переменных CSS.
export function MinutkaRoom({ have }: { have: Set<ItemId> }) {
  const on = (id: ItemId) => have.has(id)
  return (
    <svg className="room" viewBox="0 0 320 200" role="img" aria-label={`Комната Минутки: предметов ${have.size} из 10`}>
      <rect className="room-wall" x="0" y="0" width="320" height="150" />
      <rect className="room-floor" x="0" y="150" width="320" height="50" />
      {on('window') && <g>
        <rect x="118" y="22" width="84" height="60" rx="4" fill="#cfe5f0" stroke="#3d6b5a" strokeWidth="3" />
        <path d="M160 22v60M118 52h84" stroke="#3d6b5a" strokeWidth="2.5" />
        <path d="M112 18h96" stroke="#5f9a82" strokeWidth="4" strokeLinecap="round" />
        <path d="M114 20q8 34 0 68h12q-4-34 0-68zM206 20q-8 34 0 68h-12q4-34 0-68z" fill="#f0b48a" />
      </g>}
      {on('garland') && <g>
        <path d="M20 14q70 26 140 0q70 26 140 0" fill="none" stroke="#5d6b64" strokeWidth="1.5" />
        {[40, 75, 110, 145, 180, 215, 250, 285].map((x, i) => <circle key={x} cx={x} cy={i % 2 ? 22 : 19} r="4" fill={['#f0b48a', '#8cc0a9', '#e39aa8', '#d2b071'][i % 4]} />)}
      </g>}
      {on('picture') && <g>
        <rect x="30" y="34" width="56" height="40" rx="3" fill="#fff" stroke="#8a4b22" strokeWidth="3" />
        <path d="M36 68l14-16 10 10 8-7 12 13z" fill="#8cc0a9" />
        <circle cx="72" cy="46" r="5" fill="#f0b48a" />
      </g>}
      {on('clock') && <g>
        <circle cx="262" cy="46" r="18" fill="#f4f3ec" stroke="#3d6b5a" strokeWidth="3" />
        <path d="M262 46V34A12 12 0 0 1 274 46z" fill="#f0b48a" />
        <path d="M262 46V35M262 46h8" stroke="#26332d" strokeWidth="2" strokeLinecap="round" />
      </g>}
      {on('shelf') && <g>
        <path d="M228 96h70" stroke="#8a4b22" strokeWidth="4" strokeLinecap="round" />
        <rect x="234" y="74" width="8" height="22" fill="#7fb3d5" /><rect x="243" y="78" width="7" height="18" fill="#e39aa8" />
        <rect x="251" y="72" width="9" height="24" fill="#d2b071" /><rect x="262" y="80" width="7" height="16" transform="rotate(12 265 88)" fill="#8cc0a9" />
        <circle cx="286" cy="90" r="6" fill="#5f9a82" />
      </g>}
      {on('lamp') && <g>
        <path d="M44 186V118" stroke="#26332d" strokeWidth="3" />
        <path d="M30 118h28l-6-20H36z" fill="#f0b48a" />
        <ellipse cx="44" cy="187" rx="12" ry="3" fill="#26332d" />
      </g>}
      {on('chair') && <g>
        <rect x="222" y="128" width="64" height="40" rx="12" fill="#b49fd8" />
        <rect x="214" y="140" width="16" height="34" rx="7" fill="#9d86c9" /><rect x="278" y="140" width="16" height="34" rx="7" fill="#9d86c9" />
        <rect x="228" y="150" width="52" height="16" rx="6" fill="#c7b6e6" />
      </g>}
      {on('cat') && <g>
        <ellipse cx="254" cy="146" rx="18" ry="10" fill="#5d6b64" />
        <circle cx="270" cy="138" r="8" fill="#5d6b64" />
        <path d="M265 132l1-7 4 5zM273 131l3-6 2 7z" fill="#5d6b64" />
        <path d="M236 148q-10-2-8-12" fill="none" stroke="#5d6b64" strokeWidth="4" strokeLinecap="round" />
      </g>}
      {on('rug') && <ellipse cx="160" cy="178" rx="70" ry="12" fill="#e39aa8" opacity=".8" />}
      {on('plant') && <g>
        <path d="M84 170h24l-4 18H88z" fill="#8a4b22" />
        <path d="M96 170q-14-14-6-28q6 12 6 28q0-20 12-28q4 16-12 28" fill="#5f9a82" />
      </g>}
      <image href={resting} x="110" y="76" width="100" height="100" />
    </svg>
  )
}
