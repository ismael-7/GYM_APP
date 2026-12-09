import { exKey } from './key'
import type { AppData, Day, Exercise, SetLog, Week } from './types'

export interface ProgExercise { name: string; sets: number; reps: string; rest: number; best?: (SetLog | null)[] }
export interface ProgDay { name: string; exercises: ProgExercise[] }
export interface ProgWeek { name?: string; days: ProgDay[] }
export interface Program { weeks?: number; days: ProgDay[]; schedule?: ProgWeek[] }

export type Parsed =
  | { kind: 'program'; program: Program }
  | { kind: 'backup'; data: AppData }
  | { kind: 'error'; message: string }

const fail = (message: string): Parsed => ({ kind: 'error', message })
const toSet = (s: any): SetLog | null =>
  s && Number.isFinite(Number(s.reps)) && Number.isFinite(Number(s.weight)) ? { reps: Number(s.reps), weight: Number(s.weight) } : null

// Acepta una rutina ({ weeks?, days }, o { weeks: [{ days }] } con días por semana)
// o una copia de seguridad completa ({ weeks: [...], done, hist })
export function parseImport(text: string): Parsed {
  let raw: any
  try { raw = JSON.parse(text) } catch { return fail('El texto no es un JSON válido.') }
  if (Array.isArray(raw?.weeks) && raw.hist && typeof raw.hist === 'object') return { kind: 'backup', data: raw as AppData }

  try {
    // Formato por semanas: cada semana puede tener días distintos
    if (Array.isArray(raw?.weeks)) {
      const schedule: ProgWeek[] = raw.weeks.map((wk: any, i: number) => {
        if (!Array.isArray(wk?.days)) throw new Error(`La semana ${i + 1} necesita una lista "days" (puede estar vacía).`)
        return { name: wk.name ? String(wk.name).trim() : undefined, days: parseDays(wk.days, i + 1) }
      })
      if (!schedule.length) throw new Error('La lista "weeks" no puede estar vacía.')
      return { kind: 'program', program: { weeks: schedule.length, schedule, days: uniqueDays(schedule) } }
    }

    // Formato plano: los mismos días se repiten en todas las semanas
    if (!Array.isArray(raw?.days) || !raw.days.length) return fail('Falta la lista "days" con los días de la rutina.')
    const days = parseDays(raw.days)
    const w = Math.round(Number(raw.weeks))
    return { kind: 'program', program: { weeks: w >= 1 ? Math.min(w, 52) : undefined, days } }
  } catch (e) {
    return fail(e instanceof Error ? e.message : 'Error al leer la rutina.')
  }
}

