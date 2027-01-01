// Stellt das Inhaltspaket im Browser bereit, ohne GitHub zu fragen: CPP_PAKET=/pfad/content.json oder ein künstliches.
import { readFileSync } from 'node:fs'

const THEMEN = ['grundlagen', 'cpp', 'architektur', 'cuda', 'adas', 'interview']
const jeThema = n => Object.fromEntries(THEMEN.map(t => [t, n]))

const KUENSTLICH = {
  schema: 1, version: 'kuenstlich',
  curriculum: [1, 2].map(k => ({
    id: `k_${k}`, chapter: k, title: `Kapitel ${k}`, description: 'Künstlicher Text.', topic: 'cpp', level: 1,
    lessons: [1, 2].map(l => ({
      id: `l_${k}${l}`, title: `Lektion ${k}.${l}`, topic: 'cpp', level: 1, explanation: 'Künstliche **Erklärung** mit `int x = 1;`.',
      key_points: ['Erster Punkt', 'Zweiter Punkt'], c_vs_cpp: { c_code: 'int a = 1;', cpp_code: 'auto a{1};' },
      runnable_example: '#include <iostream>\nint main() { std::cout << 1; }', example_output: '1',
    })),
  })),
  exercises: [1, 2].map(k => ({
    id: `u_${k}`, chapter_id: `k_${k}`, lesson_id: `l_${k}1`, title: `Übung ${k}`, description: 'Künstliche Aufgabe.', topic: 'cpp', level: 1,
    difficulty: 1, starter_code: 'int main() {}', solution: 'int main() { return 0; }', hints: ['Tipp'], learning_goal: 'Künstliches Ziel',
  })),
  cards: [1, 2, 3].map(c => ({ id: `c_${c}`, lesson_id: 'l_11', front: `Frage ${c}`, back: `Antwort ${c}`, topic: 'cpp', level: 1 })),
  cases: [],
  profiles: [{ id: 'p_1', label: 'Profil 1', description: 'Künstlich', focus: ['cpp'], weights: jeThema(1), target_level: jeThema(2) }],
  placement: [{ id: 'q_1', topic: 'cpp', level: 1, question: 'Künstliche Frage?', options: ['A', 'B'], answer_index: 0, explanation: 'Darum.' }],
  concepts: [{ id: 'b_1', label: 'Begriff 1' }],
}

export const TOKEN = 'github_pat_KUENSTLICH'
export const paket = process.env.CPP_PAKET ? readFileSync(process.env.CPP_PAKET, 'utf8') : JSON.stringify(KUENSTLICH)
const CORS = {
  'access-control-allow-origin': '*', 'access-control-allow-headers': 'authorization, if-none-match', 'access-control-expose-headers': 'ETag',
}

/** Beantwortet jeden Abruf an die GitHub-API; ein anderes Token als TOKEN bekommt 401. `abrufe` sammelt Status, ETag und Adresse. */
export async function stellePaketBereit(kontext, abrufe = []) {
  await kontext.route('https://api.github.com/**', route => {
    const anfrage = route.request()
    if (anfrage.method() === 'OPTIONS') return route.fulfill({ status: 204, headers: CORS })
    const kopf = anfrage.headers()
    const status = kopf.authorization !== `Bearer ${TOKEN}` ? 401 : 200
    // Playwright kann kein 304 liefern; ob die App mit ETag nachfragt, steht in `etag`.
    abrufe.push({ status, etag: kopf['if-none-match'] ?? null, url: anfrage.url() })
    return route.fulfill({ status, headers: { ...CORS, etag: '"bild"', 'content-type': 'application/json' }, body: status === 200 ? paket : '' })
  })
}
