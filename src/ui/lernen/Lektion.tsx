// Inhalt: Lektion mit den Abschnitten Erklärung, Vergleich und Beispiel (nur vorhandene) samt Fußleiste.
// Regeln: wie CppLearning/ui_learn.py; am iPhone läuft kein Code, die Ausgabe kommt aus dem Paket. Am Mac änderbar (ui/mac).

import { Suspense, useState } from 'react'
import { neighbours, nextStep, type Step } from '../../lib/learningPath'
import { lokal } from '../../lib/lokal'
import { completeLesson, reopenLesson } from '../../lib/progress'
import { lektionPrompt } from '../../lib/prompts'
import type { Lesson, Progress, Prompts } from '../../lib/types'
import type { AppState } from '../../lib/useAppState'
import ClaudeFragen from '../bausteine/ClaudeFragen'
import Code, { type Sprache } from '../bausteine/Code'
import Karte from '../bausteine/Karte'
import Knopf from '../bausteine/Knopf'
import Segment from '../bausteine/Segment'
import { MacBeispiel } from '../mac/lazy'
import { AB_BREIT, useMedia } from '../shell/useMedia'
import { Fuss, Kurz, Lerntext, Weiter } from './teile'

type Abschnitt = 'erklaerung' | 'vergleich' | 'beispiel'

const NVCC = 'CUDA-Code braucht den NVCC-Compiler und eine CUDA-fähige GPU. Gezeigt als Referenz.'
const EMULATION = 'Läuft in CPU-Emulation — Konzepte & Korrektheit ja, echte Parallelität/Performance nein.'

function PythonHinweis({ lektion }: { lektion: Lesson }) {
  return lektion.python?.note ? <p><strong>Python:</strong> <Kurz text={lektion.python.note} /></p> : null
}

function Erklaerung({ lektion, mitPython }: { lektion: Lesson; mitPython: boolean }) {
  return (
    <>
      <Karte>
        <Lerntext text={lektion.explanation} />
        {mitPython && <PythonHinweis lektion={lektion} />}
      </Karte>
      {lektion.automotive_analogy && (
        <Karte titel="Analogie aus dem Auto"><p><Kurz text={lektion.automotive_analogy} /></p></Karte>
      )}
      {lektion.memory_hierarchy && (
        <Karte titel="CUDA Memory Hierarchy">
          <dl className="ct-paare">
            {Object.entries(lektion.memory_hierarchy).map(([name, info]) => (
              <div key={name}><dt>{name}</dt><dd><Kurz text={info} /></dd></div>
            ))}
          </dl>
        </Karte>
      )}
      {lektion.key_points.length > 0 && (
        <Karte titel="Kernpunkte">
          <ul className="ct-kernpunkte">{lektion.key_points.map((k, i) => <li key={i}><Kurz text={k} /></li>)}</ul>
        </Karte>
      )}
    </>
  )
}

function Vergleich({ lektion }: { lektion: Lesson }) {
  const breit = useMedia(AB_BREIT)
  const { c_vs_cpp: cvc, python, architecture_overview: ao } = lektion
  const spalten: { wert: Sprache; text: string; code: string }[] = []
  if (cvc) spalten.push({ wert: 'c', text: 'C', code: cvc.c_code }, { wert: 'cpp', text: 'C++', code: cvc.cpp_code })
  if (python?.code) spalten.push({ wert: 'python', text: 'Python', code: python.code })
  const [wahl, setWahl] = useState<Sprache>(spalten[0]?.wert ?? 'c')
  const modern = cvc?.cpp_modern && (
    <>
      <h3>Noch modernere Variante</h3>
      <Code code={cvc.cpp_modern} sprache="cpp" />
    </>
  )
  return (
    <>
      {spalten.length > 0 && (
        <Karte titel={spalten.map((s) => s.text).join(' / ')}>
          {breit ? (
            <>
              <div className="ct-spalten">{spalten.map((s) => <Code key={s.wert} code={s.code} sprache={s.wert} />)}</div>
              {modern}
            </>
          ) : (
            <>
              {spalten.length > 1 && <Segment label="Sprache" optionen={spalten} wert={wahl} onWahl={setWahl} />}
              {spalten.filter((s) => s.wert === wahl).map((s) => <Code key={s.wert} code={s.code} sprache={s.wert} />)}
              {wahl === 'cpp' && modern}
            </>
          )}
          <PythonHinweis lektion={lektion} />
        </Karte>
      )}
      {ao && (
        <Karte titel="CPU vs. GPU">
          <dl className="ct-paare">
            <div><dt>CPU</dt><dd><Kurz text={ao.cpu} /></dd></div>
            <div><dt>GPU</dt><dd><Kurz text={ao.gpu} /></dd></div>
            <div><dt>Wann GPU?</dt><dd><Kurz text={ao.when_gpu} /></dd></div>
          </dl>
        </Karte>
      )}
    </>
  )
}

const SPRACHE_KEY = 'cpp_code_sprache'

