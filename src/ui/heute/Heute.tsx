// Inhalt: Bereich „Heute“: die Tageseinheit aus Karten, Lektion und Übung (Vorlage: ui_today.py).
// Regeln: nie beim Rendern speichern; Bauen, Halten und Buchen liegen in lib/einheit.ts.

import { Suspense, useEffect, type ReactNode } from 'react'
import Icon from '../bausteine/Icon'
import Karte from '../bausteine/Karte'
import Knopf from '../bausteine/Knopf'
import Markdown from '../bausteine/Markdown'
import { bucheFertige, halteEinheit, kartentext, offeneKarten, planeEinheit } from '../../lib/einheit'
import { lokal } from '../../lib/lokal'
import { setOpenUnit } from '../../lib/progress'
import type { PaketBereichProps } from '../shell/types'
import { MacVorgemerkt } from '../mac/lazy'
import KartenKarte from './KartenKarte'
import { GRUND, THEMA } from './texte'
import { useHeute } from './useHeute'
import './heute.css'

/** Zeitstempel für die reine Vorschau; gespeichert wird immer mit der echten Zeit. */
const VORSCHAU = new Date(0)

type Stand = 'offen' | 'erledigt' | 'vorgemerkt'
const STAND_TEXT: Record<Stand, string | null> = { offen: null, erledigt: 'erledigt', vorgemerkt: 'Für den Mac vorgemerkt' }

function Teil({ titel, stand, name, zusatz, erledigtText, children }: {
  titel: string; stand: Stand; name: string; zusatz?: string; erledigtText?: string; children: ReactNode
}) {
  const text = stand === 'erledigt' && erledigtText ? erledigtText : STAND_TEXT[stand]
  return (
    <Karte titel={titel}>
      <div className="ct-teil">
        <span className={`ct-status ct-status-${stand}`} aria-hidden="true">{stand !== 'offen' && <Icon name="haken" size={16} />}</span>
        <div>
          <p className="ct-teil-name">{name}</p>
          {zusatz && <p className="ct-m">{zusatz}</p>}
          {text && <p className={`ct-teil-stand ct-teil-stand-${stand}`}>{text}</p>}
        </div>
      </div>
      {children}
    </Karte>
  )
}

export default function Heute({ app, bundle, gehe }: PaketBereichProps) {
  const today = useHeute()
  const { progress, update } = app

  useEffect(() => {
    if (halteEinheit(progress, bundle, today, VORSCHAU) === progress) return
    const now = new Date()
    update(p => halteEinheit(p, bundle, today, now))
  }, [progress, bundle, today, update])

  const gebucht = bucheFertige(progress, VORSCHAU)
  const { unit } = planeEinheit(gebucht, bundle, today)
  const einstufen = !progress.placement && bundle.placement.length > 0 && (
    <Karte>
      <p className="ct-m">Noch nicht eingestuft. Der Test überspringt im Plan, was du schon kannst.</p>
      <Knopf zweit onClick={() => gehe({ bereich: 'profil' })}>Zum Einstufungstest</Knopf>
    </Karte>
  )

  const vorgemerkt = lokal && (
    <Suspense fallback={null}>
      <MacVorgemerkt bundle={bundle} progress={progress} onWahl={id => gehe({ bereich: 'lernen', detail: `exercise:${id}` })} />
    </Suspense>
  )

  if (!unit || unit.empty) {
    return (
      <>
        <Karte><p>Heute steht nichts an: keine fälligen Karten, Lektionen oder Übungen.</p></Karte>
        {vorgemerkt}
        {einstufen}
      </>
    )
  }

  const fertig = Boolean(gebucht.units[unit.unit_id])
  const { lesson, exercise } = unit
  const kapitel = lesson && bundle.curriculum.find(k => k.id === lesson.chapter_id)
  const lektionFertig = Boolean(lesson && progress.lessons[lesson.id]?.completed)
  const eintrag = exercise ? progress.exercises[exercise.id] : undefined
  const uebung: Stand = eintrag?.passed ? 'erledigt' : eintrag?.marked ? 'vorgemerkt' : 'offen'
  // Nur der nächste offene Teil bekommt den Hauptknopf.
  const dran = fertig || offeneKarten(unit.cards, progress.cards, today).length ? null
    : lesson && !lektionFertig ? 'lesson' : exercise && uebung === 'offen' ? 'exercise' : null
  const grund = unit.lesson_reason && GRUND[unit.lesson_reason as keyof typeof GRUND]

  return (
    <>
      {fertig && (
        <section className="ct-karte ct-fertig" role="status">
          <span className="ct-status ct-status-erledigt" aria-hidden="true"><Icon name="haken" size={16} /></span>
          <h2>Einheit abgeschlossen.</h2>
          {uebung === 'vorgemerkt' && <p className="ct-m">{lokal ? 'Die vorgemerkte Übung steht noch offen.' : 'Die vorgemerkte Übung wartet am Mac.'}</p>}
          <Knopf onClick={() => update(p => setOpenUnit(p, null))}>Nächste Einheit</Knopf>
        </section>
      )}
      <KartenKarte app={app} cards={unit.cards} today={today} />
      {lesson ? (
        <Teil titel="Lektion" stand={lektionFertig ? 'erledigt' : 'offen'} name={lesson.title}
          zusatz={[kapitel && `${kapitel.label ?? `K${kapitel.chapter}`}: ${kapitel.title}`, THEMA[lesson.topic], grund].filter(Boolean).join(' · ')}>
          <Knopf zweit={dran !== 'lesson'} onClick={() => gehe({ bereich: 'lernen', detail: `lesson:${lesson.id}` })}>Zur Lektion</Knopf>
        </Teil>
      ) : <Karte titel="Lektion"><p className="ct-m">Keine offene Lektion.</p></Karte>}
      {exercise ? (
        <Teil titel="Übung" stand={uebung} name={exercise.title} erledigtText="bestanden">
          {exercise.learning_goal && <div className="ct-m"><Markdown text={kartentext(exercise.learning_goal)} /></div>}
          <Knopf zweit={dran !== 'exercise'} onClick={() => gehe({ bereich: 'lernen', detail: `exercise:${exercise.id}` })}>Zur Übung</Knopf>
        </Teil>
      ) : <Karte titel="Übung"><p className="ct-m">Keine offene Übung.</p></Karte>}
      {!fertig && <p className="ct-m ct-fuss">Die Einheit schließt sich selbst ab, sobald alle Teile erledigt sind.</p>}
      {vorgemerkt}
      {einstufen}
    </>
  )
}
