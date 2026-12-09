import { exKey } from './key'
import type { AppData, Exercise, Hist, SetLog } from './types'

const WEEKS = 12
const REST = 60

// prev = [reps, peso] por serie (null = sin dato): tu marca máxima por serie.
// Se usa como "Previo" y como "Mejor" iniciales.
type Prev = ([number, number] | null)[]
interface Plan { name: string; sets: number; reps: string; prev?: Prev }
const ex = (name: string, sets: number, reps: string, prev?: Prev): Plan => ({ name, sets, reps, prev })

// Edita aquí tus días y ejercicios (se aplican a todas las semanas)
const plan: { name: string; exercises: Plan[] }[] = [
  { name: 'Lunes: Pierna I', exercises: [
    ex('Peso muerto rumano', 3, '6-10', [[10, 70], [10, 70], [10, 70]]),
    ex('Prensa inclinada unilat', 3, '8-12', [[8, 65], null, null]),
    ex('Curl femoral sentado', 3, '10-15', [[11, 50], [13, 45], [13, 45]]),
    ex('Aductor en máquina', 2, '10-15', [null, [14, 45]]),
    ex('Gemelo sentado', 3, '10-15', [[15, 120], [15, 120], [15, 120]]),
    ex('Abdominales en polea', 4, '10-15', [[15, 0], [15, 0], [15, 0], [15, 0]])
  ] },
  { name: 'Martes: Torso I', exercises: [
    ex('Press inclinado barra', 3, '4-6', [[5, 70], [6, 60], [6, 60]]),
    ex('Dominadas neutras lastre', 4, '8-12', [[8, 10], [7, 10], [10, 0], [7, 0]]),
    ex('Fondos lastre', 3, '5-8', [[8, 20], [8, 20], [6, 20]]),
    ex('Remo T', 4, '8-12', [[10, 70], [7, 70], [7, 70], [8, 65]]),
    ex('Elevaciones laterales mancuernas', 3, '12-20', [[20, 10], [16, 10], [16, 10]]),
    ex('Extensiones tríceps polea trasnuca', 3, '10-15', [[15, 20], [15, 20], [13, 20]]),
    ex('Curl bíceps banco Scott', 3, '8-12', [[7, 55], [10, 45], [10, 45]])
  ] },
  { name: 'Jueves: Pierna II', exercises: [
    ex('Peso muerto convencional', 3, '5-8', [[6, 100], [7, 90], [8, 80]]),
    ex('Hack squat', 3, '6-10', [null, null, [10, 60]]),
    ex('Sentadilla búlgara', 3, '8-12', [[12, 24], [10, 24], [10, 24]]),
    ex('Hip thrust máquina', 3, '10-15', [[12, 70], [10, 80], [8, 80]]),
    ex('Extensiones rodilla', 2, '10-15', [[8, 80], [8, 75]]),
    ex('Gemelo de pie', 3, '10-15', [[15, 100], [15, 100], [15, 100]]),
    ex('Rueda abdominal', 4, '8-15', [[15, 0], [15, 0], [15, 0], [15, 0]])
  ] },
  { name: 'Viernes: Torso II', exercises: [
    ex('Press militar barra con pausa pecho', 3, '6-10', [[5, 60], [5, 60], [8, 50]]),
    ex('Dominadas supinas lastre', 3, '4-6', [[5, 20], [4, 20], [4, 20]]),
    ex('Press 20 grados incl mancuernas', 3, '6-10', [[6, 32], [8, 30], [6, 30]]),
    ex('Remo gironda', 4, '8-12', [[10, 72], [9, 72], [8, 72], [12, 65]]),
    ex('Aperturas planas sentado polea', 4, '10-15', [[13, 22.5], [10, 22.5], [11, 20], [10, 20]]),
    ex('Elevaciones laterales máquina', 3, '12-20', [[16, 15], [12, 15], [18, 10]]),
    ex('Curl bíceps barra Z', 3, '8-12', [[11, 35], [9, 35], [7, 35]]),
    ex('Press francés mancuernas', 3, '8-12', [[12, 20], [12, 20], [10, 20]])
  ] }
]

export const seed = (): AppData => {
  const hist: Record<string, Hist> = {}
  for (const d of plan) {
    for (const e of d.exercises) {
      if (!e.prev) continue
      const log = (): (SetLog | null)[] => e.prev!.map(p => (p ? { reps: p[0], weight: p[1] } : null))
      hist[exKey(e.name)] = { last: log(), best: log() }
    }
  }
  return {
    weeks: Array.from({ length: WEEKS }, (_, w) => ({
      name: `Semana ${w + 1}`,
      days: plan.map((d, i) => ({
        id: `s${w + 1}d${i + 1}`,
        name: d.name,
        exercises: d.exercises.map((e): Exercise => ({ name: e.name, sets: e.sets, reps: e.reps, rest: REST }))
      }))
    })),
    done: {},
    hist
  }
}
