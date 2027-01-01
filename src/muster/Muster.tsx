// Inhalt: Musterseite aller Bausteine mit künstlichen Texten, nur für `npm run bilder` und die Entwicklung.
// Regeln: nicht Teil des Builds (nur index.html wird gebaut). ?feld öffnet das Detailfeld.

import { useState } from 'react'
import Anteil from '../ui/bausteine/Anteil'
import Code from '../ui/bausteine/Code'
import Detailfeld from '../ui/bausteine/Detailfeld'
import Karte from '../ui/bausteine/Karte'
import Kennzahl from '../ui/bausteine/Kennzahl'
import Knopf from '../ui/bausteine/Knopf'
import Markdown from '../ui/bausteine/Markdown'
import Segment from '../ui/bausteine/Segment'
import { useDarstellung } from '../ui/shell/useDarstellung'
import '../ui/shell/ui.css'

const CPP = `#include <iostream>
#include <vector>

// Beispielkommentar
template <typename T>
T summe(const std::vector<T>& werte) {
    T s{0};
    for (const auto& w : werte) s += w;
    return s;
}

int main() {
    std::cout << "eine absichtlich sehr lange Zeile, die nur im Codefeld waagerecht scrollen darf: " << summe<int>({1, 2, 3}) << '\\n';
}`

const C = `#include <stdio.h>
int main(void) { printf("%d\\n", 42); return 0; }`

const PY = `def summe(werte):
    """Beispiel."""
    return sum(werte)  # 6`

const TEXT = `Ein **Beispieltext** mit \`std::vector<int>\` und dem Kopf <iostream>.

- erster Punkt
- zweiter Punkt

\`\`\`cpp
int x = 1;
\`\`\``

export default function Muster() {
  useDarstellung()
  const [wahl, setWahl] = useState<'a' | 'b' | 'c'>('a')
  const [offen, setOffen] = useState(() => new URLSearchParams(window.location.search).has('feld'))
  return (
    <div className="ct">
      <div className="ct-rolle">
        <main className="ct-seite">
          <header className="ct-kopf"><div><div className="ct-m">Nur Entwicklung</div><h1>Bausteine</h1></div></header>
          <div className="ct-neben">
            <div>
              <Segment label="Beispiel" wert={wahl} onWahl={setWahl}
                optionen={[{ wert: 'a', text: 'Erklärung' }, { wert: 'b', text: 'Vergleich' }, { wert: 'c', text: 'Beispiel' }]} />
              <Karte titel="Code">
                <Code sprache="cpp" code={CPP} />
                <Code sprache="c" code={C} />
                <Code sprache="python" code={PY} />
              </Karte>
              <Karte titel="Markdown"><Markdown text={TEXT} /></Karte>
              <Karte titel="Zahlen">
                <Kennzahl wert="3" name="Beispielwert" zusatz="Zusatz" />
                <Anteil name="Stand" teile={[{ name: 'fertig', wert: 3, farbe: 'ct-f-gut' }, { name: 'offen', wert: 5, farbe: 'ct-f-offen' }]} />
                <Knopf onClick={() => setOffen(true)}>Detail öffnen</Knopf>
                <Knopf zweit>Zweitknopf</Knopf>
              </Karte>
            </div>
            <div className="ct-platz">
              {offen && <Detailfeld titel="Detail" unter="Beispiel" onZu={() => setOffen(false)}><p>Beispielinhalt.</p></Detailfeld>}
            </div>
          </div>
        </main>
      </div>
    </div>
  )
}
