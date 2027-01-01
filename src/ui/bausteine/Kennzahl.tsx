// Herkunft: marathon-pwa/src/ui/bausteine/Kennzahl.tsx.
// Inhalt: Große Zahl mit Name und Zusatz.

export default function Kennzahl({ wert, name, zusatz }: { wert: string; name: string; zusatz?: string }) {
  return (
    <div className="ct-kennzahl">
      <div className="ct-n">{wert}</div>
      <div className="ct-kennzahl-name">{name}</div>
      {zusatz && <div className="ct-m">{zusatz}</div>}
    </div>
  )
}
