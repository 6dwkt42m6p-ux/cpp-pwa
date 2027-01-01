// Inhalt: Codefeld mit Farben für C, C++ und Python; scrollt in sich, Kopierknopf.
// Regeln: nur highlight.js core; dessen Ausgabe ist escaped, deshalb als HTML einsetzbar. Farben in ui.css.

import { useState } from 'react'
import hljs from 'highlight.js/lib/core'
import cpp from 'highlight.js/lib/languages/cpp'
import python from 'highlight.js/lib/languages/python'

hljs.registerLanguage('cpp', cpp)
hljs.registerLanguage('python', python)

export type Sprache = 'c' | 'cpp' | 'python'

const NAME: Record<Sprache, string> = { c: 'C', cpp: 'C++', python: 'Python' }

export default function Code({ code, sprache }: { code: string; sprache?: Sprache }) {
  const [stand, setStand] = useState<{ code: string; text: string }>()
  const text = stand?.code === code ? stand.text : 'Kopieren'

  async function kopiere() {
    try {
      await navigator.clipboard.writeText(code)
      setStand({ code, text: 'Kopiert' })
    } catch {
      setStand({ code, text: 'Kopieren nicht möglich' })
    }
  }

  // C läuft über die C++-Grammatik; die eigene C-Grammatik lohnt das Gewicht nicht.
  const html = sprache && hljs.highlight(code, { language: sprache === 'python' ? 'python' : 'cpp' }).value

  return (
    <div className="ct-code">
      <div className="ct-code-kopf">
        <span className={sprache ? `ct-lang-${sprache}` : undefined}>{sprache ? NAME[sprache] : 'Text'}</span>
        <button type="button" onClick={kopiere} aria-live="polite">{text}</button>
      </div>
      <pre tabIndex={0}>
        {html === undefined ? <code>{code}</code> : <code dangerouslySetInnerHTML={{ __html: html }} />}
      </pre>
    </div>
  )
}