function gemerktePython(): boolean {
  try { return localStorage.getItem(SPRACHE_KEY) === 'python' } catch { return false }
}

function Beispiel({ id, code: cppCode, python, ausgabe }: { id: string; code: string; python?: string; ausgabe?: string | null }) {
  const [auf, setAuf] = useState(false)
  const [py, setPy] = useState(gemerktePython)
  // Python gibt es hier nur am Mac: die vorab berechnete Ausgabe gehört zum C++-Code.
  const alsPython = Boolean(lokal && python && py)
  const code = alsPython ? python! : cppCode
  const nvcc = !alsPython && (code.includes('CUDA Beispiel') || code.includes('benötigt NVCC'))
  const emuliert = !alsPython && !nvcc && (code.includes('__global__') || code.includes('<<<'))
  const bekannt = !alsPython && !nvcc && ausgabe != null
  function waehle(s: 'cpp' | 'python') {
    setPy(s === 'python')
    try { localStorage.setItem(SPRACHE_KEY, s) } catch { /* nur eine Vorliebe */ }
  }
  return (
    <Karte titel={bekannt ? 'Was gibt das aus?' : 'Beispiel'}>
      {lokal && python && (
        <Segment label="Sprache" wert={alsPython ? 'python' : 'cpp'} onWahl={waehle}
          optionen={[{ wert: 'cpp', text: 'C++' }, { wert: 'python', text: 'Python' }]} />
      )}
      {nvcc && <p className="ct-notiz">{NVCC}</p>}
      {emuliert && <p className="ct-notiz">{EMULATION}</p>}
      {lokal && !nvcc
        ? (
          <Suspense fallback={<p role="status">Editor wird geladen …</p>}>
            <MacBeispiel key={`${alsPython} ${code}`} id={id} original={code} lang={alsPython ? 'python' : 'cpp'} />
          </Suspense>
        )
        : <Code code={code} sprache="cpp" />}
      {bekannt && (auf
        ? <div aria-live="polite"><h3>{lokal ? 'Ausgabe des ursprünglichen Beispiels' : 'Ausgabe'}</h3><pre className="ct-ausgabe" tabIndex={0}>{ausgabe || '(keine Ausgabe)'}</pre></div>
        : <Knopf zweit onClick={() => setAuf(true)}>Ausgabe aufdecken</Knopf>)}
    </Karte>
  )
}

interface Props { lektion: Lesson; schritt: Step; pfad: readonly Step[]; p: Progress; update: AppState['update']; oeffne: (s: Step) => void; prompts?: Prompts }

export default function Lektion({ lektion, schritt, pfad, p, update, oeffne, prompts }: Props) {
  const [wahl, setWahl] = useState<Abschnitt>('erklaerung')
  const abschnitte: { wert: Abschnitt; text: string }[] = [{ wert: 'erklaerung', text: 'Erklärung' }]
  const vergleich = Boolean(lektion.c_vs_cpp || lektion.architecture_overview || lektion.python?.code)
  if (vergleich) abschnitte.push({ wert: 'vergleich', text: 'Vergleich' })
  if (lektion.runnable_example) abschnitte.push({ wert: 'beispiel', text: 'Beispiel' })

  const fertig = Boolean(p.lessons[lektion.id]?.completed)
  const zurueck = neighbours(pfad, schritt)[0]
  const danach = nextStep(pfad, schritt)!

  function abschliessen() {
    const now = new Date()
    update((x) => completeLesson(x, lektion.id, now))
    oeffne(danach)
  }

  function zuruecknehmen() {
    const now = new Date()
    update((x) => reopenLesson(x, lektion.id, now))
  }

  return (
    <>
      {abschnitte.length > 1 && <Segment label="Abschnitt" optionen={abschnitte} wert={wahl} onWahl={setWahl} />}
      {wahl === 'erklaerung' && <Erklaerung lektion={lektion} mitPython={!vergleich} />}
      {wahl === 'vergleich' && <Vergleich lektion={lektion} />}
      {wahl === 'beispiel' && (
        <Beispiel id={lektion.id} code={lektion.runnable_example!} python={lektion.python?.code} ausgabe={lektion.example_output} />
      )}
      <ClaudeFragen prompts={prompts} hinweis="Der Prompt enthält den Text dieser Lektion."
        baue={(x, hintergrund, frage) => lektionPrompt(x, lektion, hintergrund, frage)} />
      <Fuss zurueck={zurueck} oeffne={oeffne} mehr={
        <>
          <p className="ct-m">Als Nächstes: {danach.title}</p>
          {fertig
            ? <button type="button" className="ct-lernen-link" onClick={zuruecknehmen}>Als nicht abgeschlossen markieren</button>
            : <button type="button" className="ct-lernen-link" onClick={() => oeffne(danach)}>Überspringen</button>}
        </>
      }>
        {fertig ? <Weiter onClick={() => oeffne(danach)} /> : <Weiter text="Abschließen & weiter" onClick={abschliessen} />}
      </Fuss>
    </>
  )
}
