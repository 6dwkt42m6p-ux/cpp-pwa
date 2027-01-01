// Inhalt: Kurzvergleich C → C++ und Spickzettel aus allen Lektionen mit Vergleich.
// Regeln: eingeklappt; der Inhalt entsteht erst beim Aufklappen (Codefarben für die ganze Liste sind teuer).

import { useState, type ReactNode } from 'react'
import type { Bundle, Chapter, Lesson } from '../../lib/types'
import Code from '../bausteine/Code'
import Karte from '../bausteine/Karte'
import { kapitelName } from '../lernen/pfad'
import { Kurz } from '../lernen/teile'

function Klappe({ titel, children }: { titel: string; children: () => ReactNode }) {
  const [auf, setAuf] = useState(false)
  return (
    <div className="ct-klappe">
      <button type="button" aria-expanded={auf} onClick={() => setAuf(!auf)}>
        <span aria-hidden="true">{auf ? '▾' : '▸'}</span>
        <span>{titel}</span>
      </button>
      {auf && children()}
    </div>
  )
}

function Eintrag({ kapitel, lektion }: { kapitel: Chapter; lektion: Lesson }) {
  const { c_vs_cpp: cvc, python, automotive_analogy: analogie } = lektion
  return (
    <div className="ct-spick">
      <h3>{kapitelName(kapitel)}: {lektion.title}</h3>
      <Code code={cvc!.c_code} sprache="c" />
      <Code code={cvc!.cpp_code} sprache="cpp" />
      {python?.code && <Code code={python.code} sprache="python" />}
      {python?.note && <p className="ct-m"><strong>Python:</strong> <Kurz text={python.note} /></p>}
      {cvc!.cpp_modern && (
        <>
          <p className="ct-m">Modernste Variante (C++17):</p>
          <Code code={cvc!.cpp_modern} sprache="cpp" />
        </>
      )}
      {analogie && <p className="ct-m">Automotive: <Kurz text={analogie} /></p>}
    </div>
  )
}

export default function Nachschlagen({ bundle }: { bundle: Bundle }) {
  const { curriculum, comparisons: vergleiche = [] } = bundle
  const eintraege = curriculum.flatMap(k => k.lessons.filter(l => l.c_vs_cpp).map(l => ({ k, l })))
  return (
    <Karte titel="Nachschlagen">
      {vergleiche.length > 0 && (
        <Klappe titel="Kurzvergleich C → C++">
          {() => (
            <ul className="ct-liste ct-vergleiche">
              {vergleiche.map(([c, cpp]) => (
                <li key={c}><code>{c}</code><span aria-label="wird zu">→</span><code>{cpp}</code></li>
              ))}
            </ul>
          )}
        </Klappe>
      )}
      {eintraege.length > 0 && (
        <Klappe titel="Spickzettel aus allen Lektionen">
          {() => eintraege.map(({ k, l }) => <Eintrag key={l.id} kapitel={k} lektion={l} />)}
        </Klappe>
      )}
    </Karte>
  )
}
