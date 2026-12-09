import { seed } from './seed'
import { exKey } from './key'
import type { AppData } from './types'

export { exKey } from './key'

// Si cambias el programa en seed.ts y quieres que el móvil lo recargue, sube este número (v4, v5...).
// Ojo: al subirlo se empieza de cero y se pierde el historial guardado con la clave anterior.
// Para cambiar la rutina sin perder historial usa mejor "Importar rutina" dentro de la app.
const KEY = 'gym-app-v3'

// Re-normaliza las claves del historial por si se guardaron con una versión anterior de exKey
export function migrate(d: AppData): AppData {
  const hist: AppData['hist'] = {}
  for (const [k, h] of Object.entries(d.hist ?? {})) hist[exKey(k)] ??= h
  d.hist = hist
  d.done ??= {}
  return d
}

export function load(): AppData {
  try {
    const raw = localStorage.getItem(KEY)
    if (raw) return migrate(JSON.parse(raw) as AppData)
  } catch { /* datos corruptos: se parte de la semilla */ }
  return seed()
}

export function save(d: AppData) {
  localStorage.setItem(KEY, JSON.stringify(d))
}

// Última semana que se estaba viendo (clave aparte para no tocar el formato de datos)
const WEEK_KEY = 'gym-app-week'
export const loadWeek = (max: number) => {
  const n = Math.round(Number(localStorage.getItem(WEEK_KEY)))
  return n >= 1 && n <= max ? n - 1 : 0
}
export const saveWeek = (idx: number) => localStorage.setItem(WEEK_KEY, String(idx + 1))
