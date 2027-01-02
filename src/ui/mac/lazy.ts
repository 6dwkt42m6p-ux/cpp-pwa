// Inhalt: Die Mac-Teile erst bei Bedarf laden; alles liegt in einem Stück „mac-*“, das nicht ins Offline-Paket kommt (vite.config.ts).

import { lazy } from 'react'

export const MacArbeit = lazy(() => import('./mac').then((m) => ({ default: m.Arbeit })))
export const MacBeispiel = lazy(() => import('./mac').then((m) => ({ default: m.Beispiel })))
export const MacLoesung = lazy(() => import('./mac').then((m) => ({ default: m.Loesung })))
export const MacVorgemerkt = lazy(() => import('./mac').then((m) => ({ default: m.Vorgemerkt })))
export const MacStar = lazy(() => import('./mac').then((m) => ({ default: m.Star })))
