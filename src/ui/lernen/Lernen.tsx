// Inhalt: Bereich „Lernen“: Übersicht oder Schritt aus der Adresse, ab 900 px Kapitelschritte neben dem Inhalt.
// Einstieg: default export Lernen.
// Regeln: Reihenfolge und „das Nächste“ kommen aus lib/learningPath.ts; Schrittwechsel ersetzen den Verlaufseintrag.

import { useEffect, useMemo, useRef, useState } from 'react'
import type { Step } from '../../lib/learningPath'
import { lokal } from '../../lib/lokal'
import { visitLesson } from '../../lib/progress'
import Icon from '../bausteine/Icon'
import { AB_BREIT, useMedia } from '../shell/useMedia'
import type { PaketBereichProps } from '../shell/types'
import Abschluss from './Abschluss'
import Lektion from './Lektion'
import { bauePfad, detailVon, kapitelName, naechsterOffene, schrittAus } from './pfad'
import Schrittliste from './Schrittliste'
import Uebersicht from './Uebersicht'
import Uebung from './Uebung'
import './lernen.css'

export default function Lernen({ app, bundle, route, gehe, schliesse }: PaketBereichProps) {
  const { progress: p, update } = app
  const breit = useMedia(AB_BREIT)
  const weit = useMedia('(min-width: 1280px)')
  const pfad = useMemo(() => bauePfad(bundle, p), [bundle, p])
  const schritt = schrittAus(pfad, route.detail)
  // undefined: noch nichts angefasst, dann ist das Kapitel des nächsten Schritts offen.
  const [gewaehlt, setGewaehlt] = useState<string | null>()
  const ungueltig = Boolean(route.detail) && !schritt
  const ersatz = ungueltig ? naechsterOffene(pfad, p) : null
  const ersatzDetail = ersatz ? detailVon(ersatz) : undefined

  useEffect(() => {
    if (ungueltig) gehe({ bereich: 'lernen', detail: ersatzDetail }, true)
  }, [ungueltig, ersatzDetail, gehe])

  // Einmal je geöffneter Lektion; die Ref übersteht auch den doppelten Effekt im StrictMode.
  const lektionId = schritt?.kind === 'lesson' ? schritt.id : null
  const gebucht = useRef<string | null>(null)
  useEffect(() => {
    if (gebucht.current === lektionId) return
    gebucht.current = lektionId
    if (!lektionId) return
    const now = new Date()
    update((x) => visitLesson(x, lektionId, now))
  }, [lektionId, update])

  // Nur wer aus der Übersicht kam, kehrt über den Verlauf dorthin zurück; aus „Heute“ führte er sonst nach „Heute“.
  const ausUebersicht = useRef(false)
  const oeffne = (s: Step) => {
    if (!route.detail) ausUebersicht.current = true
    setGewaehlt(s.chapter_id)
    gehe({ bereich: 'lernen', detail: detailVon(s) }, Boolean(route.detail))
  }

  const uebersicht = () => (
    <Uebersicht curriculum={bundle.curriculum} pfad={pfad} p={p} oeffne={oeffne} klappe={setGewaehlt}
      offen={gewaehlt === undefined ? naechsterOffene(pfad, p)?.chapter_id ?? null : gewaehlt} />
  )

  if (!schritt) return uebersicht()

  const kapitel = bundle.curriculum.find((c) => c.id === schritt.chapter_id)!
  const imKapitel = pfad.filter((s) => s.chapter_id === kapitel.id)
  const nummer = imKapitel.findIndex((s) => detailVon(s) === detailVon(schritt)) + 1
  const ab = { schritt, pfad, p, oeffne }
  const zurUebersicht = () => {
    setGewaehlt(kapitel.id)
    if (ausUebersicht.current) schliesse('lernen')
    else gehe({ bereich: 'lernen' }, true)
  }
  const zurueck = (text: string) => (
    <button type="button" className="ct-lernen-link ct-lernen-hoch" onClick={zurUebersicht}>
      <Icon name="links" size={18} />{text}
    </button>
  )

  const inhalt = (
    <div className="ct-lernen-schritt" key={detailVon(schritt)}>
      <div className="ct-lernen-kopf">
        <div className="ct-m">{kapitelName(kapitel)}: {kapitel.title} · Schritt {nummer} von {imKapitel.length}</div>
        <h2>{schritt.title}</h2>
      </div>
      {schritt.kind === 'lesson' && <Lektion {...ab} update={update} prompts={bundle.prompts} lektion={kapitel.lessons.find((l) => l.id === schritt.id)!} />}
      {schritt.kind === 'exercise' && (
        <Uebung {...ab} mitZeit={() => gehe({ bereich: 'interview', detail: `zeit:${schritt.id}` })} update={update} prompts={bundle.prompts} kapitel={kapitelName(kapitel)} uebung={bundle.exercises.find((e) => e.id === schritt.id)!} />
      )}
      {schritt.kind === 'summary' && <Abschluss {...ab} kapitel={kapitel} curriculum={bundle.curriculum} />}
    </div>
  )

  if (!breit) return <>{zurueck('Übersicht')}{inhalt}</>
  // Am Mac braucht der Editor die Breite; die Schrittliste kommt erst dazu, wenn beides passt.
  if (lokal && schritt.kind === 'exercise' && !weit) return <>{zurueck('Alle Kapitel')}{inhalt}</>

  return (
    <div className="ct-neben ct-lernen-neben">
      <div>
        <nav className="ct-lernen-liste" aria-label="Kapitelschritte">
          {zurueck('Alle Kapitel')}
          <section className="ct-karte">
            <h2>{kapitelName(kapitel)}: {kapitel.title}</h2>
            <Schrittliste schritte={imKapitel} p={p} aktuell={schritt} oeffne={oeffne} />
          </section>
        </nav>
      </div>
      <div className="ct-platz">{inhalt}</div>
    </div>
  )
}
