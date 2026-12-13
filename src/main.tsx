import { StrictMode } from 'react'
import { createRoot } from 'react-dom/client'
import './index.css'
import App from './App.tsx'
import { startPersistence } from '@state'
import { createDeviceStorage } from '@storage'

// Put back the last visit's track before the first paint, then autosave as the user edits (PREF-2).
void startPersistence(createDeviceStorage()).finally(() =>
  createRoot(document.getElementById('root')!).render(
    <StrictMode>
      <App />
    </StrictMode>,
  ),
)
