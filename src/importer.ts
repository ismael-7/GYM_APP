import { exKey } from './key'
import type { AppData, Day, Exercise, SetLog } from './types'

export interface ProgExercise { name: string; sets: number; reps: string; rest: number; best?: (SetLog | null)[] }
export interface ProgDay { name: string; exercises: ProgExercise[] }
export interface Program { weeks?: number; days: ProgDay[] }

export type Parsed =
  | { kind: 'program'; program: Program }
  | { kind: 'backup'; data: AppData }
  | { kind: 'error'; message: string }

const fail = (message: string): Parsed => ({ kind: 'error', message })
const toSet = (s: any): SetLog | null =>
  s && Number.isFinite(Number(s.reps)) && Number.isFinite(Number(s.weight)) ? { reps: Number(s.reps), weight: Number(s.weight) } : null

// Acepta una rutina ({ weeks?, days }) o una copia de seguridad completa ({ weeks: [...], done, hist })
export function parseImport(text: string): Parsed {
  let raw: any
  try { raw = JSON.parse(text) } catch { return fail('El texto no es un JSON válido.') }
  if (Array.isArray(raw?.weeks) && raw.hist && typeof raw.hist === 'object') return { kind: 'backup', data: raw as AppData }
  if (!Array.isArray(raw?.days) || !raw.days.length) return fail('Falta la lista "days" con los días de la rutina.')

  const days: ProgDay[] = []
  for (const [i, d] of raw.days.entries()) {
    const name = String(d?.name ?? '').trim()
    if (!name || !Array.isArray(d.exercises) || !d.exercises.length) return fail(`El día ${i + 1} necesita "name" y una lista "exercises".`)
    const exercises: ProgExercise[] = []
    for (const [j, e] of d.exercises.entries()) {
      const en = String(e?.name ?? '').trim()
      if (!en) return fail(`El ejercicio ${j + 1} del día "${name}" no tiene nombre.`)
      exercises.push({
        name: en,
        sets: Math.max(1, Math.round(Number(e.sets)) || 3),
        reps: String(e.reps ?? '8-12'),
        rest: Math.max(0, Math.round(Number(e.rest)) || 60),
        best: Array.isArray(e.best) ? e.best.map(toSet) : undefined
      })
    }
    days.push({ name, exercises })
  }
  const w = Math.round(Number(raw.weeks))
  return { kind: 'program', program: { weeks: w >= 1 ? Math.min(w, 52) : undefined, days } }
}

export interface Check { name: string; status: 'hist' | 'file' | 'new'; similar?: string }

const tokens = (s: string) => new Set(s.split(' ').filter(w => w.length > 2))
function similarTo(key: string, keys: string[]) {
  const a = tokens(key)
  let best: string | undefined
  let score = 0
  for (const o of keys) {
    const b = tokens(o)
    let n = 0
    a.forEach(t => { if (b.has(t)) n++ })
    const s = n / (a.size + b.size - n || 1)
    if (s > score) { score = s; best = o }
  }
  return score >= 0.5 ? best : undefined
}

// Para la vista previa: qué ejercicios ya tienen historial y cuáles son nuevos
export function checkExercises(data: AppData, p: Program) {
  const keys = Object.keys(data.hist)
  return p.days.map(d => ({
    day: d.name,
    items: d.exercises.map((e): Check => {
      const k = exKey(e.name)
      if (data.hist[k]) return { name: e.name, status: 'hist' }
      if (e.best?.some(Boolean)) return { name: e.name, status: 'file' }
      return { name: e.name, status: 'new', similar: similarTo(k, keys) }
    })
  }))
}

// Reemplaza el programa y conserva el historial. "best" del archivo solo se usa si el ejercicio no tiene historial.
export function applyProgram(data: AppData, p: Program): AppData {
  const hist = { ...data.hist }
  for (const d of p.days) {
    for (const e of d.exercises) {
      const k = exKey(e.name)
      if (!hist[k] && e.best?.some(Boolean)) {
        const copy = () => e.best!.map(s => (s ? { ...s } : null))
        hist[k] = { last: copy(), best: copy() }
      }
    }
  }
  const n = p.weeks ?? data.weeks.length
  return {
    weeks: Array.from({ length: n }, (_, w) => ({
      name: `Semana ${w + 1}`,
      days: p.days.map((d, i): Day => ({
        id: `s${w + 1}d${i + 1}`,
        name: d.name,
        exercises: d.exercises.map((e): Exercise => ({ name: e.name, sets: e.sets, reps: e.reps, rest: e.rest }))
      }))
    })),
    done: {},
    hist
  }
}
