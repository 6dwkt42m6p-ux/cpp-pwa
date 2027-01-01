// Inhalt: Beschriftetes mehrzeiliges Textfeld.

import { useId, type TextareaHTMLAttributes } from 'react'

type Props = Omit<TextareaHTMLAttributes<HTMLTextAreaElement>, 'onChange' | 'id'> & { label: string; wert: string; onWert: (wert: string) => void; code?: boolean }

export default function Textfeld({ label, wert, onWert, code, rows = 3, ...rest }: Props) {
  const id = useId()
  return (
    <div className="ct-textfeld">
      <label htmlFor={id}>{label}</label>
      <textarea id={id} rows={rows} value={wert} onChange={e => onWert(e.target.value)}
        className={code ? 'ct-textfeld-code' : undefined}
        {...(code ? { spellCheck: false, autoCapitalize: 'off', autoCorrect: 'off' } : {})} {...rest} />
    </div>
  )
}
