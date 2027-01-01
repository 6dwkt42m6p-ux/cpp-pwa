// Inhalt: Bereich „Interview“: Übersicht oder Ansicht aus der Adresse (frage, simulation, fall:<id>, zeit:<id>, am Mac star).
// Einstieg: default export Interview.
// Regeln: Unbekannte Adressen führen zur Übersicht. STAR-Inhalte bleiben in ui/mac/Star.tsx und kommen nie hierher.

import { Suspense, useEffect, useRef, useState } from 'react'
import { lokal } from '../../lib/lokal'
import { profilFuer } from '../../lib/einheit'
import Icon from '../bausteine/Icon'
import Karte from '../bausteine/Karte'
import Knopf from '../bausteine/Knopf'
import { kapitelName } from '../lernen/pfad'
import { MacStar } from '../mac/lazy'
import type { PaketBereichProps } from '../shell/types'
import Designfall from './Designfall'
import Fragen from './Fragen'
import Simulation from './Simulation'
import Uebersicht from './Uebersicht'
import Zeitlimit from './Zeitlimit'
import './interview.css'

export default function Interview({ app, bundle, route, gehe, schliesse }: PaketBereichProps) {
  const { progress: p, update } = app
  const { detail } = route
  const [alleFaelle, setAlleFaelle] = useState(false)
  const [art = '', id = ''] = (detail ?? '').split(':')
  const profil = profilFuer(bundle.profiles, p.settings.profile_id)
  const fall = art === 'fall' ? bundle.cases.find((c) => c.id === id) : undefined
  const uebung = art === 'zeit' ? bundle.exercises.find((e) => e.id === id && e.time_limit_min) : undefined
  const kapitel = uebung && bundle.curriculum.find((c) => c.id === uebung.chapter_id)
  const gueltig = art === 'frage' || art === 'simulation' || (art === 'star' && lokal !== null) || Boolean(fall ?? uebung)
  const ungueltig = Boolean(detail) && !gueltig

  useEffect(() => { if (ungueltig) gehe({ bereich: 'interview' }, true) }, [ungueltig, gehe])

  // Nur wer aus der Übersicht kam, kehrt über den Verlauf dorthin zurück (wie in Lernen.tsx).
  const ausUebersicht = useRef(false)
  const oeffne = (ziel: string) => {
    ausUebersicht.current = true
    gehe({ bereich: 'interview', detail: ziel })
  }
  const zumProfil = () => gehe({ bereich: 'profil' })

  if (!profil) return <Karte><p>Im geladenen Inhaltspaket fehlen die Profile. Lade die Inhalte im Profil neu.</p></Karte>
  if (!gueltig) {
    return <Uebersicht bundle={bundle} profil={profil} p={p} alle={alleFaelle} zeigeAlle={setAlleFaelle} oeffne={oeffne} zumProfil={zumProfil} />
  }

  const zurUebersicht = () => {
    if (ausUebersicht.current) schliesse('interview')
    else gehe({ bereich: 'interview' }, true)
  }

  const kopf = (titel: string, unter: string) => (
    <div className="ct-interview-kopf">
      <div className="ct-m">{unter}</div>
      <h2>{titel}</h2>
    </div>
  )
  const { prompts } = bundle
  const ohnePrompts = (
    <Karte>
      <p>Dafür fehlen Texte im geladenen Inhaltspaket. Lade die Inhalte im Profil neu.</p>
      <Knopf onClick={zumProfil}>Zum Profil</Knopf>
    </Karte>
  )

  return (
    <div className="ct-interview" key={detail}>
      <button type="button" className="ct-lernen-link ct-lernen-hoch" onClick={zurUebersicht}><Icon name="links" size={18} />Übersicht</button>
      {art === 'frage' && <>{kopf('Fragen', profil.label)}{prompts ? <Fragen prompts={prompts} profil={profil} /> : ohnePrompts}</>}
      {art === 'simulation' && <>{kopf('Simulation', profil.label)}{prompts ? <Simulation prompts={prompts} profil={profil} /> : ohnePrompts}</>}
      {fall && <>{kopf(fall.title, 'Designfall')}<Designfall fall={fall} profil={profil} prompts={prompts} /></>}
      {uebung && (
        <>
          {kopf(uebung.title, ['Mit Zeitlimit', kapitel && `${kapitelName(kapitel)}: ${kapitel.title}`].filter(Boolean).join(' · '))}
          <Zeitlimit uebung={uebung} minuten={uebung.time_limit_min!} p={p} update={update} />
        </>
      )}
      {art === 'star' && (
        <>
          {kopf('STAR-Geschichten', 'Nur auf diesem Mac')}
          <Suspense fallback={<Karte><p role="status">Wird geladen …</p></Karte>}><MacStar /></Suspense>
        </>
      )}
    </div>
  )
}
