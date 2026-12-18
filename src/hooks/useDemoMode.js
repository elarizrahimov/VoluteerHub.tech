import { useEffect, useState } from 'react'
import { isDemoMode } from '../services/supabaseService.js'

export function useDemoMode() {
  const [demoMode, setDemoMode] = useState(isDemoMode)
  useEffect(() => {
    const update = (event) => setDemoMode(Boolean(event.detail))
    window.addEventListener('vh-demo-mode', update)
    return () => window.removeEventListener('vh-demo-mode', update)
  }, [])
  return demoMode
}
