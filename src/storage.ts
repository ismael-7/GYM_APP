import { seed } from './seed'
import type { AppData } from './types'

export { exKey } from './key'

// Si cambias el programa en seed.ts y quieres que el móvil lo recargue, sube este número (v3, v4...).
// Ojo: al subirlo se empieza de cero y se pierde el historial guardado con la clave anterior.
const KEY = 'gym-app-v2'

export function load(): AppData {
  try {
    const raw = localStorage.getItem(KEY)
    if (raw) return JSON.parse(raw) as AppData
  } catch { /* datos corruptos: se parte de la semilla */ }
  return seed()
}

export function save(d: AppData) {
  localStorage.setItem(KEY, JSON.stringify(d))
}
