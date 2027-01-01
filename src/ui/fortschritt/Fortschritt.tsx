// Inhalt: Bereich „Fortschritt“ (Vorlage: ui_progress.py): Gesamtstand, nächster Schritt, Kapitel, Skill-Matrix,
// Konzept-Checkliste, Nachschlagen.

import type { Step } from '../../lib/learningPath'
import { profilFuer } from '../../lib/einheit'
import { bauePfad, detailVon } from '../lernen/pfad'
import type { PaketBereichProps } from '../shell/types'
import Kapitel from './Kapitel'
import Konzepte from './Konzepte'
import Matrix from './Matrix'
import Nachschlagen from './Nachschlagen'
import Stand from './Stand'
import './fortschritt.css'

export default function Fortschritt({ app, bundle, gehe }: PaketBereichProps) {
  const p = app.progress
  const pfad = bauePfad(bundle, p)
  const profil = profilFuer(bundle.profiles, p.settings.profile_id)
  const oeffne = (s: Step) => gehe({ bereich: 'lernen', detail: detailVon(s) })
  return (
    <>
      <Stand curriculum={bundle.curriculum} pfad={pfad} p={p} schwerpunkt={profil?.label} oeffne={oeffne} />
      <Kapitel curriculum={bundle.curriculum} pfad={pfad} p={p} oeffne={oeffne} />
      {profil && <Matrix bundle={bundle} profil={profil} p={p} />}
      <Konzepte app={app} konzepte={bundle.concepts} />
      <Nachschlagen bundle={bundle} />
    </>
  )
}