function parseDays(arr: any[], weekNum?: number): ProgDay[] {
  const at = (msg: string) => (weekNum ? `Semana ${weekNum}: ${msg}` : msg)
  const days: ProgDay[] = []
  for (const [i, d] of arr.entries()) {
    const name = String(d?.name ?? '').trim()
    if (!name || !Array.isArray(d.exercises) || !d.exercises.length) throw new Error(at(`El día ${i + 1} necesita "name" y una lista "exercises".`))
    const exercises: ProgExercise[] = []
    for (const [j, e] of d.exercises.entries()) {
      const en = String(e?.name ?? '').trim()
      if (!en) throw new Error(at(`El ejercicio ${j + 1} del día "${name}" no tiene nombre.`))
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
  return days
}

// Días únicos de un programa por semanas (por nombre), para la vista previa y el enlazado de historial
function uniqueDays(schedule: ProgWeek[]): ProgDay[] {
  const seen = new Set<string>()
  const out: ProgDay[] = []
  for (const wk of schedule) {
    for (const d of wk.days) {
      const k = dayKey(d.name)
      if (seen.has(k)) continue
      seen.add(k)
      out.push(d)
    }
  }
  return out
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
// Las semanas ya completadas (todos sus días "Hecho") conservan sus marcas por posición de día.
export function applyProgram(data: AppData, p: Program): AppData {
  const hist = { ...data.hist }
  seedHist(hist, p)
  const weeks = buildWeeks(data, p)
  const done: AppData['done'] = {}
  data.weeks.forEach((oldWeek, w) => {
    if (!(oldWeek.days.length && oldWeek.days.every(d => data.done[d.id]))) return // solo semanas completadas
    const nw = weeks[w]
    if (!nw) return
    oldWeek.days.forEach((od, i) => {
      const nd = nw.days[i]
      if (nd && data.done[od.id]) done[nd.id] = true
    })
  })
  return { weeks, done, hist }
}

function buildWeeks(data: AppData, p: Program): Week[] {
  return p.schedule
    ? p.schedule.map((pw, w) => ({
        name: pw.name ?? `Semana ${w + 1}`,
        days: pw.days.map((d, i): Day => ({
          id: `s${w + 1}d${i + 1}`,
          name: d.name,
          exercises: d.exercises.map(toExercise)
        }))
      }))
    : Array.from({ length: p.weeks ?? data.weeks.length }, (_, w) => ({
        name: `Semana ${w + 1}`,
        days: p.days.map((d, i): Day => ({
          id: `s${w + 1}d${i + 1}`,
          name: d.name,
          exercises: d.exercises.map(toExercise)
        }))
      }))
}

// Reemplaza únicamente la semana weekIdx por los días del programa; el resto de semanas,
// sus marcas "Hecho" y el historial no se tocan.
export function applyWeek(data: AppData, p: Program, weekIdx: number): AppData | null {
  const week = data.weeks[weekIdx]
  if (!week) return null
  const hist = { ...data.hist }
  seedHist(hist, p)
  const done = { ...data.done }
  for (const d of week.days) delete done[d.id] // la semana cambia: vuelve a "sin hacer"
  const days = p.days.map((d, i): Day => ({
    id: `s${weekIdx + 1}d${i + 1}`,
    name: d.name,
    exercises: d.exercises.map(toExercise)
  }))
  const weeks = data.weeks.map((w, i) => (i === weekIdx ? { ...w, days } : w))
  return { weeks, done, hist }
}

// Añade al historial el "best" del archivo solo para ejercicios sin historial propio
function seedHist(hist: AppData['hist'], p: Program) {
  for (const d of p.days) {
    for (const e of d.exercises) {
      const k = exKey(e.name)
      if (!hist[k] && e.best?.some(Boolean)) {
        const copy = () => e.best!.map(s => (s ? { ...s } : null))
        hist[k] = { last: copy(), best: copy() }
      }
    }
  }
}

const toExercise = (e: ProgExercise): Exercise => ({ name: e.name, sets: e.sets, reps: e.reps, rest: e.rest })
const dayKey = (name: string) => name.toLowerCase().replace(/\s+/g, ' ').trim()

// Qué días del programa coinciden (por nombre) con días que ya existen
export function matchDays(data: AppData, p: Program): boolean[] {
  const existing = new Set(data.weeks.flatMap(w => w.days.map(d => dayKey(d.name))))
  return p.days.map(d => existing.has(dayKey(d.name)))
}

// Reemplaza solo los días cuyo nombre coincide con un día existente, en todas las semanas,
// y conserva el resto del programa (semanas, otros días y sus marcas "Hecho").
// Devuelve null si ningún día del programa coincide.
export function applyDays(data: AppData, p: Program): AppData | null {
  const matches = matchDays(data, p)
  if (!matches.some(Boolean)) return null
  const hist = { ...data.hist }
  seedHist(hist, p)
  const done = { ...data.done }
  const weeks = data.weeks.map(week => ({
    ...week,
    days: week.days.map((d): Day => {
      const src = p.days.find((pd, i) => matches[i] && dayKey(pd.name) === dayKey(d.name))
      if (!src) return d
      delete done[d.id] // el día cambia: vuelve a "sin hacer"
      return { ...d, name: src.name, exercises: src.exercises.map(toExercise) }
    })
  }))
  return { weeks, done, hist }
}
