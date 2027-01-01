// Inhalt: Der heutige lokale Tag; wechselt auch bei offener App (Rückkehr zur App, Mitternacht).

import { useEffect, useState } from 'react'
import { tagVon } from '../../lib/einheit'

export function useHeute(): string {
  const [tag, setTag] = useState(() => tagVon(new Date()))

  useEffect(() => {
    let uhr: ReturnType<typeof setTimeout>
    const pruefe = () => setTag(tagVon(new Date()))
    const stelle = () => {
      const jetzt = new Date()
      const mitternacht = new Date(jetzt.getFullYear(), jetzt.getMonth(), jetzt.getDate() + 1)
      uhr = setTimeout(() => { pruefe(); stelle() }, mitternacht.getTime() - jetzt.getTime() + 1000)
    }
    stelle()
    // iOS hält Zeitgeber im Hintergrund an.
    document.addEventListener('visibilitychange', pruefe)
    window.addEventListener('focus', pruefe)
    return () => {
      clearTimeout(uhr)
      document.removeEventListener('visibilitychange', pruefe)
      window.removeEventListener('focus', pruefe)
    }
  }, [])

  return tag
}
