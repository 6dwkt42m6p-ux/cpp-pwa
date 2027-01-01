// Inhalt: Anleitung zum Anlegen des Tokens; für Ersteinrichtung und Profil.

export default function TokenSchritte() {
  return (
      <ol className="ct-schritte">
        <li>
          <a href="https://github.com/settings/personal-access-tokens/new" target="_blank" rel="noreferrer">Neues Token bei GitHub öffnen</a>
          {' '}und einen Namen und ein Ablaufdatum wählen.
        </li>
        <li>
          Bei „Repository access“ <b>Only select repositories</b> und dort nur <b>cpp-data</b> wählen.
          Unter „Permissions“ <b>Contents</b> auf <b>Read and write</b> setzen.
        </li>
        <li>Mit „Generate token“ erzeugen, kopieren und hier einfügen.</li>
      </ol>
  )
}
