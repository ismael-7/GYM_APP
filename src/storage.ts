import { seed } from './seed'
import type { AppData } from './types'

const KEY = 'gym-app-v1'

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

// El historial va por nombre de ejercicio, así "Previo" y "Mejor" se mantienen entre semanas
export const exKey = (name: string) => name.trim().toLowerCase()
