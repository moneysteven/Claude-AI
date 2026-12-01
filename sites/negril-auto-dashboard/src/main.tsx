import { StrictMode } from 'react'
import { createRoot } from 'react-dom/client'
import './styles.css'
import App from './App'
import { startSpotlight } from './lib/spotlight'

startSpotlight()

createRoot(document.getElementById('root')!).render(<StrictMode><App /></StrictMode>)
