// Inhalt: Anzeigenamen der Themen und Gründe (wie ui_today.py).

import type { LessonReason } from '../../lib/planner'
import type { Topic } from '../../lib/types'

export const THEMA: Record<Topic, string> = {
  grundlagen: 'Grundlagen', cpp: 'C++', architektur: 'Software-Architektur', cuda: 'CUDA', adas: 'FAS/ADAS', interview: 'Interview',
}

export const GRUND: Record<LessonReason, string> = {
  grundlagen: 'kommt vor allem anderen', kern: 'Kern-Lektion (in jedem Profil Pflicht)', schwerpunkt: 'Schwerpunkt',
  tellerrand: 'Tellerrand', ueber_ziel: 'Über dein Ziellevel hinaus',
}
