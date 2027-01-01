// Inhalt: Kleine Bausteine des Bereichs „Lernen“: Lerntext mit Tabellen, Kurztext, Standzeichen, Fußleiste.

import type { ReactNode } from 'react'
import type { Step } from '../../lib/learningPath'
import Icon from '../bausteine/Icon'
import Knopf from '../bausteine/Knopf'
import Markdown from '../bausteine/Markdown'
import { teileTabellen, type Stand } from './pfad'

/** Aus Markdown nur `Code` und **fett**: `__global__` oder `int*` bleiben wörtlich (wie ui_theme.inline). */
export function Kurz({ text }: { text: string }) {
  return text.split(/`([^`]+)`/).map((teil, i) => i % 2
    ? <code key={i}>{teil}</code>
    : teil.split(/\*\*(.+?)\*\*/).map((t, j) => j % 2 ? <strong key={`${i}.${j}`}>{t}</strong> : t))
}

export function Lerntext({ text }: { text: string }) {
  return teileTabellen(text).map((teil, i) => teil.art === 'text'
    ? <Markdown key={i} text={teil.text} />
    : (
      <div key={i} className="ct-tabelle" tabIndex={0}>
        <table>
          <thead><tr>{teil.kopf.map((z, j) => <th key={j}><Kurz text={z} /></th>)}</tr></thead>
          <tbody>{teil.zeilen.map((zeile, j) => <tr key={j}>{zeile.map((z, k) => <td key={k}><Kurz text={z} /></td>)}</tr>)}</tbody>
        </table>
      </div>
    ))
}

const ZEICHEN: Record<Stand, string> = { fertig: '✓', vorgemerkt: 'M', angefangen: '◐', eingestuft: '–', offen: '' }

export function Standzeichen({ stand }: { stand: Stand }) {
  return <span className={`ct-stand ct-stand-${stand}`} aria-hidden="true">{ZEICHEN[stand]}</span>
}

/** Nebenaktionen, darunter die haftende Leiste mit Zurück und Hauptknopf. */
export function Fuss({ zurueck, oeffne, mehr, children }:
  { zurueck: Step | null; oeffne: (s: Step) => void; mehr?: ReactNode; children?: ReactNode }) {
  return (
    <>
      {mehr && <div className="ct-lernen-mehr">{mehr}</div>}
      <div className="ct-lernen-fuss">
        {zurueck && (
          <button type="button" className="ct-lernen-zurueck" aria-label="Vorheriger Schritt" onClick={() => oeffne(zurueck)}>
            <Icon name="links" />
          </button>
        )}
        {children}
      </div>
    </>
  )
}

export function Weiter({ text = 'Weiter', onClick }: { text?: string; onClick: () => void }) {
  return <Knopf className="ct-lernen-haupt" onClick={onClick}>{text}</Knopf>
}
