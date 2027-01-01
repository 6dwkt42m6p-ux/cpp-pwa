// Herkunft: marathon-pwa/src/ui/bausteine/Knopf.tsx.
// Inhalt: Haupt- und Zweitknopf.

import type { ButtonHTMLAttributes } from 'react'

export default function Knopf({ zweit, className = '', ...rest }: ButtonHTMLAttributes<HTMLButtonElement> & { zweit?: boolean }) {
  return <button type="button" className={`${zweit ? 'ct-btn2' : 'ct-btn'} ${className}`} {...rest} />
}
