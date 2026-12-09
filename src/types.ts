export interface Exercise { name: string; sets: number; reps: string; rest: number }
export interface Day { id: string; name: string; exercises: Exercise[] }
export interface Week { name: string; days: Day[] }
export interface SetLog { weight: number; reps: number }
// last / best se guardan por ejercicio y por número de serie (índice 0 = serie 1)
export interface Hist { last: (SetLog | null)[]; best: (SetLog | null)[] }
export interface AppData {
  weeks: Week[]
  done: Record<string, boolean>
  hist: Record<string, Hist>
}
