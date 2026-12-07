import { createRoot } from 'react-dom/client'
import { App } from './App'
import '@fontsource-variable/nunito/wght.css'
import '@fontsource-variable/onest/wght.css'
import './style.css'
import { keepFresh } from './update'

createRoot(document.getElementById('root')!).render(<App />)
keepFresh()
