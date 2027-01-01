// Inhalt: ein Wert je Schlüssel in IndexedDB.
// Regeln: kein Cache Storage; headless WebKit verlor dessen Einträge beim Neuladen ohne Fehlermeldung.

const DB = 'cpp_content'
const FACH = 'paket'
const ZEITGRENZE_MS = 5_000

/** Bleibt IndexedDB stumm, soll der Start nicht hängen. */
function zugriff<T>(modus: IDBTransactionMode, arbeit: (fach: IDBObjectStore) => IDBRequest<T>): Promise<T> {
  return new Promise((fertig, scheitert) => {
    const uhr = setTimeout(() => scheitert(new Error('IndexedDB antwortet nicht')), ZEITGRENZE_MS)
    const ab = (e: unknown) => { clearTimeout(uhr); scheitert(e) }
    const oeffnen = indexedDB.open(DB, 1)
    oeffnen.onupgradeneeded = () => oeffnen.result.createObjectStore(FACH)
    oeffnen.onerror = () => ab(oeffnen.error)
    oeffnen.onsuccess = () => {
      const db = oeffnen.result
      try {
        const t = db.transaction(FACH, modus)
        const anfrage = arbeit(t.objectStore(FACH))
        // Erst mit dem Abschluss der Transaktion ist der Wert wirklich geschrieben.
        t.oncomplete = () => { clearTimeout(uhr); db.close(); fertig(anfrage.result) }
        t.onabort = () => { db.close(); ab(t.error) }
      } catch (e) { db.close(); ab(e) }
    }
  })
}

export const liesWert = (schluessel: string): Promise<unknown> => zugriff('readonly', f => f.get(schluessel))
export const legeAb = (schluessel: string, wert: unknown): Promise<unknown> => zugriff('readwrite', f => f.put(wert, schluessel))
