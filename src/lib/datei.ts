// Inhalt: Text als Datei herausgeben. Am Telefon über das Teilen-Menü, sonst als Download.
// Regeln: direkt im Klick aufrufen, sonst verweigert iOS das Teilen-Menü.

/** false, wenn abgebrochen. */
export async function gibDateiHeraus(name: string, text: string): Promise<boolean> {
  const datei = new File([text], name, { type: 'application/json' })
  // Die installierte iOS-App kann Downloads nicht ablegen.
  if (matchMedia('(pointer: coarse)').matches && navigator.canShare?.({ files: [datei] })) {
    try { await navigator.share({ files: [datei] }); return true } catch (e) {
      if ((e as Error).name === 'AbortError') return false
      // Teilen nicht erlaubt: Download versuchen
    }
  }
  const url = URL.createObjectURL(datei)
  const a = Object.assign(document.createElement('a'), { href: url, download: name })
  a.click()
  setTimeout(() => URL.revokeObjectURL(url), 60_000)
  return true
}
